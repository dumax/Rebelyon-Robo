/* models.js : tous les modèles 3D et textures, fabriqués par le code (aucun fichier externe). */
(function () {
  'use strict';
  var DT = window.DT, T = window.THREE, C = DT.Config;
  if (!T) return;                       // le message d'erreur est géré par ui.js
  T.ColorManagement.legacyMode = false; // couleurs hexadécimales en sRGB, éclairage linéaire
  var PI = Math.PI;

  /* ================= Aléa reproductible ================= */
  function graine(s) { return function () { s |= 0; s = (s + 0x6d2b79f5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ================= Assembleur : fusionne des pièces colorées en une seule géométrie ================= */
  var tmpC = new T.Color(), mat4 = new T.Matrix4(), eu = new T.Euler(), qu = new T.Quaternion(), un = new T.Vector3(1, 1, 1), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3();
  var cacheGeo = {};

  /* Boîte aux arêtes biseautées, centrée. */
  function boiteBiseau(w, h, d, c) {
    var X = w / 2, Y = h / 2, Z = d / 2, out = [];
    c = Math.min(c, X * 0.9, Y * 0.9, Z * 0.9);
    function P(sx, sy, sz, axe) { return [sx * (axe === 0 ? X : X - c), sy * (axe === 1 ? Y : Y - c), sz * (axe === 2 ? Z : Z - c)]; }
    function tri(a, b, e) {
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * (a[0] + b[0] + e[0]) + ny * (a[1] + b[1] + e[1]) + nz * (a[2] + b[2] + e[2]) < 0) { var s = b; b = e; e = s; }
      out.push(a[0], a[1], a[2], b[0], b[1], b[2], e[0], e[1], e[2]);
    }
    function quad(a, b, e, f) { tri(a, b, e); tri(a, e, f); }
    [-1, 1].forEach(function (s) {
      quad(P(s, -1, -1, 0), P(s, 1, -1, 0), P(s, 1, 1, 0), P(s, -1, 1, 0));
      quad(P(-1, s, -1, 1), P(1, s, -1, 1), P(1, s, 1, 1), P(-1, s, 1, 1));
      quad(P(-1, -1, s, 2), P(1, -1, s, 2), P(1, 1, s, 2), P(-1, 1, s, 2));
      [-1, 1].forEach(function (t) {
        quad(P(s, t, -1, 0), P(s, t, 1, 0), P(s, t, 1, 1), P(s, t, -1, 1));
        quad(P(s, -1, t, 0), P(s, 1, t, 0), P(s, 1, t, 2), P(s, -1, t, 2));
        quad(P(-1, s, t, 1), P(1, s, t, 1), P(1, s, t, 2), P(-1, s, t, 2));
        [-1, 1].forEach(function (u) { tri(P(s, t, u, 0), P(s, t, u, 1), P(s, t, u, 2)); });
      });
    });
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out, 3)); return g;
  }
  function geo(cle, f) { return cacheGeo[cle] || (cacheGeo[cle] = f()); }

  function Piece() { this.pos = []; this.col = []; this.uv = []; this.nor = []; this.poli = []; }
  // Couleurs d'acier nu : rendues en chrome (métal pur, presque lisse)
  var CHROME = { '#646b75': 0.75, '#8a909a': 1, '#c9ced6': 1, '#8c8f95': 0.9, '#cfd8e0': 1, '#d8b04a': 0.9, '#c9962b': 0.85, '#c79a3c': 0.9, '#7a6a5a': 0.8, '#caa23a': 0.9 };
  Piece.prototype = {
    ajouter: function (g, m, couleur, ombre) {
      var p = g.index ? (g = g.toNonIndexed()).attributes.position : g.attributes.position, no = g.attributes.normal, nm = no && new T.Matrix3().getNormalMatrix(m), e1 = new T.Vector3(), e2 = new T.Vector3();
      tmpC.set(couleur); var po = CHROME[couleur] || 0;
      var r = tmpC.r, ve = tmpC.g, b = tmpC.b, i, k, n, s;
      for (i = 0; i < p.count; i += 3) {
        v1.fromBufferAttribute(p, i).applyMatrix4(m); v2.fromBufferAttribute(p, i + 1).applyMatrix4(m); v3.fromBufferAttribute(p, i + 2).applyMatrix4(m);
        this.pos.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z, v3.x, v3.y, v3.z);
        if (no) for (k = 0; k < 3; k++) { e1.fromBufferAttribute(no, i + k).applyMatrix3(nm).normalize(); this.nor.push(e1.x, e1.y, e1.z); }
        else { e1.subVectors(v2, v1).cross(e2.subVectors(v3, v1)).normalize(); for (k = 0; k < 3; k++) this.nor.push(e1.x, e1.y, e1.z); }
        // Texture projetée selon l'axe dominant de la face
        var ax = Math.abs((v2.y - v1.y) * (v3.z - v1.z) - (v2.z - v1.z) * (v3.y - v1.y)), ay = Math.abs((v2.z - v1.z) * (v3.x - v1.x) - (v2.x - v1.x) * (v3.z - v1.z)), az = Math.abs((v2.x - v1.x) * (v3.y - v1.y) - (v2.y - v1.y) * (v3.x - v1.x));
        var t = [v1, v2, v3];
        s = ombre ? 0.9 + ((i * 7919) % 13) / 65 : 1;
        for (k = 0; k < 3; k++) {
          n = t[k];
          if (ax >= ay && ax >= az) this.uv.push(n.z / 5, n.y / 5); else if (ay >= az) this.uv.push(n.x / 5, n.z / 5); else this.uv.push(n.x / 5, n.y / 5);
          this.col.push(r * s, ve * s, b * s); this.poli.push(po);
        }
      }
      return this;
    },
    mat: function (x, y, z, rx, ry, rz) { return mat4.compose(v1.set(x, y, z), qu.setFromEuler(eu.set(rx || 0, ry || 0, rz || 0)), un); },
    boite: function (w, h, d, x, y, z, c, rx, ry, rz) { return this.ajouter(geo('b' + [w, h, d], function () { return new T.BoxGeometry(w, h, d).toNonIndexed(); }), this.mat(x, y, z, rx, ry, rz), c, true); },
    bis: function (w, h, d, x, y, z, c, rx, ry, rz, e) { return this.ajouter(geo('c' + [w, h, d, e], function () { return boiteBiseau(w, h, d, e || Math.min(w, h, d) * 0.22); }), this.mat(x, y, z, rx, ry, rz), c, false); },
    cyl: function (r1, r2, h, n, x, y, z, c, rx, ry, rz) { return this.ajouter(geo('y' + [r1, r2, h, n], function () { return new T.CylinderGeometry(r1, r2, h, n).toNonIndexed(); }), this.mat(x, y, z, rx, ry, rz), c, false); },
    boule: function (r, x, y, z, c, sx, sy, sz, n) {
      var m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion(), new T.Vector3(sx || 1, sy || 1, sz || 1));
      return this.ajouter(geo('s' + [r, n], function () { return new T.SphereGeometry(r, n || 10, Math.max(5, (n || 10) - 2)).toNonIndexed(); }), m, c, false);
    },
    roc: function (r, x, y, z, c, sx, sy, sz, ry) {
      var m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(ry || 0, (ry || 0) * 2, 0)), new T.Vector3(sx || 1, sy || 1, sz || 1));
      return this.ajouter(geo('r' + r, function () { return new T.DodecahedronGeometry(r, 0); }), m, c, true);
    },
    /* membre entre deux points */
    membre: function (a, b, w, d, c, rond) {
      var A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]), D = B.clone().sub(A), L = D.length();
      var m = new T.Matrix4().compose(A.add(B).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), D.normalize()), new T.Vector3(1, 1, 1));
      L = Math.round(L * 1000) / 1000;
      return this.ajouter(rond ? geo('m' + [w, d, L], function () { return new T.CylinderGeometry(d, w, L, 8).toNonIndexed(); }) : geo('mb' + [w, d, L], function () { return boiteBiseau(w, L, d, Math.min(w, d) * 0.25); }), m, c, false);
    },
    /* ajoute un autre assemblage, déplacé et tourné autour de y */
    fusion: function (q, x, z, ry, y) {
      var c = Math.cos(ry || 0), s = Math.sin(ry || 0), i, a, b; for (i = 0; i < q.pos.length; i += 3) { a = q.pos[i]; b = q.pos[i + 2]; this.pos.push(a * c + b * s + x, q.pos[i + 1] + (y || 0), -a * s + b * c + z); a = q.nor[i]; b = q.nor[i + 2]; this.nor.push(a * c + b * s, q.nor[i + 1], -a * s + b * c); this.col.push(q.col[i], q.col[i + 1], q.col[i + 2]); }
      for (i = 0; i < q.uv.length; i++) this.uv.push(q.uv[i]); for (i = 0; i < q.poli.length; i++) this.poli.push(q.poli[i]); return this;
    },
    /* ruban texturé entre deux points (feuilles, herbes) ; w = demi-largeur */
    bande: function (a, b, w, u0, u1, debout) {
      var P = [[a[0] - w[0], a[1] - w[1], a[2] - w[2]], [a[0] + w[0], a[1] + w[1], a[2] + w[2]], [b[0] + w[0], b[1] + w[1], b[2] + w[2]], [b[0] - w[0], b[1] - w[1], b[2] - w[2]]], U = debout ? [[0, u0], [1, u0], [1, u1], [0, u1]] : [[u0, 0], [u0, 1], [u1, 1], [u1, 0]], t = this;
      [0, 1, 2, 0, 2, 3].forEach(function (i) { t.pos.push(P[i][0], P[i][1], P[i][2]); t.nor.push(0, 1, 0); t.uv.push(U[i][0], U[i][1]); t.col.push(1, 1, 1); t.poli.push(0); }); return this;
    },
    geometrie: function () {
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
      g.setAttribute('poli', new T.Float32BufferAttribute(this.poli, 1));
      g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3)); g.computeBoundingSphere();
      return g;
    }
  };

  /* ================= Textures ================= */
  function toile(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function texture(c, rep) {
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }
  function fissure(x, X, Y, L, al, coul) {
    var a = al() * 6.3, i;
    x.strokeStyle = coul; x.lineWidth = 0.7 + al() * 1.6; x.beginPath(); x.moveTo(X, Y);
    for (i = 0; i < L; i++) { a += (al() - 0.5) * 1.3; X += Math.cos(a) * 11; Y += Math.sin(a) * 11; x.lineTo(X, Y); if (al() < 0.12 && L > 5) { x.stroke(); fissure(x, X, Y, L >> 1, al, coul); x.beginPath(); x.moveTo(X, Y); } }
    x.stroke();
  }
  function grain(x, w, h, n, al, clair, sombre) {
    for (var i = 0; i < n; i++) {
      var s = al() * 2.4 + 0.5;
      x.fillStyle = al() < 0.5 ? 'rgba(255,255,255,' + al() * clair + ')' : 'rgba(0,0,0,' + al() * sombre + ')';
      x.fillRect(al() * w, al() * h, s, s);
    }
  }
  var usure = null;
  function texUsure() {                              // salissure neutre pour bâtiments et béton
    if (usure) return usure;
    var c = toile(512, 512), x = c.getContext('2d'), al = graine(5), i, g;
    var b1 = bruit(61), b2 = bruit(62); c = pixels(512, function (u, v) { var n = b1(u, v, 4, 6), m = b2(u, v, 9, 4), e = m > 0.62 ? 0.86 : 1, q = (196 + n * 66) * e; return [Math.min(255, q), Math.min(255, q * 0.985), Math.min(255, q * 0.96)]; }); x = c.getContext('2d');
    for (i = 0; i < 70; i++) {
      var X = al() * 512, Y = al() * 512, R = 20 + al() * 90;
      g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, 'rgba(' + (al() < 0.6 ? '50,44,38' : '255,250,240') + ',' + al() * 0.22 + ')'); g.addColorStop(1, 'rgba(60,50,40,0)');
      x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    }
    for (i = 0; i < 46; i++) { X = al() * 512; Y = al() * 400; R = 40 + al() * 130; g = x.createLinearGradient(0, Y, 0, Y + R); g.addColorStop(0, 'rgba(35,30,26,' + al() * 0.3 + ')'); g.addColorStop(1, 'rgba(35,30,26,0)'); x.fillStyle = g; x.fillRect(X, Y, 2 + al() * 12, R); }
    grain(x, 512, 512, 9000, al, 0.12, 0.16);
    for (i = 0; i < 9; i++) fissure(x, al() * 512, al() * 512, 12, al, 'rgba(25,20,18,.5)');
    usure = texture(c, true); usure.h = hauteurs(c, function (u, v) { return b2(u, v, 9, 4) > 0.62 ? -0.18 : 0; }); return usure;
  }
  /* Bruit doux périodique (nuages, sable, camouflage) */
  function bruit(s) {
    var al = graine(s), t = new Float32Array(4096), i; for (i = 0; i < 4096; i++) t[i] = al();
    function v(x, y, p) { var a = Math.floor(x), b = Math.floor(y), u = x - a, w = y - b, c = (a + 1) % p, d = (b + 1) % p; a %= p; b %= p; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); var h = function (m, n) { return t[(m * 57 + n * 131 + p * 7) & 4095]; }; return (h(a, b) * (1 - u) + h(c, b) * u) * (1 - w) + (h(a, d) * (1 - u) + h(c, d) * u) * w; }
    return function (x, y, p, o) { var r = 0, a = 0.5, k, n = 0; for (k = 0; k < o; k++) { r += v(x * p, y * p, p) * a; n += a; a *= 0.55; p *= 2; } return r / n; }; // x, y dans [0,1[
  }
  function pixels(n, f) { var c = toile(n, n), x = c.getContext('2d'), d = x.createImageData(n, n), i, j, k = 0, r; for (j = 0; j < n; j++) for (i = 0; i < n; i++, k += 4) { r = f(i / n, j / n); d.data[k] = r[0]; d.data[k + 1] = r[1]; d.data[k + 2] = r[2]; d.data[k + 3] = r[3] === undefined ? 255 : r[3]; } x.putImageData(d, 0, 0); return c; }
  function texCamo() {                               // tenue : taches neutres, teintées par la couleur du soldat
    var a = bruit(41), b = bruit(77), t = texture(pixels(256, function (x, y) { var n = a(x, y, 5, 3), m = b(x, y, 7, 3), v = n > 0.56 ? 120 : m > 0.57 ? 168 : n < 0.4 ? 250 : 214; v += (((x * 256) & 1) ^ ((y * 256) & 1)) * 9 - 5; return [v, v * (n > 0.56 ? 0.96 : 1), v * 0.95]; }), true); t.repeat.set(6, 6); return t;
  }
  function texMetal() { // rayures et usure des bords
    var c = toile(256, 256), x = c.getContext('2d'), al = graine(23), i; x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, 256, 256); grain(x, 256, 256, 5000, al, 0.14, 0.18);
    for (i = 0; i < 90; i++) { x.strokeStyle = al() < 0.5 ? 'rgba(255,255,255,' + al() * 0.5 + ')' : 'rgba(0,0,0,' + al() * 0.35 + ')'; x.lineWidth = 0.4 + al(); x.beginPath(); var X = al() * 256, Y = al() * 256; x.moveTo(X, Y); x.lineTo(X + (al() - 0.5) * 60, Y + (al() - 0.5) * 24); x.stroke(); }
    var t = texture(c, true); t.repeat.set(4, 4); t.h = hauteurs(c); return t;
  }
  /* Relief : une carte de hauteur devient une « normal map » (plis, fissures, cailloux) ou une carte de rugosité. */
  function hauteurs(c, plus) { // luminance d'une image, plus une fonction facultative
    var n = c.width, d = c.getContext('2d').getImageData(0, 0, n, n).data, h = new Float32Array(n * n), i, j, k; for (k = 0; k < n * n; k++) h[k] = (d[k * 4] + d[k * 4 + 1] + d[k * 4 + 2]) / 765;
    if (plus) for (j = 0, k = 0; j < n; j++) for (i = 0; i < n; i++, k++) h[k] += plus(i / n, j / n); return h;
  }
  function donnees(c, t, f) { var x = c.getContext('2d'), d = x.createImageData(c.width, c.height), i; f(d.data); for (i = 3; i < d.data.length; i += 4) d.data[i] = 255; x.putImageData(d, 0, 0); var o = new T.CanvasTexture(c); o.wrapS = o.wrapT = T.RepeatWrapping; o.anisotropy = 4; if (t) o.repeat.copy(t.repeat); return o; }
  function relief(h, force, t) {
    var n = Math.round(Math.sqrt(h.length)), m = n - 1;
    return donnees(toile(n, n), t, function (d) { for (var j = 0, k = 0; j < n; j++) for (var i = 0; i < n; i++, k += 4) { var a = (h[j * n + ((i - 1) & m)] - h[j * n + ((i + 1) & m)]) * force, b = (h[((j + 1) & m) * n + i] - h[((j - 1) & m) * n + i]) * force, l = 1 / Math.sqrt(a * a + b * b + 1); d[k] = (a * l * 0.5 + 0.5) * 255; d[k + 1] = (b * l * 0.5 + 0.5) * 255; d[k + 2] = (l * 0.5 + 0.5) * 255; } });
  }
  function rugosite(h, bas, haut, t) { var n = Math.round(Math.sqrt(h.length)); return donnees(toile(n, n), t, function (d) { for (var k = 0; k < h.length; k++) { var v = Math.max(0, Math.min(1, bas + (haut - bas) * h[k])) * 255; d[k * 4] = d[k * 4 + 1] = v; d[k * 4 + 2] = 255; } }); }
  /* Plis de tissu : crêtes de bruit étirées, plus la trame de la toile */
  function plis() { var a = bruit(12), b = bruit(33); return function (x, y) { var q = a((x + y * 0.35) % 1, (y * 0.5) % 1, 4, 3), r = b(x, y, 6, 2), cr = 1 - Math.abs(q * 2 - 1) * 2.6; return Math.max(0, cr) * Math.max(0, cr) * 1.5 * (0.35 + r) + Math.sin(x * 804) * Math.sin(y * 804) * 0.05; }; }
  /* Sol : carreau répétable de 12 m, plus une grande couche de variations sur toute la carte. */
  function texSol(iM) {
    var M = C.mondes[iM], w = 1024, c = toile(w, w), x = c.getContext('2d'), al = graine(iM * 31 + 3), i, X, Y, R, g, k;
    x.fillStyle = M.sol[0]; x.fillRect(0, 0, w, w);
    function tache(X, Y, R, coul) { for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) { var u = X + a * w, v = Y + b * w; if (u < -R || v < -R || u > w + R || v > w + R) continue; g = x.createRadialGradient(u, v, 0, u, v, R); g.addColorStop(0, coul); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(u - R, v - R, R * 2, R * 2); } }
    for (i = 0; i < 70; i++) tache(al() * w, al() * w, 40 + al() * 130, al() < 0.55 ? 'rgba(40,26,12,' + al() * 0.17 + ')' : 'rgba(255,236,200,' + al() * 0.16 + ')');
    grain(x, w, w, 42000, al, 0.17, 0.22);
    if (iM === 0) {
      for (i = 0; i < 900; i++) { X = al() * w; Y = al() * w; R = 1 + al() * al() * 7; x.fillStyle = 'rgba(40,26,14,.35)'; x.beginPath(); x.ellipse(X + R * 0.5, Y + R * 0.4, R * 1.1, R * 0.8, al() * 3, 0, 7); x.fill(); x.fillStyle = ['#cdb48c', '#a88c64', '#dcc6a0', '#927650'][i % 4]; x.beginPath(); x.ellipse(X, Y, R, R * 0.75, al() * 3, 0, 7); x.fill(); }
      for (i = 0; i < 7; i++) fissure(x, al() * w, al() * w, 9, al, 'rgba(80,54,28,.4)');
    } else if (iM === 1) {
      for (i = 0; i < 16; i++) fissure(x, al() * w, al() * w, 20, al, 'rgba(12,12,14,.7)');
      for (i = 0; i < 420; i++) { X = al() * w; Y = al() * w; R = 1.5 + al() * al() * 9; x.fillStyle = ['#8d867c', '#6b665f', '#a39a8d'][i % 3]; x.fillRect(X, Y, R, R * 0.8); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(X, Y + R * 0.8, R * 1.2, 1.5); }
    } else {
      k = iM === 2 ? 512 : 256; for (X = 0; X < w; X += k) for (Y = 0; Y < w; Y += k) { x.fillStyle = al() < 0.5 ? 'rgba(0,0,0,' + al() * 0.12 + ')' : 'rgba(255,255,255,' + al() * 0.07 + ')'; x.fillRect(X, Y, k, k); x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 5; x.strokeRect(X, Y, k, k); x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2; x.strokeRect(X + 4, Y + 4, k - 8, k - 8); if (iM === 3) for (i = 0; i < 4; i++) { x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.arc(X + (i % 2 ? k - 20 : 20), Y + (i > 1 ? k - 20 : 20), 5, 0, 7); x.fill(); } }
      if (iM === 2) for (i = 0; i < 9; i++) fissure(x, al() * w, al() * w, 14, al, 'rgba(30,30,24,.55)');
      for (i = 0; i < 6; i++) tache(al() * w, al() * w, 60 + al() * 60, 'rgba(10,8,8,.35)');
    }
    var t = texture(c, true); t.anisotropy = 8; var bo = bruit(iM * 7 + 201); t.h = hauteurs(c, iM < 2 ? function (u, v) { return bo(u, v, 10, 5) * 1.1; } : null); return t;
  }
  function texGrand(iM) {                            // traces de chenilles, cratères, zones claires et sombres
    var w = 1024, c = toile(w, w), x = c.getContext('2d'), al = graine(iM * 71 + 5), i, X, Y, R, g, a, k;
    for (i = 0; i < 80; i++) { X = al() * w; Y = al() * w; R = 50 + al() * 150; g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, al() < 0.5 ? 'rgba(50,34,18,' + al() * 0.28 + ')' : 'rgba(255,232,190,' + al() * 0.2 + ')'); g.addColorStop(1, 'rgba(120,90,60,0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, 2 * R, 2 * R); }
    if (iM !== 3) for (i = 0; i < 5; i++) { X = al() * w; Y = al() * w; a = al() * 6; for (k = 0; k < 170; k++) { a += (al() - 0.5) * 0.06; X += Math.cos(a) * 5; Y += Math.sin(a) * 5; x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = 'rgba(40,26,14,.2)'; x.fillRect(-1.5, -14, 3, 5); x.fillRect(-1.5, 9, 3, 5); x.restore(); } }
    for (i = 0; i < 16; i++) { X = 130 + al() * 760; Y = 130 + al() * 760; R = 8 + al() * 16; g = x.createRadialGradient(X, Y, R * 0.1, X, Y, R * 1.8); g.addColorStop(0, 'rgba(14,10,8,.75)'); g.addColorStop(0.45, 'rgba(30,22,16,.5)'); g.addColorStop(1, 'rgba(30,22,16,0)'); x.fillStyle = g; x.beginPath(); x.arc(X, Y, R * 1.8, 0, 7); x.fill(); }
    if (iM === 2) { x.strokeStyle = 'rgba(235,205,70,.5)'; x.lineWidth = 3; x.beginPath(); x.arc(w / 2, w / 2, 62, 0, 7); x.stroke(); x.fillStyle = 'rgba(235,225,190,.5)'; x.fillRect(w / 2 - 26, w / 2 - 34, 9, 68); x.fillRect(w / 2 + 17, w / 2 - 34, 9, 68); x.fillRect(w / 2 - 20, w / 2 - 5, 40, 9); }
    if (iM === 3) { x.lineWidth = 5; x.setLineDash([16, 12]); x.strokeStyle = 'rgba(240,180,40,.6)'; x.strokeRect(w / 2 - 66, w / 2 - 66, 132, 132); }
    return texture(c);
  }
  function texCiel(iM) {
    var M = C.mondes[iM], w = 1024, h = 512, c = toile(w, h), x = c.getContext('2d'), al = graine(iM * 17 + 9), n = bruit(iM * 13 + 101), n2 = bruit(iM * 13 + 55), g = x.createLinearGradient(0, 0, 0, h * 0.52), i, X, R, H;
    g.addColorStop(0, M.ciel[0]); g.addColorStop(0.62, M.ciel[1]); g.addColorStop(1, M.ciel[2]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    // Halo du soleil
    var P = M.soleilPos, l = Math.hypot(P[0], P[1], P[2]), sx = ((Math.atan2(P[2], -P[0]) / (2 * PI)) + 1) % 1 * w, sy = Math.acos(P[1] / l) / PI * h;
    [-w, 0, w].forEach(function (o) { g = x.createRadialGradient(sx + o, sy, 2, sx + o, sy, 210); g.addColorStop(0, '#fffdf4'); g.addColorStop(0.05, M.soleil + 'd8'); g.addColorStop(0.24, M.soleil + '4a'); g.addColorStop(1, M.soleil + '00'); x.fillStyle = g; x.fillRect(0, 0, w, h * 0.55); });
    // Nuages : bruit fractal, éclairés par le haut
    var d = x.getImageData(0, 0, w, 280), k = 0, j, a, b, dens = [0.545, 0.44, 0.5, 0.42][iM], S = new T.Color(M.soleil), sombre = iM === 3 ? 0.35 : iM === 1 ? 0.55 : 0.72;
    for (j = 0; j < 280; j++) { var v = j / h, pe = 1 / (0.62 - v), fo = Math.min(1, Math.max(0, (0.52 - v) * 9)); for (i = 0; i < w; i++, k += 4) { var u = i / w, y1 = (pe * 0.31) % 1; a = n(u, y1, 6, 5); b = n2(u, (y1 + 0.012) % 1, 6, 4); var q = Math.max(0, Math.min(1, (a - dens) * 4.2)) * fo; if (q <= 0) continue; var lum = sombre + (1 - sombre) * Math.max(0, Math.min(1, 1.25 - (b - dens) * 3)); q *= 0.85; if (iM === 3) lum *= 0.62; d.data[k] += (255 * lum * (0.6 + 0.4 * S.r) - d.data[k]) * q; d.data[k + 1] += (250 * lum * (0.62 + 0.36 * S.g) - d.data[k + 1]) * q; d.data[k + 2] += (245 * lum * (0.68 + 0.3 * S.b) - d.data[k + 2]) * q; } }
    x.putImageData(d, 0, 0);
    // Relief et silhouettes lointaines, noyés dans la brume
    [[0.45, 34], [0.8, 18]].forEach(function (z, r) {
      tmpC.set(M.brume).lerp(new T.Color('#4a3c32'), 0.16 + r * 0.1); x.fillStyle = '#' + tmpC.getHexString(); x.globalAlpha = z[0]; var base = h * 0.51; x.beginPath(); x.moveTo(0, base);
      if (iM === 0 || iM === 2) { for (X = 0; X <= w; X += 4) x.lineTo(X, base - z[1] * (0.2 + n(X / w, 0.3 + r * 0.3, 5, 4) * 1.3)); x.lineTo(w, base); x.fill(); }
      else for (X = 0; X < w;) { R = 8 + al() * 24; H = z[1] * (0.4 + al() * 1.1); x.fillRect(X, base - H, R, H + 4); if (al() < 0.3) x.fillRect(X + R * 0.3, base - H - 14, 2, 14); X += R + (al() < 0.3 ? al() * 14 : 0); }
    });
    x.globalAlpha = 1; g = x.createLinearGradient(0, h * 0.455, 0, h * 0.515); g.addColorStop(0, M.brume + '00'); g.addColorStop(1, M.brume); x.fillStyle = g; x.fillRect(0, h * 0.455, w, h * 0.065); x.fillStyle = M.brume; x.fillRect(0, h * 0.515, w, h);
    return texture(c);
  }
  var alphas = {};
  /* Transparence découpée : la forme vient d'une carte alpha séparée, la couleur déborde des bords (pas de liseré). */
  function decoupe(c, fond) {
    var w = c.width, h = c.height, a = toile(w, h), x = a.getContext('2d'), s = c.getContext('2d').getImageData(0, 0, w, h), d = x.createImageData(w, h), k, y = c.getContext('2d'); for (k = 0; k < w * h * 4; k += 4) { d.data[k] = d.data[k + 1] = d.data[k + 2] = s.data[k + 3]; d.data[k + 3] = 255; } x.putImageData(d, 0, 0);
    y.globalCompositeOperation = 'destination-over'; y.fillStyle = fond; y.fillRect(0, 0, w, h); var t = new T.CanvasTexture(a); t.anisotropy = 4; return t;
  }
  function texPalme() { // vraie palme : nervure et folioles fines, pointes sèches
    var w = 512, h = 128, c = toile(w, h), x = c.getContext('2d'), al = graine(8), i, k, g;
    for (k = -1; k <= 1; k += 2) for (i = 0; i < 92; i++) {
      var X = 10 + i * 5.1, L = 60 * Math.sin(Math.min(1, (i + 5) / 30) * PI / 2) * (1 - Math.pow(i / 97, 3)) * (0.88 + al() * 0.14), av = 26 + al() * 16, y0 = 64, y1 = 64 + k * L, xe = Math.min(w - 2, X + av), e = 2.5 + al() * 1.2, v = al();
      g = x.createLinearGradient(X, y0, xe, y1); g.addColorStop(0, v < 0.4 ? '#4d6a2a' : '#5d7a33'); g.addColorStop(0.7, v < 0.4 ? '#73893f' : '#8da04d'); g.addColorStop(1, v < 0.3 ? '#a98f4e' : '#a5ad5c'); x.fillStyle = g;
      x.beginPath(); x.moveTo(X - e * 0.5, y0); x.quadraticCurveTo(X + av * 0.32 - e, y0 + k * L * 0.56, xe, y1); x.quadraticCurveTo(X + av * 0.32 + e, y0 + k * L * 0.5, X + e * 0.9, y0); x.fill();
    }
    g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#a08a55'); g.addColorStop(1, '#8a9a50'); x.strokeStyle = g; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 64); x.lineTo(w - 20, 64); x.stroke();
    alphas.palme = decoupe(c, '#6f8440'); return texture(c);
  }
  function texHerbe() { var c = toile(256, 256), x = c.getContext('2d'), al = graine(4), i; x.scale(2, 2); for (i = 0; i < 70; i++) { var X = 64 + (al() - 0.5) * 44, a = (al() - 0.5) * 100; x.strokeStyle = ['#c9ae72', '#b0965a', '#dcc68e', '#9a8450'][i % 4]; x.lineWidth = 0.9 + al() * 1.3; x.beginPath(); x.moveTo(X, 128); x.quadraticCurveTo(X + a * 0.2, 70, X + a, 6 + al() * 60); x.stroke(); } alphas.herbe = decoupe(c, '#b59c62'); return texture(c); }
  function texBouffee() { var n = bruit(91); return new T.CanvasTexture(pixels(128, function (x, y) { var d = Math.hypot(x - 0.5, y - 0.5) * 2, a = n(x, y, 4, 4), v = Math.max(0, Math.min(1, (1 - d) * 2.2 - (1 - a) * 1.25)); return [150 + a * 105, 150 + a * 105, 150 + a * 105, v * 255]; })); }
  function texEclair() { var c = toile(128, 128), x = c.getContext('2d'), al = graine(6), i, g = x.createRadialGradient(64, 64, 0, 64, 64, 34); x.translate(64, 64); x.fillStyle = 'rgba(255,170,60,.75)'; for (i = 0; i < 13; i++) { var a = i / 13 * 6.283 + al() * 0.3, L = 26 + al() * 36; x.beginPath(); x.moveTo(Math.cos(a - 0.2) * 9, Math.sin(a - 0.2) * 9); x.lineTo(Math.cos(a) * L, Math.sin(a) * L); x.lineTo(Math.cos(a + 0.2) * 9, Math.sin(a + 0.2) * 9); x.fill(); } x.translate(-64, -64); g.addColorStop(0, '#fff'); g.addColorStop(0.4, 'rgba(255,226,140,.95)'); g.addColorStop(1, 'rgba(255,140,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return texture(c); }
  var halo = null;
  function texHalo() { if (halo) return halo; var c = toile(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.35, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (halo = texture(c)); }
  function texTrou() { return texture(pixels(64, function (x, y) { var d = Math.hypot(x - 0.5, y - 0.5) * 2, r = 1 - d + Math.sin(Math.atan2(y - 0.5, x - 0.5) * 7) * 0.08; return d < 0.28 ? [14, 11, 9, 255] : [70, 58, 46, Math.max(0, Math.min(1, r * 1.5)) * 200]; })); }

  /* ================= Matières ================= */
  function plisSeuls() { var n = 256, h = new Float32Array(n * n), f = plis(), k = 0; for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) h[k++] = f(i / n, j / n); return h; }
  var tMetal = null;
  function texMetal_() { if (!tMetal) { tMetal = texMetal(); tMetal.nm = relief(tMetal.h, 1.6, tMetal); tMetal.ru = rugosite(tMetal.h, 1.3, 0.75, tMetal); } return tMetal; }
  /* Les pièces d'acier nu (attribut « poli ») deviennent du chrome sans appel de dessin en plus. */
  function chromer(m) {
    m.onBeforeCompile = function (s) {
      s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute float poli;varying float vPoli;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPoli=poli;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', 'varying float vPoli;\n#include <common>').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,sqrt(diffuseColor.rgb)*.95,vPoli);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.13*(.6+roughnessFactor),vPoli);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,1.,vPoli);');
    };
    m.customProgramCacheKey = function () { return 'chrome'; };
  }
  var M_ = {};
  function matiere(nom) {
    if (M_[nom]) return M_[nom];
    var m;
    if (nom === 'metal' || nom === 'arme' || nom === 'laque') {
      var tm = texMetal_(), o = { vertexColors: true, map: tm, normalMap: tm.nm, roughnessMap: tm.ru, roughness: nom === 'arme' ? 0.5 : 0.62, metalness: nom === 'arme' ? 0.7 : 0.55, envMapIntensity: nom === 'arme' ? 1.25 : 1.1 };
      if (nom === 'laque') { o.clearcoat = 0.85; o.clearcoatRoughness = 0.12; o.metalness = 0.35; m = new T.MeshPhysicalMaterial(o); } else m = new T.MeshStandardMaterial(o); // laque : peinture vernie
      m.normalScale.set(0.5, 0.5); chromer(m);
    }
    else if (nom === 'tenue' || nom === 'casque') {
      var tc = matiere.camo || (matiere.camo = texCamo()); if (!tc.nm) { tc.nm = relief(plisSeuls(), 2.6, tc); tc.nm.repeat.set(5, 5); }
      m = nom === 'tenue' ? new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, map: tc, normalMap: tc.nm, envMapIntensity: 0.9 })
        : new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, map: tc, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.7 });
    }
    else if (nom === 'decor') { var tu = texUsure(); m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, map: tu, normalMap: relief(tu.h, 3.2), roughnessMap: rugosite(tu.h, 1.15, 0.72), envMapIntensity: 0.85 }); }
    else if (nom === 'palme' || nom === 'herbe') { var tp = nom === 'palme' ? texPalme() : texHerbe(); m = new T.MeshStandardMaterial({ map: tp, alphaMap: alphas[nom], alphaTest: 0.42, side: T.DoubleSide, roughness: nom === 'palme' ? 0.55 : 0.95, envMapIntensity: 0.8 }); }
    else if (nom === 'lueur') m = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    else if (nom === 'halo') m = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide });
    return (M_[nom] = m);
  }
  function maille(p, nom, ombre) { var m = new T.Mesh(p.geometrie ? p.geometrie() : p, matiere(nom)); m.castShadow = ombre !== false && nom !== 'lueur' && nom !== 'halo'; m.receiveShadow = nom !== 'lueur' && nom !== 'halo'; return m; }
  function groupe(parent, x, y, z) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(g); return g; }
  /* Donne à un robot ses propres matières, pour pouvoir le faire clignoter seul. */
  function individualiser(g) {
    var m = matiere('laque').clone(); chromer(m); m.emissive = new T.Color('#ffffff'); m.emissiveIntensity = 0;
    g.traverse(function (o) { if (o.isMesh && o.material === M_.metal) o.material = m; });
    g.userData.flash = m; return g;
  }

  /* ================= Armes (pointent vers -Z, poignée à l'origine) =================
     mire : hauteur de la ligne de visée ; bouche : bout du canon ; appui : main gauche ; ejec : fenêtre d'éjection */
  var N = '#24272c', G2 = '#3b4047', AC = '#646b75', K0 = '#15171a';
  function rail(p, z0, z1, y, w) { var n = Math.round(Math.abs(z1 - z0) / 0.021), i; p.boite(w * 0.7, 0.012, Math.abs(z1 - z0), 0, y, (z0 + z1) / 2, N); for (i = 0; i < n; i++) p.boite(w, 0.011, 0.011, 0, y + 0.01, z0 + (z1 - z0) * (i + 0.5) / n, G2); }
  function viseurPoint(p, l, y, z, c) { // viseur à point rouge : cadre ouvert
    var w = 0.046, h = 0.05; p.bis(0.036, 0.014, 0.07, 0, y + 0.004, z, N).bis(0.0045, h, 0.024, -w / 2, y + 0.034, z, G2, 0.12).bis(0.0045, h, 0.024, w / 2, y + 0.034, z, G2, 0.12).bis(w + 0.0045, 0.005, 0.024, 0, y + 0.0595, z - 0.003, G2).bis(w - 0.002, 0.008, 0.02, 0, y + 0.0115, z, K0).cyl(0.007, 0.007, 0.008, 10, -w / 2 + 0.004, y + 0.004, z + 0.02, AC, 0, 0, PI / 2).bis(0.012, 0.014, 0.03, w / 2 + 0.006, y + 0.012, z, G2); l.boite(0.0028, 0.0028, 0.001, 0, y + 0.034, z - 0.012, c || '#ff3030');
  }
  function lunette(p, l, y, z, L, c) { p.cyl(0.017, 0.017, L, 14, 0, y, z, K0, PI / 2).cyl(0.026, 0.02, 0.09, 14, 0, y, z - L / 2, K0, PI / 2).cyl(0.02, 0.024, 0.06, 14, 0, y, z + L / 2, K0, PI / 2).cyl(0.012, 0.012, 0.02, 10, 0, y + 0.022, z, G2).cyl(0.012, 0.012, 0.02, 10, 0.022, y, z, G2, 0, 0, PI / 2).bis(0.024, 0.034, 0.02, 0, y - 0.028, z - L * 0.25, G2).bis(0.024, 0.034, 0.02, 0, y - 0.028, z + L * 0.25, G2); l.cyl(0.021, 0.021, 0.002, 14, 0, y, z - L / 2 - 0.045, c, PI / 2); }
  function poignee(p, c) { p.bis(0.034, 0.115, 0.046, 0, -0.062, 0.018, c || K0, 0.32).boite(0.006, 0.006, 0.07, 0, -0.052, -0.045, N).boite(0.006, 0.034, 0.006, 0, -0.036, -0.08, N).boite(0.007, 0.028, 0.008, 0, -0.03, -0.036, AC, 0.2); }
  var ARMES = {
    pistolet: { mire: 0.066, bouche: [0, 0.035, -0.2], appui: null, ejec: [0.02, 0.045, -0.06], f: function (p, l, c) {
      poignee(p, K0); p.bis(0.03, 0.028, 0.18, 0, 0.004, -0.085, N).bis(0.032, 0.034, 0.215, 0, 0.036, -0.08, AC); for (var i = 0; i < 5; i++) p.boite(0.034, 0.024, 0.004, 0, 0.036, 0.004 + i * 0.006, N); p.cyl(0.007, 0.007, 0.02, 8, 0, 0.036, -0.192, K0, PI / 2).boite(0.005, 0.01, 0.008, 0, 0.058, -0.18, K0).boite(0.006, 0.01, 0.008, -0.009, 0.058, 0.02, K0).boite(0.006, 0.01, 0.008, 0.009, 0.058, 0.02, K0).boite(0.02, 0.012, 0.045, 0, 0.044, -0.07, '#0d0e10'); l.boite(0.003, 0.003, 0.001, 0, 0.06, -0.1755, '#7dff9a'); } },
    fusil: { mire: 0.128, bouche: [0, 0.045, -0.66], appui: [0, -0.004, -0.33], ejec: [0.03, 0.05, -0.06], f: function (p, l, c) {
      var i, k; poignee(p); p.bis(0.048, 0.062, 0.24, 0, 0.012, -0.06, G2).bis(0.044, 0.05, 0.27, 0, 0.056, -0.06, N).bis(0.054, 0.05, 0.034, 0, 0.004, -0.17, G2);
      p.boite(0.002, 0.026, 0.06, 0.0225, 0.055, -0.06, '#8c8f95').boite(0.016, 0.012, 0.03, 0.027, 0.06, 0.03, K0).cyl(0.007, 0.007, 0.012, 8, -0.026, 0.02, -0.01, AC, 0, 0, PI / 2).cyl(0.006, 0.006, 0.01, 8, 0.026, 0.0, -0.08, AC, 0, 0, PI / 2);
      p.bis(0.036, 0.13, 0.062, 0, -0.085, -0.12, G2, 0.12).bis(0.034, 0.1, 0.058, 0, -0.185, -0.137, N, 0.24).bis(0.042, 0.018, 0.068, 0, -0.232, -0.15, K0, 0.24); for (i = 0; i < 4; i++) p.boite(0.039, 0.004, 0.05, 0, -0.06 - i * 0.022, -0.118 - i * 0.002, N, 0.12);
      p.bis(0.05, 0.058, 0.29, 0, 0.044, -0.34, N); for (i = 0; i < 5; i++) for (k = -1; k <= 1; k += 2) p.boite(0.002, 0.014, 0.036, k * 0.0255, 0.05, -0.23 - i * 0.052, '#0b0c0e').boite(0.036, 0.003, 0.03, 0, 0.0145, -0.23 - i * 0.052, G2);
      for (k = -1; k <= 1; k += 2) { for (i = 0; i < 9; i++) p.boite(0.006, 0.02, 0.011, k * 0.028, 0.044, -0.36 - i * 0.0135, G2); p.boite(0.0015, 0.004, 0.2, k * 0.0232, 0.036, -0.05, '#0c0d0f').cyl(0.003, 0.003, 0.049, 6, 0, 0.026, 0.04 - (k + 1) * 0.05, AC, 0, 0, PI / 2).boite(0.0012, 0.012, 0.05, k * 0.0246, 0.008, -0.02, '#1b1d20').boite(0.0012, 0.003, 0.022, k * 0.0252, 0.012, -0.03, '#d8d2c0'); } rail(p, 0.06, -0.48, 0.086, 0.024); p.cyl(0.0095, 0.0095, 0.17, 10, 0, 0.045, -0.55, AC, PI / 2).cyl(0.014, 0.014, 0.05, 10, 0, 0.045, -0.635, K0, PI / 2).boite(0.03, 0.004, 0.006, 0, 0.045, -0.63, AC).boite(0.03, 0.004, 0.006, 0, 0.045, -0.645, AC);
      viseurPoint(p, l, 0.094, -0.07, '#ff2a2a'); p.bis(0.008, 0.034, 0.012, 0, 0.11, -0.455, K0).bis(0.02, 0.012, 0.024, 0, 0.098, -0.455, N).bis(0.03, 0.026, 0.05, 0.034, 0.045, -0.4, K0).cyl(0.011, 0.011, 0.008, 10, 0.034, 0.045, -0.43, '#cfd8e0', PI / 2);
      p.cyl(0.015, 0.015, 0.13, 10, 0, 0.03, 0.13, N, PI / 2).bis(0.036, 0.1, 0.15, 0, 0.012, 0.22, G2).bis(0.04, 0.125, 0.018, 0, 0.004, 0.3, K0); l.boite(0.0485, 0.004, 0.05, 0, 0.03, -0.0, c); } },
    pompe: { mire: 0.104, bouche: [0, 0.05, -0.62], appui: [0, 0.004, -0.33], ejec: [0.03, 0.04, -0.08], f: function (p, l, c) {
      var i, b = '#6a4527'; poignee(p, '#5a391f'); p.bis(0.046, 0.074, 0.25, 0, 0.03, -0.06, G2).boite(0.002, 0.026, 0.07, 0.0235, 0.035, -0.07, '#0d0e10').cyl(0.0135, 0.0135, 0.46, 12, 0, 0.05, -0.4, AC, PI / 2).cyl(0.0125, 0.0125, 0.4, 12, 0, 0.02, -0.37, N, PI / 2).bis(0.046, 0.05, 0.17, 0, 0.015, -0.33, b); for (i = 0; i < 7; i++) p.boite(0.048, 0.046, 0.007, 0, 0.015, -0.265 - i * 0.022, '#3e2714');
      p.bis(0.03, 0.05, 0.02, 0, 0.035, -0.55, K0).bis(0.036, 0.055, 0.2, 0, 0.01, 0.15, b, -0.08).bis(0.04, 0.115, 0.1, 0, -0.01, 0.27, b, -0.08).bis(0.042, 0.125, 0.014, 0, -0.014, 0.325, K0, -0.08); rail(p, 0.03, -0.16, 0.07, 0.02); p.boite(0.006, 0.036, 0.01, 0, 0.078, -0.6, K0).boule(0.0045, 0, 0.099, -0.6, '#ffcf50'); for (i = 0; i < 5; i++) p.cyl(0.0085, 0.0085, 0.05, 8, -0.031, 0.03, 0.02 - i * 0.025, '#b0342a').cyl(0.0088, 0.0088, 0.012, 8, -0.031, 0.008, 0.02 - i * 0.025, '#d8b04a'); l.boite(0.0465, 0.004, 0.06, 0, 0.06, -0.06, c); } },
    sniper: { mire: 0.13, bouche: [0, 0.045, -0.98], appui: [0, -0.002, -0.33], ejec: [0.03, 0.05, -0.05], f: function (p, l, c) {
      var o = '#6d6440', i; poignee(p, o); p.bis(0.05, 0.06, 0.5, 0, 0.015, -0.2, o).bis(0.042, 0.04, 0.3, 0, 0.052, -0.05, N).cyl(0.0125, 0.015, 0.56, 12, 0, 0.045, -0.64, N, PI / 2).cyl(0.02, 0.02, 0.07, 10, 0, 0.045, -0.94, K0, PI / 2); for (i = 0; i < 3; i++) p.boite(0.042, 0.007, 0.01, 0, 0.045, -0.92 - i * 0.018, AC);
      p.cyl(0.005, 0.005, 0.06, 8, 0.045, 0.05, 0.02, AC, 0, 0, PI / 2 - 0.5).boule(0.011, 0.073, 0.036, 0.02, K0).bis(0.034, 0.08, 0.075, 0, -0.045, -0.12, K0).bis(0.036, 0.05, 0.2, 0, 0.018, 0.15, o).bis(0.042, 0.125, 0.12, 0, 0.0, 0.27, o).bis(0.044, 0.03, 0.12, 0, 0.066, 0.22, N).bis(0.044, 0.13, 0.016, 0, 0.0, 0.335, K0).cyl(0.006, 0.006, 0.2, 6, 0.022, -0.012, -0.42, N, PI / 2).cyl(0.006, 0.006, 0.2, 6, -0.022, -0.012, -0.42, N, PI / 2); rail(p, 0.08, -0.2, 0.078, 0.022); lunette(p, l, 0.13, -0.06, 0.24, '#5b8fd0'); l.boite(0.051, 0.004, 0.08, 0, 0.02, -0.2, c); } },
    roquette: { mire: 0.15, bouche: [0, 0.07, -0.72], appui: [0, -0.01, -0.3], ejec: null, f: function (p, l, c) {
      var o = '#59613f'; poignee(p); p.cyl(0.052, 0.052, 0.95, 16, 0, 0.07, -0.12, o, PI / 2).cyl(0.062, 0.062, 0.07, 16, 0, 0.07, -0.58, N, PI / 2).cyl(0.056, 0.07, 0.12, 16, 0, 0.07, 0.4, N, PI / 2).cyl(0.058, 0.058, 0.03, 16, 0, 0.07, -0.05, N, PI / 2).cyl(0.058, 0.058, 0.03, 16, 0, 0.07, -0.35, N, PI / 2).bis(0.034, 0.09, 0.04, 0, -0.03, -0.3, K0).bis(0.03, 0.05, 0.12, -0.055, 0.12, -0.12, N).cyl(0.02, 0.02, 0.13, 10, -0.055, 0.15, -0.12, K0, PI / 2).cyl(0.012, 0.045, 0.16, 12, 0, 0.07, -0.7, '#7a8052', -PI / 2); l.cyl(0.0535, 0.0535, 0.012, 16, 0, 0.07, -0.45, c, PI / 2); viseurPoint(p, l, 0.12, -0.02, '#ff2a2a'); } },
    plasma: { mire: 0.14, bouche: [0, 0.05, -0.62], appui: [0, -0.01, -0.3], ejec: null, f: function (p, l, c) {
      var v = '#443660', i; poignee(p); p.bis(0.074, 0.1, 0.3, 0, 0.035, -0.08, v).bis(0.05, 0.07, 0.16, 0, 0.01, 0.13, N).bis(0.026, 0.026, 0.36, 0.032, 0.06, -0.4, AC).bis(0.026, 0.026, 0.36, -0.032, 0.06, -0.4, AC).bis(0.07, 0.03, 0.26, 0, 0.012, -0.34, N).bis(0.05, 0.1, 0.05, 0, -0.06, -0.14, v, 0.15); for (i = 0; i < 4; i++) p.bis(0.092, 0.07, 0.022, 0, 0.05, -0.27 - i * 0.09, N); rail(p, 0.05, -0.2, 0.092, 0.026); viseurPoint(p, l, 0.104, -0.08, '#d9a0ff'); l.cyl(0.014, 0.014, 0.35, 10, 0, 0.06, -0.41, c, PI / 2).boite(0.0755, 0.012, 0.2, 0, 0.055, -0.08, c).boite(0.0515, 0.05, 0.014, 0, -0.06, -0.14, c, 0.15); } },
    titan: { mire: 0.15, bouche: [0, 0.03, -0.64], appui: [-0.02, 0.0, -0.22], ejec: [0.06, 0.02, -0.05], f: function (p, l, c) {
      var i; poignee(p); p.bis(0.12, 0.13, 0.26, 0, 0.03, -0.06, '#5c3030').bis(0.08, 0.1, 0.13, 0.09, -0.01, -0.02, G2).bis(0.06, 0.06, 0.18, 0, 0.03, 0.14, N).cyl(0.062, 0.062, 0.04, 16, 0, 0.03, -0.21, N, PI / 2).cyl(0.056, 0.056, 0.02, 16, 0, 0.03, -0.42, N, PI / 2).cyl(0.056, 0.056, 0.03, 16, 0, 0.03, -0.6, N, PI / 2); for (i = 0; i < 6; i++) p.cyl(0.0115, 0.0115, 0.42, 8, Math.cos(i * PI / 3) * 0.038, 0.03 + Math.sin(i * PI / 3) * 0.038, -0.42, AC, PI / 2); for (i = 0; i < 7; i++) p.boite(0.05, 0.008, 0.016, 0.07 + i * 0.004, 0.06 - i * 0.012, -0.02, '#c79a3c'); rail(p, 0.04, -0.17, 0.1, 0.026); viseurPoint(p, l, 0.112, -0.08, '#ff2a2a'); l.boite(0.122, 0.008, 0.16, 0, 0.05, -0.06, c); } },
    rail: { mire: 0.145, bouche: [0, 0.04, -0.86], appui: [0, -0.02, -0.32], ejec: null, f: function (p, l, c) {
      var i; poignee(p); p.bis(0.062, 0.095, 0.28, 0, 0.03, -0.06, '#2d4656').bis(0.046, 0.07, 0.18, 0, 0.012, 0.15, N).bis(0.028, 0.026, 0.62, 0, 0.076, -0.5, AC).bis(0.028, 0.026, 0.62, 0, 0.004, -0.5, AC); for (i = 0; i < 6; i++) p.bis(0.056, 0.112, 0.024, 0, 0.04, -0.24 - i * 0.1, N); rail(p, 0.05, -0.2, 0.084, 0.024); lunette(p, l, 0.145, -0.06, 0.2, '#67e8f9'); l.boite(0.012, 0.03, 0.6, 0, 0.04, -0.5, c).boite(0.0635, 0.01, 0.18, 0, 0.04, -0.06, c); } },
    soleil: { mire: 0.15, bouche: [0, 0.045, -0.5], appui: [0, -0.02, -0.24], ejec: null, f: function (p, l, c) {
      poignee(p); p.bis(0.092, 0.11, 0.26, 0, 0.04, -0.05, '#8a6722').bis(0.055, 0.075, 0.15, 0, 0.015, 0.14, N).cyl(0.085, 0.055, 0.2, 16, 0, 0.045, -0.28, '#b88a2e', -PI / 2).cyl(0.094, 0.094, 0.03, 16, 0, 0.045, -0.39, N, PI / 2).bis(0.05, 0.05, 0.14, 0, -0.03, -0.24, N); rail(p, 0.05, -0.16, 0.1, 0.026); viseurPoint(p, l, 0.112, -0.07, '#ffd34d'); l.boule(0.066, 0, 0.045, -0.36, c, 1, 1, 0.7, 14).boite(0.094, 0.01, 0.18, 0, 0.055, -0.05, c); } }
  };
  function arme(id, echelle) {
    var g = new T.Group(), p = new Piece(), l = new Piece(), A = ARMES[id];
    A.f(p, l, C.armes[id].couleur); g.add(maille(p, 'arme')); g.add(maille(l, 'lueur')); g.scale.setScalar(echelle || 1.2); g.userData.info = A; return g;
  }
  /* Arme vue à la première personne : arme + mains gantées + manches. */
  function mainGantee(p, t, x, y, z, s, gauche) { // poing refermé, paume vers l'arme
    var g = '#4a4636', d = '#2b2a24', i;
    if (gauche) { p.bis(0.085, 0.036, 0.1, x, y - 0.034, z, g, 0, 0, 0, 0.012); for (i = 0; i < 4; i++) p.membre([x + 0.036, y - 0.034, z - 0.036 + i * 0.025], [x + 0.044, y + 0.004, z - 0.038 + i * 0.025], 0.011, 0.011, g, true).membre([x + 0.044, y + 0.004, z - 0.038 + i * 0.025], [x + 0.028, y + 0.028, z - 0.04 + i * 0.025], 0.0105, 0.009, d, true).boule(0.0125, x + 0.044, y + 0.004, z - 0.038 + i * 0.025, g, 1, 1, 1, 8); p.membre([x - 0.038, y - 0.03, z + 0.03], [x - 0.04, y + 0.018, z - 0.012], 0.014, 0.012, g, true).membre([x - 0.04, y + 0.018, z - 0.012], [x - 0.031, y + 0.034, z - 0.04], 0.012, 0.01, d, true); }
    else { p.bis(0.034, 0.088, 0.075, x + 0.03, y - 0.05, z + 0.032, g, 0.3, 0, 0, 0.012).bis(0.06, 0.08, 0.03, x + 0.004, y - 0.045, z + 0.056, g, 0.3, 0, 0, 0.01); for (i = 0; i < 3; i++) p.membre([x + 0.034, y - 0.03 - i * 0.024, z - 0.004 + i * 0.006], [x + 0.016, y - 0.032 - i * 0.024, z - 0.034 + i * 0.006], 0.012, 0.011, g, true).membre([x + 0.016, y - 0.032 - i * 0.024, z - 0.034 + i * 0.006], [x - 0.018, y - 0.034 - i * 0.024, z - 0.024 + i * 0.006], 0.011, 0.01, d, true); p.membre([x + 0.032, y - 0.008, z + 0.01], [x + 0.03, y - 0.012, z - 0.05], 0.011, 0.01, g, true).membre([x - 0.012, y - 0.008, z + 0.05], [x - 0.03, y + 0.004, z - 0.01], 0.013, 0.011, g, true); }
    t.membre(s[0], s[1], 0.04, 0.058, s[2], true); p.membre(s[0], [s[0][0] + (s[1][0] - s[0][0]) * 0.16, s[0][1] + (s[1][1] - s[0][1]) * 0.16, s[0][2] + (s[1][2] - s[0][2]) * 0.16], 0.043, 0.043, d, true);
  }
  function armeEnMain(id, soldatId) {
    var g = new T.Group(), a = arme(id, 1), A = ARMES[id], s = C.soldats[soldatId], p = new Piece(), t = new Piece(), q = new Piece(), u = new Piece(), d, c;
    mainGantee(p, t, 0, 0, 0, [[0.035, -0.06, 0.09], [0.13, -0.24, 0.5], s.tenue], false); d = maille(p, 'decor'); c = maille(t, 'tenue'); g.add(a, d, c);
    var m = groupe(g), e = A.appui || [-0.022, -0.05, 0.0]; mainGantee(q, u, e[0], e[1], e[2], [[e[0] - 0.035, e[1] - 0.05, e[2] + 0.06], [e[0] - 0.24, e[1] - 0.25, e[2] + 0.42], s.tenue], true); m.add(maille(q, 'decor'), maille(u, 'tenue'));
    g.traverse(function (o) { o.castShadow = o.receiveShadow = false; }); g.userData = { info: A, gauche: m }; return g;
  }

  /* ================= Soldat d'infanterie (regarde vers -Z, hauteur 1,85) ================= */
  function soldat(id) {
    var s = C.soldats[id], U = s.tenue, V = s.gilet, g = new T.Group(), O = '#26221d', sangle = '#5b5138';
    var corps = groupe(g, 0, 0.95, 0), p = new Piece(), q = new Piece(), l = new Piece(), ca = new Piece();
    // Bassin et torse (tenue), gilet, poches, sac
    p.boule(0.19, 0, 0, 0, U, 0.98, 0.72, 0.76, 12).cyl(0.17, 0.165, 0.3, 12, 0, 0.2, 0, U).boule(0.2, 0, 0.5, 0, U, 1.12, 0.72, 0.8, 12);
    q.cyl(0.178, 0.178, 0.05, 12, 0, 0.09, 0, O);
    p.bis(0.37, 0.4, 0.09, 0, 0.36, -0.14, V, 0, 0, 0, 0.03).bis(0.38, 0.42, 0.09, 0, 0.37, 0.14, V, 0, 0, 0, 0.03).bis(0.07, 0.24, 0.24, 0.185, 0.28, 0, V, 0, 0, 0, 0.02).bis(0.07, 0.24, 0.24, -0.185, 0.28, 0, V, 0, 0, 0, 0.02).bis(0.075, 0.05, 0.3, 0.12, 0.6, 0, V).bis(0.075, 0.05, 0.3, -0.12, 0.6, 0, V);
    for (var i = -1; i <= 1; i++) p.bis(0.092, 0.14, 0.055, i * 0.105, 0.24, -0.2, sangle, 0, 0, 0, 0.014).bis(0.094, 0.045, 0.06, i * 0.105, 0.295, -0.202, V, 0, 0, 0, 0.01);
    p.bis(0.3, 0.36, 0.13, 0, 0.4, 0.25, sangle, 0, 0, 0, 0.04).bis(0.24, 0.15, 0.07, 0, 0.32, 0.34, V, 0, 0, 0, 0.02).cyl(0.055, 0.055, 0.32, 10, 0, 0.62, 0.23, V, 0, 0, PI / 2).bis(0.09, 0.13, 0.08, 0.2, 0.06, 0.03, sangle).bis(0.09, 0.13, 0.08, -0.2, 0.06, 0.03, sangle);
    q.cyl(0.005, 0.007, 0.5, 5, 0.13, 0.86, 0.26, O, 0.1).bis(0.05, 0.11, 0.035, -0.13, 0.46, -0.2, O);
    if (id === 'medsen') { l.boite(0.1, 0.03, 0.006, 0, 0.34, 0.378, '#d8362c').boite(0.03, 0.1, 0.006, 0, 0.34, 0.378, '#d8362c').boite(0.055, 0.017, 0.006, 0.11, 0.45, -0.188, '#d8362c').boite(0.017, 0.055, 0.006, 0.11, 0.45, -0.188, '#d8362c'); }
    // Bras en posture de tir
    p.boule(0.095, 0.235, 0.52, 0, U, 1, 1.05, 1, 10).boule(0.095, -0.235, 0.52, 0, U, 1, 1.05, 1, 10).membre([0.25, 0.5, 0], [0.33, 0.27, -0.04], 0.062, 0.074, U, true).boule(0.066, 0.33, 0.27, -0.04, U).membre([0.33, 0.27, -0.04], [0.14, 0.29, -0.28], 0.048, 0.062, U, true).membre([-0.25, 0.5, -0.02], [-0.27, 0.27, -0.24], 0.062, 0.074, U, true).boule(0.066, -0.27, 0.27, -0.24, U).membre([-0.27, 0.27, -0.24], [0.02, 0.3, -0.56], 0.048, 0.062, U, true);
    q.bis(0.075, 0.09, 0.09, 0.125, 0.29, -0.31, '#3f3a2c').bis(0.085, 0.07, 0.1, 0.055, 0.3, -0.6, '#3f3a2c');
    // Tête : visage, lunettes, casque couvert de toile, mentonnière
    q.cyl(0.06, 0.07, 0.12, 10, 0, 0.66, 0, s.peau).boule(0.105, 0, 0.785, -0.005, s.peau, 0.92, 1.18, 1.02, 14).bis(0.028, 0.036, 0.035, 0, 0.775, -0.112, s.peau).bis(0.075, 0.016, 0.02, 0, 0.728, -0.093, '#5a3226').membre([0.098, 0.8, 0], [0.05, 0.69, -0.07], 0.01, 0.01, O, true).membre([-0.098, 0.8, 0], [-0.05, 0.69, -0.07], 0.01, 0.01, O, true);
    ca.bis(0.165, 0.052, 0.05, 0, 0.806, -0.09, '#14181c', 0, 0, 0, 0.016).boule(0.142, 0, 0.845, 0.012, V, 1, 0.92, 1.14, 22); p.bis(0.285, 0.024, 0.31, 0, 0.822, 0.01, V, 0, 0, 0, 0.01).bis(0.2, 0.03, 0.07, 0, 0.85, -0.145, V, 0.35, 0, 0, 0.012).bis(0.035, 0.09, 0.09, 0.135, 0.79, 0.02, O).bis(0.035, 0.09, 0.09, -0.135, 0.79, 0.02, O).bis(0.05, 0.045, 0.03, 0, 0.905, -0.142, O).bis(0.3, 0.02, 0.012, 0, 0.862, 0.0, sangle);
    corps.add(maille(p, 'tenue')); corps.add(maille(q, 'decor')); corps.add(maille(ca, 'casque')); if (l.pos.length) corps.add(maille(l, 'lueur'));
    var main = groupe(corps, 0.11, 0.34, -0.3);
    var jambes = [-1, 1].map(function (c) {
      var h = groupe(g, c * 0.1, 0.92, 0), a = new Piece(), b = new Piece(), n = new Piece();
      a.membre([0, 0.02, 0], [0, -0.42, 0], 0.072, 0.1, U, true).boule(0.1, 0, 0, 0, U).bis(0.05, 0.15, 0.11, c * 0.095, -0.2, 0.01, sangle, 0, 0, 0, 0.012); h.add(maille(a, 'tenue')); var k = groupe(h, 0, -0.43, 0);
      b.boule(0.075, 0, 0, 0, U).membre([0, 0, 0], [0, -0.33, 0], 0.058, 0.074, U, true); n.bis(0.12, 0.13, 0.05, 0, -0.01, -0.07, O, 0, 0, 0, 0.018).cyl(0.062, 0.066, 0.16, 10, 0, -0.35, 0.005, '#4a3a28').bis(0.105, 0.085, 0.27, 0, -0.435, -0.05, '#4a3a28', 0, 0, 0, 0.028).bis(0.112, 0.025, 0.28, 0, -0.475, -0.05, O); k.add(maille(b, 'tenue')); k.add(maille(n, 'decor')); return { hanche: h, genou: k };
    });
    g.userData = { corps: corps, main: main, jambes: jambes, armes: {}, arme: null }; return g;
  }

  function armer(s, id) {
    var u = s.userData; if (u.arme === id) return;
    if (u.armes[u.arme]) u.armes[u.arme].visible = false;
    if (!u.armes[id]) { u.armes[id] = arme(id, 1.05); u.main.add(u.armes[id]); }
    u.armes[id].visible = true; u.arme = id;
  }
  /* mode : cours | saut | glisse | repos */
  function animerSoldat(s, t, mode, penche) {
    var u = s.userData, a = Math.sin(t), b = u.corps, j = u.jambes;
    b.rotation.set(0, 0, 0); s.rotation.z = -(penche || 0) * 0.18; b.position.set(0, 0.95, 0);
    if (mode === 'glisse') {
      b.position.set(0, 0.36, 0.2); b.rotation.x = 0.55;
      j[0].hanche.position.y = j[1].hanche.position.y = 0.32; j[0].hanche.rotation.x = 1.45; j[0].genou.rotation.x = -0.1; j[1].hanche.rotation.x = 1.75; j[1].genou.rotation.x = -1.3; return;
    }
    j[0].hanche.position.y = j[1].hanche.position.y = 0.92;
    if (mode === 'saut') { b.rotation.x = -0.12; j[0].hanche.rotation.x = 1.15; j[0].genou.rotation.x = -1.4; j[1].hanche.rotation.x = -0.25; j[1].genou.rotation.x = -1.1; return; }
    if (mode === 'repos') { b.position.y += Math.sin(t * 0.25) * 0.008; b.rotation.x = Math.sin(t * 0.25) * 0.015; j[0].hanche.rotation.set(0.28, 0, -0.1); j[1].hanche.rotation.set(-0.22, 0, 0.1); j[0].genou.rotation.x = -0.2; j[1].genou.rotation.x = -0.08; return; }
    j[0].hanche.rotation.set(a * 0.95 + 0.15, 0, 0); j[1].hanche.rotation.set(-a * 0.95 + 0.15, 0, 0);
    j[0].genou.rotation.x = -0.25 - Math.max(0, Math.cos(t)) * 1.35; j[1].genou.rotation.x = -0.25 - Math.max(0, -Math.cos(t)) * 1.35;
    b.position.y = 0.95 + Math.abs(Math.cos(t)) * 0.06 - 0.03; b.rotation.set(-0.17, a * 0.07, a * 0.03);
  }

  /* ================= Robots (regardent vers +Z) ================= */
  function araignee() {
    var g = new T.Group(), c = groupe(g, 0, 0.62, 0), p = new Piece(), l = new Piece(), D = '#4a4f58', S = '#23262c', o = '#ff8a1f';
    p.bis(0.62, 0.3, 0.9, 0, 0, -0.05, D, 0, 0, 0, 0.1).bis(0.44, 0.2, 0.5, 0, 0.2, -0.16, S).bis(0.5, 0.26, 0.26, 0, -0.03, 0.46, S).bis(0.24, 0.12, 0.3, 0.2, 0.2, 0.18, '#6b6258', 0.2).bis(0.24, 0.12, 0.3, -0.2, 0.2, 0.18, '#6b6258', 0.2).cyl(0.04, 0.05, 0.34, 6, 0, 0.3, 0.14, S, PI / 2).membre([0.14, -0.1, 0.55], [0.07, -0.26, 0.78], 0.05, 0.05, S).membre([-0.14, -0.1, 0.55], [-0.07, -0.26, 0.78], 0.05, 0.05, S);
    l.boule(0.1, 0, 0, 0.58, o, 1, 1, 0.6).boule(0.045, 0.16, 0.05, 0.57, o).boule(0.045, -0.16, 0.05, 0.57, o).boite(0.2, 0.03, 0.12, 0, 0.31, -0.24, o);
    c.add(maille(p, 'metal')); c.add(maille(l, 'lueur'));
    var pattes = [new Piece(), new Piece()], i, k;
    for (i = 0; i < 4; i++) for (k = -1; k <= 1; k += 2) {
      var z = 0.42 - i * 0.3, q = pattes[(i + (k > 0 ? 1 : 0)) % 2], ez = z * 1.9, bx = k * 0.3;
      q.membre([bx, 0.02, z], [k * 0.74, 0.44, ez * 0.75], 0.1, 0.11, D).membre([k * 0.74, 0.45, ez * 0.75], [k * 1.08, -0.62, ez], 0.045, 0.085, S, true).boule(0.085, k * 0.74, 0.45, ez * 0.75, '#c9ced6', 1, 1, 1, 9);
    }
    var gp = pattes.map(function (q) { var m = maille(q, 'metal'); c.add(m); return m; });
    individualiser(g); g.userData.anim = function (t) { gp[0].rotation.set(Math.sin(t * 15) * 0.12, Math.sin(t * 15) * 0.2, 0); gp[1].rotation.set(-Math.sin(t * 15) * 0.12, -Math.sin(t * 15) * 0.2, 0); c.position.y = 0.62 + Math.abs(Math.sin(t * 15)) * 0.05; };
    return g;
  }
  function jambeMeca(parent, x, y, h, larg, coul, somb) {   // renvoie {h,k}
    var a = groupe(parent, x, y, 0), q = new Piece(), b = new Piece(), c = Math.sign(x), m = h * 0.5;
    q.membre([0, 0, 0], [0, -m, 0], larg * 0.6, larg * 0.7, somb).bis(larg, m * 0.72, larg * 1.1, c * larg * 0.1, -m * 0.46, larg * 0.12, coul).cyl(larg * 0.42, larg * 0.42, larg * 1.1, 8, 0, 0, 0, somb, 0, 0, PI / 2);
    q.cyl(larg * 0.13, larg * 0.13, m * 0.8, 8, -c * larg * 0.42, -m * 0.5, -larg * 0.5, '#c9ced6');
    a.add(maille(q, 'metal')); var k = groupe(a, 0, -m, 0);
    b.membre([0, 0, 0], [0, -m, 0], larg * 0.5, larg * 0.6, somb).cyl(larg * 0.4, larg * 0.4, larg * 1.05, 8, 0, 0, 0, somb, 0, 0, PI / 2).bis(larg * 1.05, m * 0.7, larg * 1.05, 0, -m * 0.55, larg * 0.14, coul).bis(larg * 1.25, m * 0.16, larg * 2.1, 0, -m * 0.94, larg * 0.28, somb).bis(larg * 0.7, larg * 0.6, larg * 0.4, 0, 0, larg * 0.45, coul);
    k.add(maille(b, 'metal')); return { h: a, k: k };
  }
  function marche(j, t, amp) { j.forEach(function (q, i) { var s = Math.sin(t + i * PI); q.h.rotation.x = s * amp - amp * 0.35; q.k.rotation.x = amp * 0.7 + Math.max(0, -Math.cos(t + i * PI)) * amp * 1.1; }); }

  function humanoide() {
    var g = new T.Group(), c = groupe(g, 0, 1.0, 0), p = new Piece(), l = new Piece(), D = '#6d737d', S = '#282b31', R = '#ff2a3c';
    p.bis(0.3, 0.16, 0.22, 0, 0, 0, S).cyl(0.07, 0.09, 0.24, 8, 0, 0.16, 0, S).bis(0.52, 0.38, 0.3, 0, 0.42, 0, D, 0, 0, 0, 0.09).bis(0.34, 0.12, 0.24, 0, 0.25, 0.02, S).bis(0.2, 0.2, 0.24, 0.35, 0.52, 0, '#575c66', 0, 0, -0.15).bis(0.2, 0.2, 0.24, -0.35, 0.52, 0, '#575c66', 0, 0, 0.15);
    p.membre([0.36, 0.46, 0], [0.42, 0.14, 0.04], 0.1, 0.1, S).membre([0.42, 0.15, 0.03], [0.26, 0.2, 0.42], 0.11, 0.11, D).membre([-0.36, 0.46, 0], [-0.4, 0.14, 0.08], 0.1, 0.1, S).membre([-0.4, 0.15, 0.08], [0.12, 0.22, 0.56], 0.11, 0.11, D);
    p.bis(0.1, 0.14, 0.62, 0.22, 0.24, 0.5, S).cyl(0.025, 0.025, 0.3, 6, 0.22, 0.26, 0.92, '#8a909a', PI / 2);
    p.cyl(0.05, 0.06, 0.1, 6, 0, 0.66, 0, S).bis(0.24, 0.28, 0.27, 0, 0.83, 0.01, D, 0, 0, 0, 0.07).bis(0.18, 0.1, 0.1, 0, 0.72, 0.11, S).cyl(0.01, 0.01, 0.2, 4, 0.12, 1.03, -0.04, S);
    l.bis(0.21, 0.06, 0.05, 0, 0.86, 0.135, R).cyl(0.06, 0.06, 0.03, 8, 0, 0.45, 0.16, R, PI / 2).boite(0.105, 0.025, 0.3, 0.22, 0.27, 0.5, R);
    c.add(maille(p, 'metal')); c.add(maille(l, 'lueur'));
    var j = [jambeMeca(g, -0.14, 0.98, 0.94, 0.16, D, S), jambeMeca(g, 0.14, 0.98, 0.94, 0.16, D, S)];
    individualiser(g); g.userData.bouche = [0.22, 1.26, 1.05];
    g.userData.anim = function (t, v, m) { marche(j, t * 5.5, 0.1 + 0.5 * (m || 0)); c.rotation.y = Math.sin(t * 1.5) * 0.08; c.position.y = 1.0 + Math.sin(t * 3) * 0.012; };
    return g;
  }
  function drone() {
    var g = new T.Group(), p = new Piece(), l = new Piece(), h = new Piece(), D = '#565c68', S = '#22252b', R = '#ff3b52', i;
    p.boule(0.36, 0, 0, 0, D, 1.1, 0.7, 1.2, 10).bis(0.34, 0.12, 0.6, 0, 0.2, -0.05, S).bis(0.1, 0.12, 0.5, 0.2, -0.24, 0.16, S).bis(0.1, 0.12, 0.5, -0.2, -0.24, 0.16, S);
    for (i = 0; i < 4; i++) { var a = PI / 4 + i * PI / 2, x = Math.cos(a) * 0.85, z = Math.sin(a) * 0.7; p.membre([Math.cos(a) * 0.25, 0.05, Math.sin(a) * 0.25], [x, 0.14, z], 0.07, 0.06, S).cyl(0.36, 0.36, 0.08, 12, x, 0.18, z, D).cyl(0.3, 0.3, 0.09, 12, x, 0.18, z, S); h.cyl(0.29, 0.29, 0.005, 12, x, 0.235, z, '#6fb8ff'); }
    l.boule(0.15, 0, -0.02, 0.36, R, 1, 1, 0.6).boite(0.06, 0.03, 0.02, 0.2, -0.24, 0.42, R).boite(0.06, 0.03, 0.02, -0.2, -0.24, 0.42, R);
    g.add(maille(p, 'metal')); g.add(maille(l, 'lueur')); g.add(maille(h, 'halo'));
    individualiser(g); g.userData.anim = function (t) { g.rotation.z = Math.sin(t * 2.2) * 0.12; g.rotation.x = 0.12; };
    return g;
  }
  /* Grand robot : sert au « lourd » et aux 4 boss. variante -1 = lourd */
  function mecha(coul, lueur, variante) {
    var g = new T.Group(), boss = variante >= 0, S = '#262831', S2 = '#3a3d49', K = '#15161b', A = coul;
    var clair = '#' + new T.Color(coul).lerp(new T.Color('#ffffff'), 0.22).getHexString(), fonce = '#' + new T.Color(coul).lerp(new T.Color('#000000'), 0.4).getHexString();
    var c = groupe(g, 0, 2.55, 0), p = new Piece(), l = new Piece(), i, k;
    // Bassin et torse
    p.bis(1.1, 0.5, 0.8, 0, 0, 0, S, 0, 0, 0, 0.12).bis(0.5, 0.6, 0.5, 0, -0.1, 0.25, fonce).cyl(0.36, 0.44, 0.4, 10, 0, 0.36, 0, K);
    p.bis(2.0, 1.15, 1.25, 0, 1.08, 0, A, 0, 0, 0, 0.26).bis(1.35, 0.5, 0.5, 0, 1.42, 0.52, clair, -0.3, 0, 0, 0.12).bis(1.1, 0.34, 0.5, 0, 0.62, 0.46, S2, 0.25, 0, 0, 0.08).bis(1.4, 0.8, 0.4, 0, 1.1, -0.72, S, 0, 0, 0, 0.1).cyl(0.16, 0.2, 0.4, 8, 0.4, 1.2, -1, K, PI / 2 - 0.5).cyl(0.16, 0.2, 0.4, 8, -0.4, 1.2, -1, K, PI / 2 - 0.5);
    l.cyl(0.21, 0.21, 0.06, 6, 0, 1.02, 0.66, lueur, PI / 2); p.cyl(0.32, 0.36, 0.12, 6, 0, 1.02, 0.6, K, PI / 2);
    l.boite(0.42, 0.06, 0.03, 0.62, 1.12, 0.635, lueur, 0, 0, 0.35).boite(0.42, 0.06, 0.03, -0.62, 1.12, 0.635, lueur, 0, 0, -0.35).boite(0.3, 0.05, 0.03, 0.55, 0.86, 0.635, lueur, 0, 0, 0.35).boite(0.3, 0.05, 0.03, -0.55, 0.86, 0.635, lueur, 0, 0, -0.35);
    // Tête
    p.bis(0.62, 0.52, 0.66, 0, 1.9, 0.18, clair, 0, 0, 0, 0.15).bis(0.46, 0.2, 0.3, 0, 1.72, 0.42, S).bis(0.12, 0.34, 0.5, 0.33, 1.93, 0.1, fonce).bis(0.12, 0.34, 0.5, -0.33, 1.93, 0.1, fonce).bis(0.12, 0.12, 0.6, 0, 2.18, 0.1, fonce);
    l.bis(0.17, 0.07, 0.05, 0.14, 1.92, 0.515, lueur, 0, 0, 0.2).bis(0.17, 0.07, 0.05, -0.14, 1.92, 0.515, lueur, 0, 0, -0.2);
    for (k = -1; k <= 1; k += 2) {
      // Épaules, bras et canons doubles
      p.bis(0.95, 0.85, 1.05, k * 1.45, 1.38, 0, A, 0, 0, -k * 0.12, 0.24).bis(0.7, 0.16, 0.8, k * 1.5, 1.85, 0, clair, 0, 0, -k * 0.12).cyl(0.26, 0.26, 0.35, 10, k * 1.0, 1.25, 0, K, 0, 0, PI / 2).cyl(0.2, 0.2, 0.1, 10, k * 1.96, 1.36, 0, S2, 0, 0, PI / 2);
      l.boule(0.14, k * 1.72, 1.52, 0.48, lueur, 1.2, 0.8, 0.5);
      p.membre([k * 1.52, 1.05, 0], [k * 1.72, 0.4, 0.1], 0.4, 0.42, S).bis(0.62, 0.66, 1.15, k * 1.75, 0.22, 0.42, A, 0.12, 0, 0, 0.16).bis(0.4, 0.2, 0.9, k * 1.75, 0.6, 0.35, clair, 0.12);
      for (i = -1; i <= 1; i += 2) { p.cyl(0.13, 0.13, 1.1, 8, k * 1.75 + i * 0.17, 0.12, 1.35, S2, PI / 2 + 0.1).cyl(0.17, 0.17, 0.2, 8, k * 1.75 + i * 0.17, 0.09, 1.65, K, PI / 2 + 0.1).cyl(0.17, 0.17, 0.12, 8, k * 1.75 + i * 0.17, 0.14, 1.15, K, PI / 2 + 0.1); l.cyl(0.1, 0.1, 0.07, 8, k * 1.75 + i * 0.17, 0.065, 1.91, lueur, PI / 2 + 0.1).cyl(0.136, 0.136, 0.05, 8, k * 1.75 + i * 0.17, 0.12, 1.4, lueur, PI / 2 + 0.1); }
      if (boss) { // Lance-missiles d'épaule
        p.bis(0.85, 0.66, 0.85, k * 1.12, 2.42, -0.05, S2, -0.1, 0, 0, 0.08).bis(0.9, 0.12, 0.9, k * 1.12, 2.78, -0.05, A, -0.1);
        p.membre([k * 1.1, 1.8, -0.1], [k * 1.12, 2.2, -0.1], 0.22, 0.22, K);
        for (i = 0; i < 6; i++) { p.cyl(0.115, 0.115, 0.08, 8, k * 1.12 + (i % 3 - 1) * 0.25, 2.26 + (i > 2 ? 0.27 : 0), 0.38, K, PI / 2 - 0.1); l.cyl(0.07, 0.07, 0.1, 8, k * 1.12 + (i % 3 - 1) * 0.25, 2.26 + (i > 2 ? 0.27 : 0), 0.385, '#ff3b30', PI / 2 - 0.1); }
      }
    }
    if (variante === 1) for (k = -1; k <= 1; k += 2) p.membre([k * 0.28, 2.1, 0.1], [k * 0.75, 2.75, 0.25], 0.14, 0.05, '#c9c2b0', true).bis(0.5, 1.5, 0.12, k * 2.25, 0.5, 0.5, fonce, 0, -k * 0.3, 0);
    if (variante === 2) { var q = [[0, 0.9, -0.9], [0, 1.6, -2.0], [0, 3.0, -2.5], [0, 4.2, -1.9], [0, 4.6, -0.7]]; for (i = 0; i < 4; i++) p.membre(q[i], q[i + 1], 0.55 - i * 0.07, 0.5 - i * 0.07, i % 2 ? A : S2).boule(0.32 - i * 0.03, q[i][0], q[i][1], q[i][2], K, 1, 1, 1, 8); p.membre(q[4], [0, 4.1, 0.3], 0.3, 0.02, clair, true); l.boule(0.24, 0, 4.6, -0.6, lueur); }
    if (variante === 3) { l.boule(0.42, 0, 2.3, 0.05, lueur, 1.1, 0.85, 1.2, 12); p.bis(0.1, 0.5, 1.1, 0, 2.4, 0.05, S2).bis(1.0, 0.5, 0.08, 0, 2.35, 0.05, S2); for (k = -1; k <= 1; k += 2) { p.membre([k * 0.7, 1.7, -0.7], [k * 2.4, 3.3, -0.7], 0.2, 0.2, S2).membre([k * 2.4, 3.3, -0.7], [k * 2.7, 2.6, 0.9], 0.2, 0.05, clair, true); l.boule(0.16, k * 2.4, 3.3, -0.7, lueur); } }
    c.add(maille(p, 'metal')); c.add(maille(l, 'lueur'));
    var j = [jambeMeca(g, -0.62, 2.5, 2.42, 0.56, A, S), jambeMeca(g, 0.62, 2.5, 2.42, 0.56, A, S)];
    individualiser(g); g.userData.bouche = [1.75, 2.62, 2.0];
    g.userData.anim = function (t, v, m) { marche(j, t * (v || 4), 0.06 + 0.4 * (m === undefined ? 1 : m)); c.position.y = 2.55 + Math.abs(Math.sin(t * (v || 4))) * 0.12; c.rotation.y = Math.sin(t * 1.3) * 0.08; c.rotation.z = Math.sin(t * (v || 4)) * 0.03; };
    return g;
  }
  function robot(type) {
    if (type === 'araignee') return araignee();
    if (type === 'humanoide') return humanoide();
    if (type === 'drone') return drone();
    var g = mecha('#5c6470', '#ff7a2a', -1), h = new T.Group(); g.scale.setScalar(0.56); h.add(g); h.userData = g.userData; h.userData.bouche = [0.98, 1.47, 1.1]; return h;
  }
  function boss(i) { var g = mecha(C.mondes[i].boss.couleur, C.mondes[i].boss.lueur, i), h = new T.Group(); g.scale.setScalar(1.18); h.add(g); h.userData = g.userData; return h; }

  /* ================= Objets ================= */
  function pieceGeo() {
    var p = new Piece(), o = '#ffc62e', f = '#c98a12';
    p.cyl(0.3, 0.3, 0.07, 16, 0, 0, 0, o, PI / 2).cyl(0.24, 0.24, 0.085, 16, 0, 0, 0, f, PI / 2);
    [-1, 1].forEach(function (s) { var z = s * 0.05; p.boite(0.035, 0.36, 0.02, 0, 0, z, '#fff0a8').boite(0.17, 0.04, 0.02, 0, 0.1, z, '#fff0a8').boite(0.17, 0.04, 0.02, 0, 0, z, '#fff0a8').boite(0.17, 0.04, 0.02, 0, -0.1, z, '#fff0a8').boite(0.04, 0.1, 0.02, -0.07, 0.05, z, '#fff0a8').boite(0.04, 0.1, 0.02, 0.07, -0.05, z, '#fff0a8'); });
    return p.geometrie();
  }
  function icone(type, x, s) { // dessin 2D partagé (bonus 3D et interface), centré, taille s
    x.save(); x.scale(s / 100, s / 100); x.lineWidth = 9; x.lineJoin = x.lineCap = 'round'; x.beginPath();
    var F = function () { x.fill(); }, L = function (a) { x.beginPath(); for (var i = 0; i < a.length; i += 2) x[i ? 'lineTo' : 'moveTo'](a[i], a[i + 1]); };
    if (type === 'soin') { x.fillRect(-10, -32, 20, 64); x.fillRect(-32, -10, 64, 20); }
    else if (type === 'bouclier') { L([0, -36, 30, -24, 28, 8, 0, 38, -28, 8, -30, -24]); x.closePath(); F(); }
    else if (type === 'grenade') { x.ellipse(0, 9, 22, 27, 0, 0, 7); F(); x.fillRect(-9, -32, 18, 14); L([9, -30, 26, -22, 26, 0]); x.stroke(); }
    else if (type === 'turbo') { L([8, -40, -24, 6, -2, 6, -10, 40, 24, -8, 2, -8]); x.closePath(); F(); }
    else if (type === 'aimant') { x.lineWidth = 17; x.arc(0, 2, 22, 0, PI); x.stroke(); L([-22, 2, -22, -24]); x.stroke(); L([22, 2, 22, -24]); x.stroke(); }
    else if (type === 'double') { x.font = '900 52px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('$2', 0, 4); }
    else if (type === 'escouade') { [-22, 22, 0].forEach(function (X, i) { var y = i === 2 ? 4 : -4; x.beginPath(); x.arc(X, y - 14, 10, 0, 7); F(); x.beginPath(); x.arc(X, y + 20, 15, PI, 0); F(); }); }
    x.restore();
  }
  var texIcones = {};
  function bonus(type) {
    var g = new T.Group(), coul = C.bonus[type].couleur, p = new Piece(), l = new Piece(), h = new Piece();
    if (!texIcones[type]) {
      var c = toile(128, 128), x = c.getContext('2d'); x.translate(64, 64);
      x.fillStyle = 'rgba(8,16,28,.92)'; x.beginPath(); for (var i = 0; i < 6; i++) x.lineTo(Math.sin(i * PI / 3) * 58, Math.cos(i * PI / 3) * 58); x.closePath(); x.fill(); x.strokeStyle = coul; x.lineWidth = 7; x.stroke();
      x.fillStyle = x.strokeStyle = coul; icone(type, x, 92); texIcones[type] = new T.SpriteMaterial({ map: texture(c), toneMapped: false });
    }
    var s = new T.Sprite(texIcones[type]); s.scale.setScalar(1.25); s.position.y = 0.1; g.add(s);
    p.cyl(0.5, 0.6, 0.12, 6, 0, -1.02, 0, '#2a2e37'); l.cyl(0.4, 0.4, 0.13, 6, 0, -1.01, 0, coul); h.cyl(0.55, 0.4, 2.6, 12, 0, 0.3, 0, '#' + new T.Color(coul).multiplyScalar(0.05).getHexString());
    g.add(maille(p, 'metal')); g.add(maille(l, 'lueur')); g.add(maille(h, 'halo')); g.userData.tourne = null; return g;
  }
  function armeAuSol(id) {
    var g = new T.Group(), a = arme(id, 1.7), t = groupe(g, 0, 0.05, 0), coul = C.armes[id].couleur, p = new Piece(), l = new Piece(), h = new Piece();
    a.rotation.y = PI / 2; a.position.x = 0.35; t.add(a); p.cyl(0.62, 0.74, 0.12, 8, 0, -1.02, 0, '#2a2e37'); l.cyl(0.52, 0.52, 0.13, 8, 0, -1.01, 0, coul); h.cyl(0.8, 0.52, 3.4, 14, 0, 0.7, 0, '#' + new T.Color(coul).multiplyScalar(0.05).getHexString());
    g.add(maille(p, 'metal')); g.add(maille(l, 'lueur')); g.add(maille(h, 'halo')); g.userData.tourne = t; return g;
  }
  /* ================= Décor : chaque objet de la carte devient de la géométrie fusionnée ================= */
  function cadre(w, d) { // place un détail sur une façade : côté 0 +z, 1 +x, 2 -z, 3 -x
    return function (s, u, o) { return s === 0 ? [u, d / 2 + o, 0] : s === 1 ? [w / 2 + o, -u, PI / 2] : s === 2 ? [-u, -d / 2 - o, PI] : [-w / 2 - o, u, -PI / 2]; };
  }
  function sur(p, c, s, u, y, o, w, h, e, coul) { var q = c(s, u, o); p.boite(w, h, e, q[0], y, q[1], coul, 0, q[2]); }
  function fenetre(p, c, s, u, y, w, h, style, coul) {
    sur(p, c, s, u, y, 0.0, w, h, 0.06, '#17130f'); sur(p, c, s, u, y + h / 2 + 0.05, 0.03, w + 0.3, 0.12, 0.16, coul); sur(p, c, s, u, y - h / 2 - 0.05, 0.05, w + 0.3, 0.1, 0.22, coul); sur(p, c, s, u - w / 2 - 0.05, y, 0.02, 0.1, h, 0.14, coul); sur(p, c, s, u + w / 2 + 0.05, y, 0.02, 0.1, h, 0.14, coul);
    if (style === 1) { for (var i = 1; i < 5; i++) sur(p, c, s, u - w / 2 + i * w / 5, y, 0.05, 0.03, h, 0.03, '#3d3428'); sur(p, c, s, u, y, 0.055, w, 0.03, 0.03, '#3d3428'); }
    if (style === 2) { sur(p, c, s, u - w * 0.78, y, 0.05, w * 0.5, h, 0.06, '#5d6f63'); sur(p, c, s, u + w * 0.78, y, 0.05, w * 0.5, h, 0.06, '#5d6f63'); }
    if (style === 3) { sur(p, c, s, u, y, 0.03, w, 0.05, 0.04, '#6b5a44'); sur(p, c, s, u, y, 0.03, 0.05, h, 0.04, '#6b5a44'); }
  }
  function assombrir(c, k) { return '#' + new T.Color(c).multiplyScalar(k).getHexString(); }
  function eclaircir(c, k) { return '#' + new T.Color(c).lerp(new T.Color('#ffffff'), k).getHexString(); }
  function maison(p, m, l, w, d, h, v, al, faces, M) {
    var B = M.bati[v % 3], F = assombrir(B, 0.72), c = cadre(w, d), i, s, n, u;
    p.boite(w, h, d, 0, h / 2, 0, B).boite(w + 0.16, 0.55, d + 0.16, 0, 0.27, 0, F).boite(w + 0.18, 0.16, d + 0.18, 0, h - 0.1, 0, F);
    for (s = 0; s < 4; s++) { var L = s % 2 ? d : w; n = Math.floor(L / 1.5); sur(p, c, s, 0, h + 0.22, -0.13, L, 0.5, 0.26, B); if (v % 2) for (i = 0; i < n; i++) sur(p, c, s, -L / 2 + (i + 0.5) * L / n, h + 0.56, -0.13, L / n * 0.55, 0.26, 0.26, B); }
    faces.forEach(function (s, k) {
      var L = s % 2 ? d : w, n = Math.max(1, Math.floor(L / 2.7)), porte = k === 0 ? Math.floor(al() * n) : -1;
      for (i = 0; i < n; i++) { u = -L / 2 + (i + 0.5) * L / n; if (i === porte) { sur(p, c, s, u, 1.1, 0.0, 1.15, 2.2, 0.1, '#5b4630'); sur(p, c, s, u, 1.1, 0.04, 0.05, 2.1, 0.06, '#2e2317'); sur(p, c, s, u, 2.3, 0.05, 1.5, 0.2, 0.2, F); sur(p, c, s, u - 0.66, 1.1, 0.03, 0.16, 2.2, 0.14, F); sur(p, c, s, u + 0.66, 1.1, 0.03, 0.16, 2.2, 0.14, F); if (v % 3 === 0) for (n = 0; n < 6; n++) { var q = c(s, u - 1.1 + n * 0.44, 0.62); p.boite(0.44, 0.04, 1.3, q[0], 2.6, q[1], n % 2 ? '#d9d2c0' : ['#9d3a30', '#3d5f80', '#3f6b4a'][v % 3], 0.0, q[2]); n = n; } n = Math.max(1, Math.floor(L / 2.7)); } else fenetre(p, c, s, u, h > 3.4 ? 2.15 : 1.85, 0.85, 1.0, 1 + Math.floor(al() * 3), F); }
      n = Math.floor(L / 0.9); if (al() < 0.75) for (i = 0; i < n; i++) sur(p, c, s, -L / 2 + (i + 0.5) * L / n, h - 0.45, 0.14, 0.13, 0.13, 0.4, '#5f4a30');
      if (k === 0 && v === 2) { u = L * 0.36; for (i = 0; i < 9; i++) sur(p, c, s, u, 0.35 + i * 0.42, 0.24, 0.56, 0.05, 0.05, '#6d5434'); sur(p, c, s, u - 0.28, 2.05, 0.24, 0.07, 4.1, 0.07, '#6d5434'); sur(p, c, s, u + 0.28, 2.05, 0.24, 0.07, 4.1, 0.07, '#6d5434'); }
    });
    if (v === 1 || v === 4) { var r = Math.min(w, d) * 0.33; p.cyl(r * 1.05, r * 1.1, 0.7, 18, -w * 0.12, h + 0.35, 0, B).boule(r, -w * 0.12, h + 0.65, 0, eclaircir(v === 4 ? '#7b8a6a' : B, 0.12), 1, 0.85, 1, 20); m.cyl(0.03, 0.05, 0.7, 6, -w * 0.12, h + 0.95 + r * 0.85, 0, '#7a6a3c'); }
    else { p.boite(w * 0.36, 1.5, d * 0.4, w * 0.24, h + 0.75, -d * 0.18, assombrir(B, 0.93)).boite(w * 0.38, 0.14, d * 0.42, w * 0.24, h + 1.5, -d * 0.18, F); if (v === 3) m.cyl(0.55, 0.55, 1.1, 12, -w * 0.25, h + 0.95, -d * 0.2, '#6e7f86').cyl(0.025, 0.025, 2.4, 5, w * 0.1, h + 1.4, d * 0.2, '#4a4a4a'); }
  }
  function ruine(p, m, l, w, d, h, v, al, faces, M) {
    var B = M.bati[v % 3], F = assombrir(B, 0.7), c = cadre(w, d), et = Math.max(2, Math.round(h / 3.1)), e = h / et, i, k, n, s;
    p.boite(w, h - e * 0.9, d, 0, (h - e * 0.9) / 2, 0, B).boite(w + 0.2, 0.7, d + 0.2, 0, 0.35, 0, F);
    for (k = 1; k < et; k++) p.boite(w + 0.24, 0.2, d + 0.24, 0, k * e, 0, F);
    faces.forEach(function (s) { var L = s % 2 ? d : w; n = Math.max(2, Math.floor(L / 1.9)); for (k = 0; k < et - 1; k++) for (i = 0; i < n; i++) { var u = -L / 2 + (i + 0.5) * L / n, y = k * e + e * 0.55, q = al(); if (q < 0.12) { sur(p, c, s, u, y, 0.0, L / n * 0.95, e * 0.78, 0.08, '#0e0d0d'); sur(p, c, s, u + 0.2, y - e * 0.3, 0.12, L / n * 0.5, 0.35, 0.3, F); } else if (k === 0 && q > 0.72) { sur(p, c, s, u, 1.15, 0.0, 1.3, 2.3, 0.08, '#1a1613'); sur(p, c, s, u, 2.4, 0.06, 1.6, 0.22, 0.3, F); } else { fenetre(p, c, s, u, y, 0.95, 1.35, q < 0.5 ? 3 : 0, F); if (q > 0.2 && q < 0.42) sur(l, c, s, u, y, 0.012, 0.93, 1.33, 0.045, ['#ffb865', '#ff9d45', '#ffd596'][i % 3]); if (q > 0.62) sur(p, c, s, u, y + 0.95, 0.0, 1.0, 0.7, 0.045, '#2a2320'); } }
      n = Math.floor(L / 1.3); for (i = 0; i < n; i++) if (al() < 0.72) { var H = e * (0.15 + al() * 0.85); sur(p, c, s, -L / 2 + (i + 0.5) * L / n, h - e * 0.9 + H / 2, -0.16, L / n * 1.02, H, 0.32, B); if (al() < 0.35) { var z = c(s, -L / 2 + (i + 0.5) * L / n, -0.1); m.cyl(0.02, 0.02, 1.3, 4, z[0], h - e * 0.9 + H + 0.4, z[1], '#6a4433', al() - 0.5, 0, al() - 0.5); } }
      for (i = 0; i < 6; i++) { z = c(s, (al() - 0.5) * L, 0.2 + al() * 0.35); p.roc(0.2 + al() * 0.28, z[0], 0.12, z[1], i % 2 ? B : F, 1.2, 0.8, 1, al() * 6); } });
    for (i = 0; i < 3; i++) p.boite(1.5 + al() * 2, 0.2, 1.5, (al() - 0.5) * w * 0.6, h - e * 0.5, (al() - 0.5) * d * 0.5, F, al() * 0.6, al() * 3, 0.3);
  }
  function hangar(p, m, l, w, d, h, v, al, faces, M) {
    var B = M.bati[v % 3], F = assombrir(B, 0.72), c = cadre(w, d), i, n, H = h * 0.76; m.boite(w, H, d, 0, H / 2, 0, B); p.boite(w + 0.2, 0.6, d + 0.2, 0, 0.3, 0, '#8b8a80');
    for (i = 0; i < 9; i++) { var a = PI * (i + 0.5) / 9, R = w / 2 + 0.15, x = Math.cos(a) * R, y = Math.sin(a) * h * 0.36; m.boite(R * 0.42, 0.14, d + 0.4, x, H + y, 0, i % 2 ? B : eclaircir(B, 0.08), 0, 0, Math.atan2(Math.cos(a) * h * 0.36, -Math.sin(a) * R)); }
    for (i = 1; i < 7; i++) { a = PI * i / 7; m.boite(w * 0.16, Math.sin(a) * h * 0.36, d - 0.2, Math.cos(a) * w * 0.43, H + Math.sin(a) * h * 0.18, 0, F); }
    faces.forEach(function (s, k) { var L = s % 2 ? d : w; n = Math.floor(L / 0.45); for (i = 0; i < n; i++) sur(m, c, s, -L / 2 + (i + 0.5) * L / n, H / 2, 0.03, 0.14, H, 0.08, i % 2 ? B : F); if (k === 0) { sur(m, c, s, 0, 1.6, 0.06, L * 0.55, 3.2, 0.1, '#4a4f45'); for (i = 0; i < 6; i++) sur(m, c, s, 0, 0.3 + i * 0.55, 0.11, L * 0.55, 0.06, 0.04, '#33372f'); for (i = 0; i < 8; i++) sur(p, c, s, -L * 0.275 + (i + 0.5) * L * 0.069, 3.35, 0.1, L * 0.069, 0.26, 0.12, i % 2 ? '#1b1b1d' : '#d9a92b'); sur(l, c, s, 0, 3.75, 0.16, 0.6, 0.12, 0.12, '#ffe2a0'); } else fenetre(p, c, s, 0, H * 0.72, 2.2, 0.7, 1, F); });
  }
  function atelier(p, m, l, w, d, h, v, al, faces, M) {
    var B = v % 2 ? '#6b4a40' : M.bati[v % 3], F = assombrir(B, 0.65), c = cadre(w, d), i, k, n; p.boite(w, h, d, 0, h / 2, 0, B).boite(w + 0.3, 0.8, d + 0.3, 0, 0.4, 0, '#3c3d44').boite(w + 0.3, 0.3, d + 0.3, 0, h, 0, F);
    faces.forEach(function (s) { var L = s % 2 ? d : w; n = Math.max(2, Math.floor(L / 2.6)); for (i = 0; i <= n; i++) sur(p, c, s, -L / 2 + i * L / n, h / 2, 0.1, 0.4, h, 0.3, F); for (k = 0; k < Math.floor(h / 3.4); k++) for (i = 0; i < n; i++) { var u = -L / 2 + (i + 0.5) * L / n, y = 2.3 + k * 3.3, on = al() < 0.45; sur(on ? l : p, c, s, u, y, 0.02, 1.5, 1.9, 0.05, on ? '#d9743a' : '#17181d'); for (var j = -1; j <= 1; j++) { sur(p, c, s, u + j * 0.5, y, 0.05, 0.06, 1.9, 0.06, '#24252b'); sur(p, c, s, u, y + j * 0.62, 0.05, 1.5, 0.06, 0.06, '#24252b'); } } for (i = 0; i < 2; i++) { var z = c(s, (al() - 0.5) * L * 0.8, 0.35); m.cyl(0.16, 0.16, h, 10, z[0], h / 2, z[1], '#7a5a44'); } });
    if (v < 3) { m.cyl(0.6, 0.85, 7, 14, 0, h + 3.5, 0, '#5b4a48').cyl(0.7, 0.7, 0.5, 14, 0, h + 6.6, 0, '#a83a30'); l.boule(0.14, 0.7, h + 6.9, 0, '#ff3a2a'); }
  }
  function palmier(p, f, h, al) {
    var a = al() * 6.3, i, x = 0, z = 0, y = 0, n = Math.round(h / 0.42), inc = 0.03 + al() * 0.05; for (i = 0; i < n; i++) { var r = 0.21 - 0.09 * i / n, X = x + Math.cos(a) * inc * i * 0.12, Z = z + Math.sin(a) * inc * i * 0.12, Y = y + h / n; p.membre([x, y, z], [X, Y, Z], r, r * 1.22, i % 2 ? '#8a6c48' : '#75593a', true); x = X; z = Z; y = Y; }
    p.boule(0.3, x, y, z, '#6f5f35', 1, 0.8, 1, 8); for (i = 0; i < 5; i++) p.boule(0.12, x + Math.cos(i * 1.3) * 0.28, y - 0.2, z + Math.sin(i * 1.3) * 0.28, '#7a5426', 1, 1.2, 1, 6);
    for (i = 0; i < 20; i++) { var b = i * 2.4 + al() * 0.4, haut = 1 - i / 20, L = 2.7 + al() * 0.9, pente = 0.95 * haut - 0.15, k, S = 5, px = x, py = y + 0.1, pz = z, ang = pente, w = 0.62; for (k = 0; k < S; k++) { var q = L / S, nx = px + Math.cos(b) * Math.cos(ang) * q, ny = py + Math.sin(ang) * q, nz = pz + Math.sin(b) * Math.cos(ang) * q; f.bande([px, py, pz], [nx, ny, nz], [-Math.sin(b) * w, -0.05, Math.cos(b) * w], k / S, (k + 1) / S); px = nx; py = ny; pz = nz; ang -= 0.36 + (1 - haut) * 0.1; } }
  }
  function charBase(p, m) { // regarde vers +x ; 7 x 3,5
    var S = '#a08a55', F = '#7d6b40', k, i; p.bis(6.4, 0.75, 2.1, 0, 0.85, 0, F, 0, 0, 0, 0.1).bis(6.3, 0.62, 3.3, -0.05, 1.42, 0, S, 0, 0, 0, 0.09).bis(0.12, 0.72, 2.3, 3.2, 1.0, 0, S, 0, 0, 0.5, 0.03).bis(0.12, 0.5, 2.3, 3.14, 0.6, 0, F, 0, 0, -0.75, 0.03).bis(0.5, 0.06, 1.6, 2.75, 1.76, 0, F, 0, 0, 0, 0.02).cyl(0.13, 0.13, 0.1, 12, 3.16, 1.42, -0.55, '#4c4433', 0, 0, PI / 2).boite(1.5, 0.1, 1.6, -2.3, 1.76, 0, F);
    for (i = 0; i < 7; i++) p.boite(0.09, 0.05, 1.5, -2.9 + i * 0.2, 1.83, 0, '#4d4229');
    for (k = -1; k <= 1; k += 2) {
      m.bis(6.2, 0.95, 0.62, 0, 0.5, k * 1.4, '#3a352c', 0, 0, 0, 0.42); for (i = 0; i < 26; i++) m.boite(0.12, 0.04, 0.68, -2.55 + i * 0.204, 0.985, k * 1.4, '#514a3c').boite(0.12, 0.04, 0.68, -2.55 + i * 0.204, 0.02, k * 1.4, '#514a3c');
      for (i = 0; i < 6; i++) { p.cyl(0.42, 0.42, 0.12, 20, -2.15 + i * 0.86, 0.48, k * 1.72 - (i % 2) * k * 0.05, S, PI / 2); m.cyl(0.34, 0.34, 0.14, 20, -2.15 + i * 0.86, 0.48, k * 1.725 - (i % 2) * k * 0.05, '#6f6143', PI / 2).cyl(0.13, 0.13, 0.2, 10, -2.15 + i * 0.86, 0.48, k * 1.73, '#8c7a4c', PI / 2); for (var j = 0; j < 6; j++) m.cyl(0.03, 0.03, 0.22, 5, -2.15 + i * 0.86 + Math.cos(j * 1.047) * 0.21, 0.48 + Math.sin(j * 1.047) * 0.21, k * 1.72, '#4a412c', PI / 2); }
      p.boite(6.5, 0.05, 0.78, 0, 1.13, k * 1.42, S); for (i = 0; i < 5; i++) p.bis(1.18, 0.34, 0.05, -2.45 + i * 1.22, 1.32, k * 1.68, i % 2 ? S : F, 0, 0, 0, 0.02); m.cyl(0.04, 0.04, 3.6, 6, 0.3, 1.66, k * 1.5, '#5a5040', 0, 0, PI / 2); p.bis(0.7, 0.3, 0.36, -2.0, 1.62, k * 1.45, '#6b5d3a');
    }
    m.cyl(0.13, 0.13, 0.95, 10, -3.35, 1.45, 0.6, '#4c4538').cyl(0.13, 0.13, 0.95, 10, -3.35, 1.45, -0.6, '#4c4538').cyl(0.1, 0.1, 0.12, 12, 3.05, 1.6, 1.2, '#d8d2b8', 0, 0, PI / 2);
  }
  function tourelle() { // regarde vers +z, posée à 1,75 m
    var g = new T.Group(), p = new Piece(), m = new Piece(), S = '#a8925c', F = '#84724a', i, s; p.cyl(1.22, 1.3, 0.85, 22, 0, 0.45, -0.25, S).bis(1.9, 0.78, 1.5, 0, 0.45, 0.35, S, 0, 0, 0, 0.12).boite(2.0, 0.1, 1.5, 0, 0.9, -0.2, F).bis(1.7, 0.5, 0.6, 0, 0.42, -1.6, F, 0, 0, 0, 0.06).cyl(0.42, 0.46, 0.3, 16, -0.5, 1.0, -0.45, F).cyl(0.34, 0.34, 0.06, 16, 0.5, 0.93, -0.2, F).bis(1.3, 0.62, 0.35, 0, 0.44, 1.2, F, 0, 0, 0, 0.1);
    for (i = 0; i < 7; i++) m.boite(0.05, 0.4, 0.06, 1.0, 0.45, -0.7 + i * 0.13, '#4e4530'); for (i = -1; i <= 1; i += 2) for (s = 0; s < 3; s++) m.cyl(0.06, 0.06, 0.3, 8, i * 1.15, 0.7, 0.55 + s * 0.15, '#4e4530', 0.6);
    m.cyl(0.11, 0.15, 1.2, 14, 0, 0.45, 1.95, '#8d7b4c', PI / 2).cyl(0.085, 0.1, 2.5, 14, 0, 0.45, 3.4, '#9a8654', PI / 2).cyl(0.14, 0.14, 0.34, 14, 0, 0.45, 4.75, '#5a4f33', PI / 2); for (i = 0; i < 4; i++) m.cyl(0.099, 0.103, 0.1, 14, 0, 0.45, 2.9 + i * 0.24, '#e6dcc0', PI / 2);
    m.cyl(0.03, 0.03, 0.9, 6, -0.5, 1.3, 0.05, '#2c2c2c', PI / 2).cyl(0.01, 0.014, 2.0, 5, 0.8, 1.9, -1.0, '#33302a'); g.add(maille(p, 'metal'), maille(m, 'metal')); var t = soldat('lourd'); t.position.set(-0.5, 0.35, -0.45); t.rotation.y = PI; t.userData.jambes.forEach(function (j) { j.hanche.visible = false; }); g.add(t); return g;
  }
  var OBJ = {
    maison: 1, ruine: 1, hangar: 1, atelier: 1,
    sacs: function (p, m, l, o, al) { var long = Math.max(o.w, o.d), tr = o.d > o.w, n = Math.round(long / 0.56), k, i, r = [0.15, 0.4, 0.64, 0.86]; for (k = 0; k < 4; k++) for (i = 0; i < n - (k % 2 ? 1 : 0); i++) for (var e = -1; e <= 1; e += (k > 2 ? 9 : 2)) { var u = -long / 2 + (i + 0.5 + (k % 2) * 0.5) * long / n + (al() - 0.5) * 0.05, z = (k > 2 ? 0 : e * 0.19) + (al() - 0.5) * 0.05, c = ['#a8946b', '#97835c', '#b7a37a', '#8a7752'][Math.floor(al() * 4)]; p.boule(0.3, tr ? z : u, r[k] + (al() - 0.5) * 0.03, tr ? u : z, c, tr ? 0.68 : 1.08, 0.5, tr ? 1.08 : 0.68, 8); } },
    caisse: function (p, m, l, o) { var s = o.w, i, k, c = o.v ? '#5c6343' : '#9b7849', f = assombrir(c, 0.7), q = cadre(s, s); p.boite(s * 0.95, s * 0.95, s * 0.95, 0, s / 2, 0, c); for (i = 0; i < 4; i++) { sur(p, q, i, 0, s * 0.07, 0, s, s * 0.13, 0.07, f); sur(p, q, i, 0, s * 0.93, 0, s, s * 0.13, 0.07, f); sur(p, q, i, -s * 0.43, s / 2, 0, s * 0.13, s, 0.07, f); sur(p, q, i, s * 0.43, s / 2, 0, s * 0.13, s, 0.07, f); if (!o.v) for (k = 1; k < 4; k++) sur(p, q, i, 0, s * k / 4, -0.02, s * 0.8, 0.02, 0.04, f); else sur(p, q, i, 0, s * 0.5, -0.005, s * 0.3, s * 0.12, 0.05, '#e6dfb8'); } p.boite(s, 0.06, s, 0, s - 0.02, 0, assombrir(c, 0.88)); },
    poteau: function (p, m, l, o) { if (o.v) { m.cyl(0.07, 0.12, o.h, 8, 0, o.h / 2, 0, '#4a4d52').boite(1.6, 0.09, 0.12, 0.7, o.h, 0, '#4a4d52').bis(0.7, 0.13, 0.3, 1.4, o.h - 0.08, 0, '#33363b'); l.boite(0.5, 0.03, 0.2, 1.4, o.h - 0.16, 0, '#fff0c8'); } else { p.cyl(0.09, 0.14, o.h, 8, 0, o.h / 2, 0, '#6e5538').boite(1.9, 0.12, 0.12, 0, o.h - 0.5, 0, '#6e5538').boite(1.4, 0.1, 0.1, 0, o.h - 1.2, 0, '#6e5538'); for (var i = -1; i <= 1; i += 2) m.cyl(0.05, 0.05, 0.16, 6, i * 0.85, o.h - 0.36, 0, '#c8d0cc').cyl(0.05, 0.05, 0.16, 6, i * 0.6, o.h - 1.06, 0, '#c8d0cc'); } },
    pilier: function (p, m, l, o) { if (o.v) { p.boite(1.2, o.h, 1.2, 0, o.h / 2, 0, '#5d5f68').bis(1.6, 0.6, 1.6, 0, 0.3, 0, '#45474f'); for (var i = 0; i < 6; i++) p.boite(1.24, 0.12, 1.24, 0, 0.75 + i * 0.24, 0, i % 2 ? '#1c1c1f' : '#dba92c'); } else { p.boite(0.9, 2.6, 0.9, 0, 1.3, 0, '#c9a876').boite(0.94, 0.42, 0.94, 0, 0.9, 0, '#93402f').boite(0.94, 0.42, 0.94, 0, 1.5, 0, '#5a7088').boite(0.94, 0.3, 0.94, 0, 2.05, 0, '#93402f').bis(1.1, 0.22, 1.1, 0, 2.62, 0, '#a98a5c'); } },
    socle: function (p, m, l, o) { p.bis(3.4, 0.8, 3.4, 0, 0.4, 0, '#6b7a58', 0, 0, 0, 0.06).bis(3.7, 0.22, 3.7, 0, 0.98, 0, '#8a9670', 0, 0, 0, 0.05).bis(3.7, 0.24, 3.7, 0, 0.12, 0, '#55624a', 0, 0, 0, 0.05).boite(2.9, 0.06, 2.9, 0, 1.08, 0, '#7a5f3c'); },
    barriere: function (p, m, l, o, al) { var t = o.d > o.w, W = 3, i, b = '#b2aca2', q = new Piece(); q.bis(W, 0.26, 0.7, 0, 0.13, 0, b, 0, 0, 0, 0.04).bis(W - 0.04, 0.44, 0.44, 0, 0.4, 0, b, 0, 0, 0, 0.06).bis(W - 0.08, 0.42, 0.26, 0, 0.8, 0, b, 0, 0, 0, 0.04); for (i = 0; i < 10; i++) q.boite(0.28, 0.13, 0.01, -1.26 + i * 0.28, 0.84, 0.133, i % 2 ? '#2a2826' : '#d9a92b').boite(0.28, 0.13, 0.01, -1.26 + i * 0.28, 0.84, -0.133, i % 2 ? '#2a2826' : '#d9a92b'); if (al() < 0.6) q.roc(0.22, 1.2, 0.12, 0.42, b, 1, 0.8, 1, 0.6).roc(0.15, -0.8, 0.09, -0.45, b, 1, 1, 1, 1); p.fusion(q, 0, 0, t ? PI / 2 : 0); },
    gravats: function (p, m, l, o, al) { for (var i = 0; i < 34; i++) { var a = al() * 6.3, r = Math.sqrt(al()), y = (1 - r) * o.h * 0.75; p.roc(0.18 + al() * 0.3 * (1.3 - r * 0.6), Math.cos(a) * r * o.w * 0.5, y, Math.sin(a) * r * o.d * 0.5, ['#8f877c', '#6f6860', '#a59b8c', '#7d4f3f'][i % 4], 1.2, 0.75, 1, al() * 6); } p.boite(o.w * 0.5, 0.18, o.d * 0.6, 0.1, o.h * 0.75, 0, '#7f776c', 0.35, 0.6, 0.2); for (i = 0; i < 5; i++) m.cyl(0.02, 0.02, 1.4, 4, (al() - 0.5) * o.w * 0.5, o.h * 0.8, (al() - 0.5) * o.d * 0.5, '#6a4433', al() - 0.5, 0, al() - 0.5); },
    voiture: function (p, m, l, o) { var q = new Piece(), n = new Piece(), c = ['#6d4030', '#4b5a5c', '#3a3431'][o.v], i, k; q.bis(1.85, 0.52, 4.1, 0, 0.62, 0, c, 0, 0, 0, 0.13).bis(1.55, 0.52, 1.9, 0, 1.1, -0.25, c, 0, 0, 0, 0.18).boite(1.4, 0.36, 0.05, 0, 1.1, 0.68, '#101114', -0.4).boite(1.4, 0.34, 0.05, 0, 1.1, -1.18, '#101114', 0.35).boite(1.57, 0.32, 1.35, 0, 1.12, -0.25, '#101114').boite(1.6, 0.05, 1.0, 0, 0.9, 1.35, assombrir(c, 0.8), -0.06).boite(1.5, 0.2, 0.05, 0, 0.66, 2.05, '#1a1a1c'); for (i = -1; i <= 1; i += 2) { q.boite(0.07, 0.36, 0.08, i * 0.75, 1.1, -0.25, c); for (k = -1; k <= 1; k += 2) n.cyl(0.34, 0.34, 0.24, 14, i * 0.83, 0.33, k * 1.3, '#1b1b1d', 0, 0, PI / 2).cyl(0.19, 0.19, 0.26, 10, i * 0.83, 0.33, k * 1.3, '#7a6a5a', 0, 0, PI / 2); n.bis(1.88, 0.13, 0.16, 0, 0.42, i * 2.05, '#55534f'); } var t = o.w > o.d ? PI / 2 : 0; (m.vernis || p).fusion(q, 0, 0, t); m.fusion(n, 0, 0, t); },
    bus: function (p, m, l, o) { var i, k; p.bis(8.4, 1.1, 2.45, 0, 0.95, 0, '#8c7a3e', 0, 0, 0, 0.12).bis(8.3, 1.3, 2.35, 0, 2.05, 0, '#a89a6a', 0, 0, 0, 0.16).boite(8.42, 0.16, 2.47, 0, 1.25, 0, '#6f2f26'); for (k = -1; k <= 1; k += 2) { for (i = 0; i < 7; i++) p.boite(0.95, 0.75, 0.04, -3.4 + i * 1.12, 2.05, k * 1.19, '#121316'); for (i = -1; i <= 1; i += 2) m.cyl(0.48, 0.48, 0.3, 14, i * 2.7, 0.46, k * 1.12, '#1c1c1e', PI / 2).cyl(0.25, 0.25, 0.32, 10, i * 2.7, 0.46, k * 1.12, '#77695a', PI / 2); p.boite(0.04, 0.9, 1.9, k * 4.17, 2.0, 0, '#121316'); } },
    conteneur: function (p, m, l, o) { var c = ['#8a3f2d', '#4b6b4a', '#3f5d7a', '#a87c34'][o.v], F = assombrir(c, 0.75), q = new Piece(), i; q.boite(5.9, 2.5, 2.36, 0, 1.27, 0, c); for (i = 0; i < 22; i++) q.boite(0.13, 2.3, 2.44, -2.8 + i * 0.267, 1.27, 0, i % 2 ? c : F); q.boite(6, 0.15, 2.46, 0, 0.09, 0, F).boite(6, 0.13, 2.46, 0, 2.49, 0, F); for (i = -1; i <= 1; i += 2) { q.boite(0.14, 2.5, 0.14, 2.94, 1.27, i * 1.16, F).boite(0.14, 2.5, 0.14, -2.94, 1.27, i * 1.16, F).cyl(0.025, 0.025, 2.3, 5, 3.0, 1.27, i * 0.35, '#8b8f97').cyl(0.025, 0.025, 2.3, 5, 3.0, 1.27, i * 0.85, '#8b8f97'); } m.fusion(q, 0, 0, o.d > o.w ? PI / 2 : 0); },
    tour: function (p, m, l, o) { var i, k; for (i = -1; i <= 1; i += 2) for (k = -1; k <= 1; k += 2) { m.membre([i * 1.5, 0, k * 1.5], [i * 1.2, 5, k * 1.2], 0.18, 0.18, '#5a5344').membre([i * 1.4, 0.5, -k * 1.4], [i * 1.25, 4.6, k * 1.25], 0.08, 0.08, '#6b634f').membre([-k * 1.4, 0.5, i * 1.4], [k * 1.25, 4.6, i * 1.25], 0.08, 0.08, '#6b634f'); m.boite(0.12, 1.7, 0.12, i * 1.4, 6.7, k * 1.4, '#5a5344'); } p.boite(3.3, 0.2, 3.3, 0, 5.05, 0, '#77654a'); var q = cadre(3.2, 3.2); for (i = 0; i < 4; i++) sur(p, q, i, 0, 5.6, 0, 3.2, 0.95, 0.12, '#6c7358'); p.boite(3.9, 0.16, 3.9, 0, 7.6, 0, '#565e48').boite(2.6, 0.2, 2.6, 0, 7.8, 0, '#565e48'); l.boule(0.16, 1.3, 6.4, 1.6, '#fff2c0'); p.boite(3.2, 1.2, 3.2, 0, 0.6, 0, '#8d8b80'); },
    radar: function (p, m, l, o) { p.bis(2.2, 1.5, 2.2, 0, 0.75, 0, '#66705a', 0, 0, 0, 0.1); m.cyl(0.18, 0.28, 1.4, 10, 0, 2.1, 0, '#4a4e46'); for (var i = -4; i <= 4; i++) m.bis(0.42, 1.3 - Math.abs(i) * 0.12, 0.06, i * 0.42, 3.4, 0.25 - i * i * 0.035, '#8b937c', -0.15, -i * 0.14); m.membre([0, 3.0, 0.2], [0, 3.4, 1.3], 0.06, 0.06, '#4a4e46').bis(0.2, 0.2, 0.2, 0, 3.4, 1.35, '#33362f'); l.boule(0.08, 0.9, 1.6, 0.9, '#ff4a30'); },
    cuve: function (p, m, l, o) { var i; m.cyl(2.45, 2.45, 5.2, 26, 0, 2.6, 0, '#73777d').boule(2.45, 0, 5.2, 0, '#7f838a', 1, 0.34, 1, 26); for (i = 0; i < 4; i++) m.cyl(2.5, 2.5, 0.14, 26, 0, 0.3 + i * 1.6, 0, '#4b4d53'); m.cyl(2.48, 2.48, 0.4, 26, 0, 3.0, 0, '#b88326'); for (i = 0; i < 13; i++) m.boite(0.5, 0.04, 0.05, 0, 0.4 + i * 0.4, 2.62, '#3c3e44'); m.boite(0.05, 5.4, 0.05, 0.25, 2.8, 2.62, '#3c3e44').boite(0.05, 5.4, 0.05, -0.25, 2.8, 2.62, '#3c3e44').cyl(0.2, 0.2, 2.2, 10, 1.2, 6.2, 0, '#8a5a3c'); },
    machine: function (p, m, l, o) { var w = o.w, d = o.d, i, q = cadre(w, d); m.bis(w, 2.2, d, 0, 1.1, 0, o.v ? '#5f6a4e' : '#4f5a68', 0, 0, 0, 0.14).bis(w * 0.7, 1.2, d * 0.7, -w * 0.08, 2.75, 0, '#6a6e77', 0, 0, 0, 0.12); for (i = 0; i < 4; i++) { sur(m, q, i, -1, 1.1, 0.02, 1.3, 1.1, 0.1, '#25272d'); for (var k = 0; k < 5; k++) sur(m, q, i, -1, 0.72 + k * 0.19, 0.08, 1.2, 0.05, 0.05, '#74777f'); sur(l, q, i, 1.1, 1.5, 0.04, 0.5, 0.3, 0.05, i % 2 ? '#ff9a3a' : '#5fe0a0'); sur(p, q, i, 0, 0.2, 0.01, (i % 2 ? d : w), 0.22, 0.05, '#c9972a'); } m.cyl(0.3, 0.3, 2.6, 12, w * 0.36, 2.9, 0, '#8a5a3c').cyl(0.42, 0.42, 0.2, 12, w * 0.36, 4.1, 0, '#3c3e44'); },
    tapis: function (p, m, l, o) { var t = o.d > o.w, L = Math.max(o.w, o.d), q = new Piece(), r = new Piece(), i; q.boite(L, 0.16, 1.45, 0, 0.92, 0, '#202227').boite(L, 0.24, 0.1, 0, 0.9, 0.78, '#c08f2c').boite(L, 0.24, 0.1, 0, 0.9, -0.78, '#c08f2c'); for (i = 0; i < L; i++) q.cyl(0.07, 0.07, 1.4, 8, -L / 2 + i + 0.5, 0.84, 0, '#6e7178', PI / 2).boite(0.12, 0.85, 1.3, -L / 2 + i + 0.5, 0.42, 0, '#43464e'); for (i = 0; i < 3; i++) q.bis(0.6, 0.34, 0.6, -L * 0.33 + i * L * 0.33, 1.16, 0, '#6a6f7a', 0, i, 0, 0.08); m.fusion(q, 0, 0, t ? PI / 2 : 0); },
    char: function (p, m) { charBase(m, m); }
  };
  /* Décor complet d'une carte : géométries fusionnées par quart de terrain. */
  function terrain(carte) {
    var iM = carte.monde, M = C.mondes[iM], al = graine(iM * 53 + 19), g = new T.Group(), Q = [0, 1, 2, 3].map(function () { return { p: new Piece(), m: new Piece(), l: new Piece(), v: new Piece() }; }), f = new Piece(), h = new Piece(), F = { maison: maison, ruine: ruine, hangar: hangar, atelier: atelier }, lampes = [], i, x, z;
    carte.obj.forEach(function (o) {
      if (o.type === 'baril') return; var q = Q[(o.x > 0 ? 1 : 0) + (o.z > 0 ? 2 : 0)], p = new Piece(), m = new Piece(), l = new Piece(); m.vernis = new Piece();
      if (F[o.type]) { var dx = -o.x, dz = -o.z, s = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 0 : 2); F[o.type](p, m, l, o.w, o.d, o.h, o.v, al, o.loin ? [[0, 2, 1, 3][o.loin - 1]] : [s, (s + 1) % 4, (s + 3) % 4, (s + 2) % 4], M); }
      else if (o.type === 'palmier') { var a = new Piece(); palmier(p, a, o.h, al); f.fusion(a, o.x, o.z, 0, o.x === 17.5 && iM === 0 ? 1.0 : 0); }
      else OBJ[o.type](p, m, l, o, al);
      q.p.fusion(p, o.x, o.z, 0, o.type === 'palmier' && o.x === 17.5 ? 1.0 : 0); q.m.fusion(m, o.x, o.z, 0); q.l.fusion(l, o.x, o.z, 0); q.v.fusion(m.vernis, o.x, o.z, 0);
      if (o.type === 'poteau' && o.v) lampes.push([o.x + 1.4, o.z]);
    });
    if (iM !== 3) for (i = 0; i < 90; i++) { x = (al() - 0.5) * 60; z = (al() - 0.5) * 60; if (Math.hypot(x, z) < 6 || carte.box.some(function (b) { return x > b.x0 - 0.1 && x < b.x1 + 0.1 && z > b.z0 - 0.1 && z < b.z1 + 0.1; })) continue; var r = al() * 3, t = (iM === 0 ? 0.24 : 0.18) + al() * 0.26; for (var k = 0; k < 2; k++) h.bande([x, 0, z], [x, t * 1.5, z], [Math.cos(r + k * 1.57) * t, 0, Math.sin(r + k * 1.57) * t], 0, 1, true); }
    for (i = 0; i < 40; i++) { x = (al() - 0.5) * 58; z = (al() - 0.5) * 58; Q[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)].p.roc(0.06 + al() * 0.13, x, 0.03, z, M.bati[i % 3], 1.2, 0.7, 1, al() * 6); }
    Q.forEach(function (q) { if (q.p.pos.length) g.add(maille(q.p, 'decor')); if (q.m.pos.length) g.add(maille(q.m, 'metal')); if (q.l.pos.length) g.add(maille(q.l, 'lueur')); if (q.v.pos.length) g.add(maille(q.v, 'laque')); });
    if (iM !== 2) lampes.forEach(function (a) { var h = new T.Mesh(new T.PlaneGeometry(11, 11), new T.MeshBasicMaterial({ map: texHalo(), color: iM === 3 ? '#a8512a' : '#a87a42', transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); h.rotation.x = -PI / 2; h.position.set(a[0], 0.03, a[1]); h.renderOrder = 2; g.add(h); });
    if (f.pos.length) g.add(maille(f, 'palme')); if (h.pos.length) { var b = maille(h, 'herbe'); b.castShadow = false; g.add(b); }
    if (iM === 0) { var li = [], P = carte.obj.filter(function (o) { return o.type === 'poteau'; }); if (P.length > 1) { for (i = 0; i <= 24; i++) { var e = i / 24; li.push(new T.Vector3(P[0].x + (P[1].x - P[0].x) * e, 7 - Math.sin(e * PI) * 1.3, P[0].z + (P[1].z - P[0].z) * e)); } g.add(new T.Line(new T.BufferGeometry().setFromPoints(li), new T.LineBasicMaterial({ color: '#2c241a' }))); } }
    var ts = texSol(iM); ts.repeat.set(15, 15);
    var sol = new T.Mesh(new T.PlaneGeometry(180, 180), new T.MeshStandardMaterial({ map: ts, normalMap: relief(ts.h, iM < 2 ? 3.4 : 2.4, ts), roughnessMap: rugosite(ts.h, 1.1, [0.85, 0.75, 0.8, 0.7][iM], ts), roughness: [1, 0.72, 0.95, 0.62][iM], metalness: iM === 3 ? 0.2 : 0, envMapIntensity: 0.8 })); g.userData.sol = sol; delete ts.h;
    sol.rotation.x = -PI / 2; sol.receiveShadow = true; g.add(sol);
    var gr = new T.Mesh(new T.PlaneGeometry(90, 90), new T.MeshStandardMaterial({ map: texGrand(iM), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, envMapIntensity: 0.4 })); gr.rotation.x = -PI / 2; gr.position.y = 0.012; gr.receiveShadow = true; g.add(gr);
    return g;
  }
  function baril() { var g = new T.Group(), p = new Piece(), l = new Piece(), i; p.cyl(0.29, 0.29, 0.92, 18, 0, 0.46, 0, '#a32f22'); for (i = 0; i < 4; i++) p.cyl(0.305, 0.305, 0.035, 18, 0, 0.03 + i * 0.287, 0, '#7c2219'); p.cyl(0.26, 0.26, 0.02, 18, 0, 0.93, 0, '#5a1c14').cyl(0.04, 0.04, 0.05, 8, 0.12, 0.95, 0, '#caa23a').cyl(0.2935, 0.2935, 0.17, 18, 0, 0.6, 0, '#e2b22e'); g.add(maille(p, 'laque')); return g; }
  function helico() { // regarde vers +z
    var g = new T.Group(), p = new Piece(), l = new Piece(), c = '#59604a', F = '#3d4335', i, k; p.bis(1.5, 1.7, 4.6, 0, 0, 0.4, c, 0, 0, 0, 0.3).bis(1.1, 0.9, 1.6, 0, 0.75, 1.3, '#1b2a33', 0.18, 0, 0, 0.18).bis(0.95, 0.7, 1.3, 0, 0.15, 2.9, '#1b2a33', 0.3, 0, 0, 0.16).bis(0.8, 0.8, 0.9, 0, -0.45, 3.0, F, 0, 0, 0, 0.2).bis(1.7, 0.7, 2.2, 0, 1.0, -0.6, F, 0, 0, 0, 0.2).membre([0, 0.25, -1.6], [0, 0.6, -7.2], 0.62, 0.62, c).bis(0.16, 2.2, 1.0, 0, 1.3, -7.3, c, -0.35).bis(2.6, 0.1, 0.6, 0, 0.6, -6.7, c).cyl(0.14, 0.2, 0.9, 10, 0, 1.7, -0.3, F).cyl(0.3, 0.3, 0.2, 12, 0, 2.15, -0.3, F).boule(0.4, 0, -0.85, 3.2, F).cyl(0.05, 0.05, 1.1, 8, 0, -1.0, 3.6, '#22241f', PI / 2);
    for (k = -1; k <= 1; k += 2) { p.bis(1.9, 0.14, 0.8, k * 1.6, -0.1, -0.1, c, 0, 0, -k * 0.06).cyl(0.32, 0.32, 1.7, 12, k * 0.95, 0.85, -0.5, F, PI / 2).membre([k * 0.6, -0.7, 1.2], [k * 1.0, -1.5, 1.3], 0.14, 0.14, F).cyl(0.26, 0.26, 0.2, 10, k * 1.05, -1.6, 1.3, '#1e1f1c', 0, 0, PI / 2); for (i = 0; i < 2; i++) p.cyl(0.21, 0.21, 1.5, 10, k * (1.5 + i * 0.7), -0.45, 0, i ? F : '#4b5140', PI / 2); }
    g.add(maille(p, 'metal')); var r = groupe(g, 0, 2.3, -0.3), q = new Piece(); for (i = 0; i < 4; i++) { var a = i * PI / 2; q.membre([Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [Math.cos(a) * 6.4, -0.12, Math.sin(a) * 6.4], 0.3, 0.05, '#2c2e2a'); } r.add(maille(q, 'metal')); var t = groupe(g, 0.2, 1.9, -7.5), s = new Piece(); s.boite(0.05, 2.4, 0.18, 0, 0, 0, '#2c2e2a').boite(0.05, 0.18, 2.4, 0, 0, 0, '#2c2e2a'); t.add(maille(s, 'metal')); g.userData = { rotor: r, queue: t }; return g;
  }
  /* Grand trésor : caisse blindée et arme puissante. */
  function tresor(id) {
    var g = new T.Group(), p = new Piece(), l = new Piece(), h = new Piece(), or = '#ffc83d';
    p.bis(1.9, 0.75, 1.2, 0, 0.42, 0, '#5a4a22', 0, 0, 0, 0.12).bis(1.95, 0.2, 1.25, 0, 0.78, 0, '#c9962b', 0, 0, 0, 0.06).bis(0.2, 0.85, 1.28, 0.6, 0.45, 0, '#c9962b').bis(0.2, 0.85, 1.28, -0.6, 0.45, 0, '#c9962b'); l.boite(0.4, 0.2, 0.05, 0, 0.5, 0.62, or); h.cyl(1.3, 0.8, 14, 18, 0, 7.5, 0, '#2e2206'); g.add(maille(p, 'metal')); g.add(maille(l, 'lueur')); g.add(maille(h, 'halo'));
    var t = groupe(g, 0, 1.55, 0), a = arme(id, 2); a.rotation.y = PI / 2; a.position.x = 0.4; t.add(a); g.userData.tourne = t; return g;
  }

  DT.Models = {
    Piece: Piece, maille: maille, matiere: matiere, soldat: soldat, armer: armer, animerSoldat: animerSoldat, robot: robot, boss: boss, bonus: bonus, armeAuSol: armeAuSol, tresor: tresor, arme: arme, armeEnMain: armeEnMain, ARMES: ARMES,
    pieceGeo: pieceGeo, terrain: terrain, tourelle: tourelle, baril: baril, helico: helico, texCiel: texCiel, texBouffee: texBouffee, texEclair: texEclair, texTrou: texTrou, icone: icone
  };
})();
