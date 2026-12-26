/* game.js : règles du jeu, sans aucun rendu. Le reste écoute ses événements (Game.sur).
   Repère : x à droite, z vers le sud, y en haut. yaw = 0 regarde vers -z. */
(function () {
  'use strict';
  var DT = window.DT, C = DT.Config, J = C.joueur;
  var ecouteurs = {}, idEnt = 1, BORD = 30, N = BORD * 2, STATS = ['robots', 'pieces', 'metres', 'armes', 'boss', 'tetes', 'grenades'];

  function hasard(a, b) { return a + Math.random() * (b - a); }
  function entier(n) { return Math.floor(Math.random() * n); }
  function tirer(t) { return t[entier(t.length)]; }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist2(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

  var G = DT.Game = {
    etat: 'accueil',           // accueil | course | decompte | pause | chute | fin
    BORD: BORD, course: null, joueur: null, carte: null, niveau: 0,
    entree: { x: 0, y: 0, tir: false, viser: false, sprint: false, mode: 'souris' },
    robots: [], tirs: [], roquettes: [], grenadesVol: [], objets: [], frappes: [], ondes: [], allies: [], boss: null,
    sur: function (nom, f) { (ecouteurs[nom] = ecouteurs[nom] || []).push(f); },
    demarrer: demarrer, maj: maj, action: action, tourner: tourner, creerCarte: creerCarte, rayon: rayon, visee: visee,
    pause: pause, reprendre: reprendre, continuer: continuer, terminer: terminer, quitter: quitter, verser: verser,
    mondeActuel: function () { return C.mondes[G.niveau % C.mondes.length]; },
    restants: function () { return G.robots.length + (G.aCreer || 0); },
    hauteurYeux: function () { return G.joueur.yeux; }
  };
  function emettre(nom, d) { (ecouteurs[nom] || []).forEach(function (f) { f(d); }); }

  /* ================= Cartes : une liste d'objets + leurs volumes solides ================= */
  function creerCarte(i) {
    var id = C.mondes[i].id, c = { monde: i, obj: [], box: [], barils: [], palmes: [], armes: [], apparitions: [], depart: { x: 0, z: 25, yaw: 0 }, char: null };
    // type, x, z, largeur (x), profondeur (z), hauteur, option
    function o(type, x, z, w, d, h, v) { var q = { type: type, x: x, z: z, w: w, d: d, h: h, v: v || 0 }; c.obj.push(q); if (h) c.box.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: h, o: q }); return q; }
    function sacs(x, z, l, vert) { o('sacs', x, z, vert ? 0.75 : l, vert ? l : 0.75, 1.05); }
    function caisse(x, z, s, v) { o('caisse', x, z, s, s, s, v); }
    function baril(x, z) { var q = o('baril', x, z, 0.62, 0.62, 0.95); q.vie = C.baril.vie; q.id = idEnt++; c.barils.push(q); }
    function palmier(x, z, h) { o('palmier', x, z, 0.44, 0.44, h || 7, idEnt++); }
    if (id === 'desert') {
      c.char = o('char', -10, 15.5, 7, 3.5, 1.75); c.box.push({ x0: -11.7, x1: -8.3, z0: 14.3, z1: 16.7, h: 2.75, o: c.char });
      sacs(4.5, 17, 4); sacs(12, 9, 5); sacs(-3, 9.5, 3.5); sacs(-16, 5, 4, 1); sacs(13, -4, 4, 1); sacs(-10, -12, 4); sacs(6, -13, 4);
      o('socle', 17.5, 17, 3.4, 3.4, 1.1); palmier(17.5, 17, 9);
      o('maison', -22, -6, 9, 8, 4, 1); o('maison', 21, -13, 9, 7, 4.3, 2); o('maison', -16, -22, 8, 6, 3.7, 0); o('maison', 23, 5, 7, 8, 3.9, 3); o('maison', 4, -23, 9, 5.5, 4.1, 1); o('maison', -24, 17, 6, 7, 3.6, 2);
      palmier(-19, 22, 8.5); palmier(-15, 10, 6.5); palmier(24, 24, 9); palmier(12, -19, 7.5); palmier(-7, -19, 7); palmier(26, -4, 8); palmier(-26, 7, 7.5);
      o('pilier', 9, -9, 0.9, 0.9, 2.6); o('pilier', 14, -9, 0.9, 0.9, 2.6); o('pilier', -12, -7, 0.9, 0.9, 2.6); o('poteau', 9.5, 7, 0.3, 0.3, 7.5); o('poteau', -21, -14, 0.3, 0.3, 7.5);
      caisse(-5, 21, 1.1); caisse(8.5, 21, 1.2); caisse(9.7, 21.2, 0.9); caisse(17, -6, 1.2); caisse(-18, 0.5, 1.1); caisse(0, -17, 1.2); baril(10, 14); baril(-13, -4); baril(15.5, -8); baril(-4, -14); baril(18.2, 10);
      c.armes = [[-19, 12], [19, -5], [-11, -18], [12, 14]];
    } else if (id === 'ville') {
      o('ruine', -20, -8, 9, 10, 6.5, 0); o('ruine', 20, -14, 10, 8, 6.5, 1); o('ruine', 21, 9, 8, 9, 6.5, 2); o('ruine', -21, 14, 8, 8, 6.5, 3); o('ruine', -3, -23, 12, 5, 6.5, 4);
      o('voiture', 5, 15, 1.9, 4.2, 1.35, 0); o('voiture', -6, 12, 4.2, 1.9, 1.35, 1); o('voiture', 13, -5, 1.9, 4.2, 1.35, 2); o('voiture', -11, -15, 4.2, 1.9, 1.35, 0); o('bus', 8, -18, 8.5, 2.5, 2.8);
      o('barriere', 0, 18, 3, 0.7, 1.05); o('barriere', 12, 12, 3, 0.7, 1.05); o('barriere', -12, 4, 0.7, 3, 1.05); o('barriere', 12, 3, 0.7, 3, 1.05); o('barriere', 5, -11, 3, 0.7, 1.05); o('barriere', -5, -11, 3, 0.7, 1.05); o('barriere', -13, 20, 3, 0.7, 1.05);
      sacs(-4, 21, 3.5); sacs(9, 20, 3); sacs(-14, -3, 3, 1); o('gravats', 15, 22, 4, 3, 1.1); o('gravats', -13, 9, 2.6, 2.6, 1); o('gravats', 1, -16.5, 3, 2.4, 1);
      o('poteau', 9.5, 8, 0.3, 0.3, 7, 1); o('poteau', -9.5, -9, 0.3, 0.3, 7, 1); caisse(17, 1, 1.2); caisse(-16, 25, 1.2); baril(8, 12); baril(-8.5, 15); baril(14.5, -9); baril(-14, -13); baril(4, -20);
      c.armes = [[16, 17], [-15, -19], [17, -7], [-17, 6]];
    } else if (id === 'base') {
      c.char = o('char', 11, 16, 7, 3.5, 1.75); c.box.push({ x0: 9.3, x1: 12.7, z0: 14.8, z1: 17.2, h: 2.75, o: c.char });
      o('hangar', -21, -10, 12, 13, 5, 0); o('hangar', 22, -12, 11, 13, 5, 1); o('tour', -20, 16, 3.4, 3.4, 7); o('tour', 24, 8, 3.4, 3.4, 7);
      o('conteneur', -6, 15, 6, 2.45, 2.55, 0); o('conteneur', -7, 12.3, 6, 2.45, 2.55, 1); o('conteneur', 12, -4, 2.45, 6, 2.55, 2); o('conteneur', -11, -19, 6, 2.45, 2.55, 3); o('conteneur', 5, -20, 6, 2.45, 2.55, 0); o('conteneur', -13, 3, 2.45, 6, 2.55, 1);
      sacs(3, 19, 4); sacs(-15, 22, 4); sacs(5, 11, 4); sacs(17, 2, 4); sacs(-6, -12, 4); sacs(6, -12.5, 4); o('barriere', 20, 21, 3, 0.7, 1.05); o('barriere', -20, 7, 3, 0.7, 1.05); o('barriere', 0, -16, 3, 0.7, 1.05);
      o('radar', 14, -21, 2.2, 2.2, 2.4); caisse(-3, 22.5, 1.2, 1); caisse(-10, 20, 1.2, 1); caisse(17, 11.5, 1.1, 1); caisse(18.2, 11.7, 0.9, 1); caisse(-13, -14, 1.2, 1); o('poteau', 7, 7.5, 0.3, 0.3, 8, 1); o('poteau', -10, -7, 0.3, 0.3, 8, 1); baril(-10, 10); baril(16, -2); baril(3, -17.5); baril(-15.5, -1); baril(16.5, 14);
      c.armes = [[20, 15], [-17, 11], [15, -17], [-13, -23]];
    } else {
      o('cuve', -18, -9, 5, 5, 6); o('cuve', -24, -9, 5, 5, 6); o('cuve', 19, 13, 5, 5, 6); o('cuve', 24.5, 13, 5, 5, 6); o('machine', 18, -12, 7, 5, 3.4, 0); o('machine', -19, 12, 7, 5, 3.4, 1); o('machine', 0, -22, 8, 4, 3.4, 0);
      o('tapis', 0, 16, 10, 1.7, 1.1); o('tapis', -12, -17, 1.7, 9, 1.1); o('tapis', 12.5, 4, 1.7, 8, 1.1); o('pilier', -10.5, 9, 1.2, 1.2, 9, 1); o('pilier', 10.5, 10.5, 1.2, 1.2, 9, 1); o('pilier', -10.5, -10.5, 1.2, 1.2, 9, 1); o('pilier', 10.5, -10.5, 1.2, 1.2, 9, 1);
      o('conteneur', 9, 21, 6, 2.45, 2.55, 3); o('conteneur', -24, 2, 2.45, 6, 2.55, 0); o('conteneur', 24, -3, 2.45, 6, 2.55, 1); o('barriere', -6, 20, 3, 0.7, 1.05); o('barriere', -13.5, 3, 0.7, 3, 1.05); o('barriere', 5, -14, 3, 0.7, 1.05); o('barriere', 18, 5, 3, 0.7, 1.05); o('barriere', -5, -14, 3, 0.7, 1.05);
      caisse(5, 23.5, 1.2, 1); caisse(-10, 23, 1.3, 1); caisse(13, -18, 1.2, 1); caisse(-18, -1, 1.2, 1); caisse(17, -4, 1.2, 1); baril(6.5, 13.5); baril(-7, 13); baril(15.5, 8); baril(-15, -13); baril(8, -18.5); baril(13, -8);
      c.armes = [[20, 21], [-20, 19], [22, -18], [-20, -19]];
    }
    // Enceinte de bâtiments autour de la carte (décor, hors zone de jeu)
    var al = graine(i * 97 + 11), cote, p, l, pr;
    for (cote = 0; cote < 4; cote++) for (p = -BORD - 6; p < BORD + 6;) {
      l = 7 + al() * 6; pr = 7 + al() * 4; var m = p + l / 2, e = BORD + 1.2 + pr / 2 + al() * 1.5, hh = { desert: 3.6 + al() * 3, ville: 9.5 + al() * 7, base: 5, usine: 9 + al() * 5 }[id];
      var q = { type: { desert: 'maison', ville: 'ruine', base: 'hangar', usine: 'atelier' }[id], h: hh, v: Math.floor(al() * 5), loin: cote + 1 };
      if (cote < 2) { q.x = m; q.z = cote ? e : -e; q.w = l; q.d = pr; } else { q.x = cote === 2 ? -e : e; q.z = m; q.w = pr; q.d = l; }
      c.obj.push(q); p += l + (al() < 0.3 ? 2.4 : 0.15);
    }
    [[-27, -27], [27, -27], [0, -28], [-28, 0], [28, 0], [-27, 27], [27, 27], [15, -27], [-9, -27.5]].forEach(function (a) { if (libre(c, a[0], a[1], 0.8)) c.apparitions.push({ x: a[0], z: a[1] }); });
    grille(c); return c;
  }
  function graine(s) { return function () { s |= 0; s = (s + 0x6d2b79f5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function libre(c, x, z, r) { return Math.abs(x) <= BORD - r && Math.abs(z) <= BORD - r && !c.box.some(function (b) { return x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r; }); }

  /* ================= Chemins : carte des distances vers le joueur ================= */
  function grille(c) {
    var g = new Uint8Array(N * N), i, j; for (j = 0; j < N; j++) for (i = 0; i < N; i++) g[j * N + i] = libre(c, i - BORD + 0.5, j - BORD + 0.5, 0.48) ? 0 : 1;
    c.grille = g; c.champ = new Int16Array(N * N).fill(-1); c.file = new Int16Array(N * N);
  }
  function cellule(x, z) { return borne(Math.floor(z + BORD), 0, N - 1) * N + borne(Math.floor(x + BORD), 0, N - 1); }
  function calculChamp() {
    var c = G.carte, f = c.champ, g = c.grille, q = c.file, t = 0, n = 0, s = cellule(G.joueur.x, G.joueur.z), r, i, j;
    if (g[s]) { var sx = s % N, sz = (s / N) | 0; s = -1; for (r = 1; r < 6 && s < 0; r++) for (j = -r; j <= r && s < 0; j++) for (i = -r; i <= r; i++) { var a = sx + i, b = sz + j; if (a >= 0 && b >= 0 && a < N && b < N && !g[b * N + a]) { s = b * N + a; break; } } if (s < 0) return; }
    f.fill(-1); f[s] = 0; q[n++] = s;
    while (t < n) { var k = q[t++], x = k % N, z = (k / N) | 0, v = f[k] + 1; if (x > 0 && !g[k - 1] && f[k - 1] < 0) { f[k - 1] = v; q[n++] = k - 1; } if (x < N - 1 && !g[k + 1] && f[k + 1] < 0) { f[k + 1] = v; q[n++] = k + 1; } if (z > 0 && !g[k - N] && f[k - N] < 0) { f[k - N] = v; q[n++] = k - N; } if (z < N - 1 && !g[k + N] && f[k + N] < 0) { f[k + N] = v; q[n++] = k + N; } }
  }
  /* Direction à suivre depuis (x,z). sens = 1 : vers le joueur, -1 : s'en éloigner. */
  function direction(x, z, sens) {
    var c = G.carte, k = cellule(x, z), cx = k % N, cz = (k / N) | 0, best = null, bv = c.champ[k] < 0 ? 1e9 : c.champ[k] * sens, i, j;
    for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) {
      if (!i && !j) continue; var a = cx + i, b = cz + j; if (a < 0 || b < 0 || a >= N || b >= N) continue; var n = b * N + a; if (c.grille[n] || c.champ[n] < 0) continue;
      if (i && j && (c.grille[cz * N + a] || c.grille[b * N + cx])) continue;
      var v = c.champ[n] * sens + (i && j ? -0.4 : 0); if (v < bv) { bv = v; best = [a - BORD + 0.5 - x, b - BORD + 0.5 - z]; }
    }
    if (!best) return null; var l = Math.hypot(best[0], best[1]) || 1; return [best[0] / l, best[1] / l];
  }

  /* ================= Volumes : rayon et collisions ================= */
  function rayon(ox, oy, oz, dx, dy, dz, max) {   // distance au premier mur, ou max
    var b = G.carte.box, best = max, axe = -1, i, q, t0, t1, a, c, s, ax;
    if (dy < 0) { s = -oy / dy; if (s < best) { best = s; axe = 1; } }
    for (i = 0; i < b.length; i++) {
      q = b[i]; t0 = 0; t1 = best; ax = -1;
      if (Math.abs(dx) < 1e-9) { if (ox < q.x0 || ox > q.x1) continue; } else { a = (q.x0 - ox) / dx; c = (q.x1 - ox) / dx; if (a > c) { s = a; a = c; c = s; } if (a > t0) { t0 = a; ax = 0; } if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (Math.abs(dz) < 1e-9) { if (oz < q.z0 || oz > q.z1) continue; } else { a = (q.z0 - oz) / dz; c = (q.z1 - oz) / dz; if (a > c) { s = a; a = c; c = s; } if (a > t0) { t0 = a; ax = 2; } if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (Math.abs(dy) < 1e-9) { if (oy > q.h) continue; } else { a = -oy / dy; c = (q.h - oy) / dy; if (a > c) { s = a; a = c; c = s; } if (a > t0) { t0 = a; ax = 1; } if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (t0 < best && ax >= 0) { best = t0; axe = ax; rayon.boite = q; }
    }
    rayon.axe = axe; return best;
  }
  function voit(ax, ay, az, bx, by, bz) { var dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1; return rayon(ax, ay, az, dx / l, dy / l, dz / l, l) >= l - 0.05; }
  function pousser(e, r, y) {                      // sort un cercle des volumes solides
    var b = G.carte.box, i, k; e.x = borne(e.x, -BORD + r, BORD - r); e.z = borne(e.z, -BORD + r, BORD - r);
    for (k = 0; k < 2; k++) for (i = 0; i < b.length; i++) {
      var q = b[i]; if (y >= q.h - 0.3) continue; var nx = borne(e.x, q.x0, q.x1), nz = borne(e.z, q.z0, q.z1), dx = e.x - nx, dz = e.z - nz, d = dx * dx + dz * dz; if (d >= r * r) continue;
      if (d > 1e-8) { d = Math.sqrt(d); e.x = nx + dx / d * r; e.z = nz + dz / d * r; }
      else { var g = e.x - q.x0, h = q.x1 - e.x, m = e.z - q.z0, n = q.z1 - e.z, w = Math.min(g, h, m, n); if (w === g) e.x = q.x0 - r; else if (w === h) e.x = q.x1 + r; else if (w === m) e.z = q.z0 - r; else e.z = q.z1 + r; }
    }
    e.x = borne(e.x, -BORD + r, BORD - r); e.z = borne(e.z, -BORD + r, BORD - r);
  }
  function appui(x, z, y) { var h = 0, b = G.carte.box, i, q; for (i = 0; i < b.length; i++) { q = b[i]; if (q.h <= y + 0.32 && q.h > h && x > q.x0 - 0.25 && x < q.x1 + 0.25 && z > q.z0 - 0.25 && z < q.z1 + 0.25) h = q.h; } return h; }

  /* ================= Cycle de vie ================= */
  function demarrer() {
    var d = DT.Save.data, s = C.soldats[d.soldat], a = d.ameliorations, stats = {};
    G.equipement = { soldat: d.soldat, arme: d.arme, degats: (s.degats || 1) * (1 + a.degats * C.ameliorations.degats.pas), tete: s.tete || C.points.tete, soin: s.soin || 0, bonus: 1 + a.bonus * C.ameliorations.bonus.pas };
    var vie = J.vie + a.vie * C.ameliorations.vie.pas, bou = J.bouclier + a.bouclier * C.ameliorations.bouclier.pas, sec = d.arme === 'pistolet' ? 'fusil' : 'pistolet';
    G.joueur = {
      x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, sol: true, accroupi: false, glisse: 0, yeux: J.yeux, sprint: false, vise: 0, viser: false, vitesse: 0,
      vie: vie, vieMax: vie, bouclier: bou, bouclierMax: bou, inv: 0, calme: 9, grenades: J.grenades, attente: 0, recharge: 0, change: 0, chaleur: 0, gachette: false,
      sacs: [{ id: d.arme, mun: C.armes[d.arme].chargeur, reserve: -1 }, { id: sec, mun: C.armes[sec].chargeur, reserve: -1 }], main: 0
    };
    STATS.forEach(function (k) { stats[k] = 0; });
    G.niveau = d.monde;
    G.course = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), score: 0, monde: G.niveau, mondeMax: G.niveau, stats: stats, verse: {}, tresors: [], continuee: false, doublee: false, finie: false };
    G.effets = {}; G.combo = 0; G.comboT = 0; G.temps = 0; G.sauveT = 0;
    G.etat = 'course'; emettre('depart', G.course); entrerMonde(true);
  }
  function entrerMonde(debut) {
    var M = G.mondeActuel(), p = G.joueur, c = G.carte = creerCarte(G.niveau % C.mondes.length);
    G.robots = []; G.tirs = []; G.roquettes = []; G.grenadesVol = []; G.objets = []; G.frappes = []; G.ondes = []; G.boss = null; G.allies = [];
    p.x = c.depart.x; p.z = c.depart.z; p.y = 0; p.vy = p.vx = p.vz = 0; p.yaw = c.depart.yaw; p.pitch = 0; p.sol = true; p.accroupi = false; p.glisse = 0; p.inv = 1.5;
    G.vague = 0; G.aCreer = 0; G.phase = 'repit'; G.repit = 3; G.champT = 0; G.armeT = 0; G.charT = 8; G.bossT = 0;
    var ids = Object.keys(C.soldats).filter(function (k) { return k !== G.equipement.soldat; });
    for (var i = 0; i < C.allies.nombre; i++) G.allies.push({ id: idEnt++, role: ids[i % ids.length], x: i ? 3 : -3, z: 23, yaw: 0, tir: 1 + i, t: 0, vitesse: 0, cote: i ? 1 : -1, feu: 0 });
    G.allies.forEach(function (a) { pousser(a, 0.4, 0); }); calculChamp();
    c.armes.forEach(function (a, k) { if (k < 2) poserArme(a); });
    emettre('monde', { niveau: G.niveau, monde: M, debut: !!debut });
  }
  function verser() { DT.Save.verser(G.course).forEach(function (m) { emettre('mission', m); }); }
  function pause() { if (G.etat !== 'course' && G.etat !== 'decompte') return false; G.etat = 'pause'; relacher(); verser(); emettre('pause'); return true; }
  function relacher() { var e = G.entree; e.x = e.y = 0; e.tir = e.viser = e.sprint = false; if (G.joueur) { G.joueur.viser = false; G.joueur.gachette = false; } }
  function reprendre() { if (G.etat !== 'pause') return; G.etat = 'decompte'; G.decompte = J.decompte; emettre('decompte', J.decompte); }
  function continuer() {
    if (G.etat !== 'chute' || G.course.continuee) return; var p = G.joueur; G.course.continuee = true;
    p.vie = p.vieMax; p.bouclier = p.bouclierMax; p.inv = J.invincibiliteReprise; p.glisse = 0; p.recharge = 0; p.sacs[p.main].mun = C.armes[p.sacs[p.main].id].chargeur; p.grenades = Math.max(p.grenades, 2);
    G.tirs = []; G.frappes = []; G.ondes = [];
    G.robots.slice().forEach(function (r) { if (dist2(r, p) < 11) { G.robots.splice(G.robots.indexOf(r), 1); G.aCreer++; } });
    if (G.phase === 'boss' && G.aCreer) G.aCreer = 0;
    G.etat = 'decompte'; G.decompte = J.decompte; emettre('reprise'); emettre('decompte', J.decompte);
  }
  function tomber() { if (G.etat !== 'course') return; G.etat = 'chute'; relacher(); verser(); emettre('chute', { peutContinuer: !G.course.continuee }); }
  function clore() { if (!G.course || G.course.finie) return; G.course.finie = true; verser(); DT.Ads.partieFinie(); }
  function terminer() { clore(); G.etat = 'fin'; emettre('fin', G.course); }
  function quitter() { clore(); G.etat = 'accueil'; emettre('quitter'); }

  /* ================= Commandes ================= */
  function tourner(dx, dy) { if (G.etat !== 'course' && G.etat !== 'decompte') return; var p = G.joueur; p.yaw -= dx; p.pitch = borne(p.pitch - dy, -1.35, 1.35); }
  function action(nom) {
    if (G.etat !== 'course') return; var p = G.joueur;
    if (nom === 'sauter') { if (p.accroupi) { if (peutLever()) p.accroupi = false; } else if (p.sol) { p.vy = J.saut; p.sol = false; p.glisse = 0; emettre('saut'); } }
    else if (nom === 'accroupir') {
      if (p.accroupi) { if (peutLever()) { p.accroupi = false; p.glisse = 0; } }
      else { p.accroupi = true; if (p.sprint && p.sol && p.vitesse > J.marche) { p.glisse = J.dureeGlissade; var v = Math.hypot(p.vx, p.vz) || 1; p.gx = p.vx / v; p.gz = p.vz / v; emettre('glisse'); } }
    }
    else if (nom === 'viser') p.viser = !p.viser;
    else if (nom === 'grenade') lancerGrenade();
    else if (nom === 'recharger') recharger();
    else if (nom === 'changer' || nom === 'arme1' || nom === 'arme2') { var m = nom === 'arme1' ? 0 : nom === 'arme2' ? 1 : 1 - p.main; if (m !== p.main) { p.main = m; p.recharge = 0; p.change = 0.42; p.viser = false; emettre('arme', p.sacs[m].id); } }
  }
  function peutLever() { return true; }

  function visee() {                                // position de l'œil et direction du regard
    var p = G.joueur, c = Math.cos(p.pitch); return { x: p.x, y: p.y + p.yeux, z: p.z, dx: -Math.sin(p.yaw) * c, dy: Math.sin(p.pitch), dz: -Math.cos(p.yaw) * c };
  }
  function lancerGrenade() {
    var p = G.joueur; if (p.grenades <= 0) { emettre('vide'); return; }
    p.grenades--; G.course.stats.grenades++; var v = visee();
    G.grenadesVol.push({ id: idEnt++, x: v.x, y: v.y - 0.1, z: v.z, vx: v.dx * 15 + p.vx * 0.5, vy: v.dy * 15 + 4.2, vz: v.dz * 15 + p.vz * 0.5, t: 1.7 }); emettre('grenade');
  }

  /* ================= Armes du joueur ================= */
  function recharger() {
    var p = G.joueur, s = p.sacs[p.main], a = C.armes[s.id]; if (p.recharge > 0 || p.change > 0 || s.mun >= a.chargeur || s.reserve === 0) return;
    p.recharge = p.rechargeMax = a.recharge / (G.effets.turbo > 0 ? 1.6 : 1); emettre('recharge', p.recharge);
  }
  function donnerArme(id, permanente) {
    var p = G.joueur, a = C.armes[id], s = { id: id, mun: a.chargeur, reserve: permanente ? -1 : a.chargeur * (C.chargeursAuSol - 1) }, k = permanente ? 0 : 1;
    if (!permanente && p.sacs[0].id === id) { p.sacs[0].mun = a.chargeur; p.main = 0; } else { p.sacs[k] = s; p.main = k; }
    p.recharge = 0; p.change = 0.45; emettre('arme', id);
  }
  function cibleSphere(v, r, corps, yaw, elargi, max) { // {t, critique} de la première sphère touchée par le regard
    var best = null, s = Math.sin(yaw), c = Math.cos(yaw), i, q;
    for (i = 0; i < corps.length; i++) {
      q = corps[i]; var ox = r.x + s * q[1] - v.x, oy = r.y + q[0] - v.y, oz = r.z + c * q[1] - v.z, t = ox * v.dx + oy * v.dy + oz * v.dz; if (t < 0.2 || t > max) continue;
      var d2 = ox * ox + oy * oy + oz * oz - t * t, R = q[2] + t * elargi * (q[3] ? 0.35 : 1); if (d2 > R * R) continue; t = Math.max(0.2, t - Math.sqrt(Math.max(0, q[2] * q[2] - d2))); if (!best || t < best.t - (q[3] ? 0.45 : 0) || (best.critique && t < best.t - 0.45)) best = { t: t, critique: !!q[3] };
    }
    return best;
  }
  function elargissement() { var m = G.entree.mode; return m === 'tactile' ? C.visee.aideTactile : m === 'manette' ? C.visee.aideManette : C.visee.aideSouris; }
  function toucher(v, max, elargi) {                // tous les ennemis et barils sur la ligne, triés
    var l = []; G.robots.forEach(function (r) { var h = cibleSphere(v, r, C.robots[r.type].corps, r.yaw, elargi, max); if (h) l.push({ r: r, t: h.t, critique: h.critique }); });
    if (G.boss && G.boss.pret) { var h = cibleSphere(v, G.boss, C.boss.corps, G.boss.yaw, elargi * 0.5, max); if (h) l.push({ r: G.boss, t: h.t, critique: h.critique }); }
    return l.sort(function (a, b) { return a.t - b.t; });
  }
  function tirArme() {
    var p = G.joueur, s = p.sacs[p.main], a = C.armes[s.id], n = a.plombs || 1, i, v0 = visee(), traces = [];
    var disp = a.disp * (p.vise > 0.7 ? (a.lunette ? 0.02 : 0.22) : 1) * (p.accroupi ? 0.7 : 1) * (1 + Math.min(1, p.vitesse / 6) * (p.vise > 0.7 ? 0.3 : 0.8)) * (p.sol ? 1 : 1.7) + p.chaleur * 0.012 * (p.vise > 0.7 ? 0.35 : 1); if (a.plombs) disp = Math.max(disp, a.disp * 0.6);
    s.mun--; p.attente = a.cadence * (G.effets.turbo > 0 ? 0.62 : 1);
    if (a.zone) {
      G.roquettes.push({ id: idEnt++, x: v0.x + v0.dx * 0.6, y: v0.y + v0.dy * 0.6 - 0.1, z: v0.z + v0.dz * 0.6, vx: v0.dx * a.vitesse, vy: v0.dy * a.vitesse, vz: v0.dz * a.vitesse, t: 3, a: a, id_: s.id });
    } else for (i = 0; i < n; i++) {
      var v = { x: v0.x, y: v0.y, z: v0.z }, an = Math.random() * 6.283, ec = Math.sqrt(Math.random()) * disp, cy = Math.cos(p.pitch + Math.sin(an) * ec), yw = p.yaw + Math.cos(an) * ec;
      v.dx = -Math.sin(yw) * cy; v.dy = Math.sin(p.pitch + Math.sin(an) * ec); v.dz = -Math.cos(yw) * cy;
      var mur = rayon(v.x, v.y, v.z, v.dx, v.dy, v.dz, a.portee || 90), axe = rayon.axe, boite = rayon.boite, l = toucher(v, mur, elargissement()), t = mur, k, touche = 0;
      for (k = 0; k < l.length; k++) { touche = 1; if (!a.perce) t = l[k].t; blesser(l[k].r, a.degats * G.equipement.degats * (l[k].critique ? G.equipement.tete : 1) * (a.plombs ? borne(1.35 - l[k].t / 24, 0.3, 1.1) : 1), l[k].critique, { x: v.x + v.dx * l[k].t, y: v.y + v.dy * l[k].t, z: v.z + v.dz * l[k].t }); if (!a.perce) break; }
      if ((!touche || a.perce) && mur < (a.portee || 90) - 0.01) { emettre('impact', { x: v.x + v.dx * mur, y: v.y + v.dy * mur, z: v.z + v.dz * mur, axe: axe, dx: v.dx, dy: v.dy, dz: v.dz, boite: axe >= 0 && axe !== 1 ? boite : null }); if (boite && boite.o && boite.o.type === 'baril' && axe !== -1 && pres(boite, v, mur)) blesserBaril(boite.o, a.degats); }
      traces.push({ x: v.x + v.dx * t, y: v.y + v.dy * t, z: v.z + v.dz * t });
    }
    p.pitch = borne(p.pitch + a.recul * (p.accroupi ? 0.6 : 1) * (p.vise > 0.7 ? 0.75 : 1), -1.35, 1.35); p.yaw += hasard(-1, 1) * a.recul * 0.45; p.chaleur = Math.min(1.2, p.chaleur + a.cadence * 1.1);
    emettre('tir', { arme: s.id, traces: traces });
    if (s.mun <= 0) finChargeur();
  }
  function pres(b, v, t) { var x = v.x + v.dx * t, z = v.z + v.dz * t; return x > b.x0 - 0.05 && x < b.x1 + 0.05 && z > b.z0 - 0.05 && z < b.z1 + 0.05; }
  function finChargeur() {
    var p = G.joueur, s = p.sacs[p.main]; if (s.reserve !== 0) { recharger(); return; }
    var id = p.sacs[0].id === 'pistolet' ? 'fusil' : 'pistolet'; p.sacs[1] = { id: id, mun: C.armes[id].chargeur, reserve: -1 }; p.main = 0; p.change = 0.45; p.viser = false; emettre('arme', p.sacs[0].id);
  }
  function majArme(dt) {
    var p = G.joueur, e = G.entree, s = p.sacs[p.main], a = C.armes[s.id], tir = e.tir, vis = (p.viser || e.viser) && p.recharge <= 0 && p.change <= 0 && !p.glisse;
    p.vise = borne(p.vise + (vis ? 6.5 : -8) * dt, 0, 1); p.chaleur = Math.max(0, p.chaleur - dt * (tir ? 0.4 : 2.5));
    var v = visee(), cible = null;
    if (e.mode !== 'souris') {                      // aide à la visée : suivre doucement la cible proche du viseur
      var best = 0.13, bt = null; G.robots.concat(G.boss && G.boss.pret ? [G.boss] : []).forEach(function (r) { var q = (r.boss ? C.boss : C.robots[r.type]).corps[r.boss ? 0 : 1], ox = r.x - v.x, oy = r.y + q[0] - v.y, oz = r.z - v.z, l = Math.hypot(ox, oy, oz), an = Math.acos(borne((ox * v.dx + oy * v.dy + oz * v.dz) / l, -1, 1)); if (an < best && l < 40 && voit(v.x, v.y, v.z, r.x, r.y + q[0], r.z)) { best = an; bt = [ox, oy, oz, l]; } });
      if (bt && (tir || p.vise > 0.3 || Math.hypot(e.x, e.y) > 0.2)) { var ty = Math.atan2(-bt[0], -bt[2]), dy = Math.atan2(Math.sin(ty - p.yaw), Math.cos(ty - p.yaw)), tp = Math.asin(borne(bt[1] / bt[3], -1, 1)), k = Math.min(1, C.visee.aimantation * dt * (tir ? 1.5 : 0.8)); p.yaw += dy * k; p.pitch += (tp - p.pitch) * k; }
    }
    if ((G.reticuleT = (G.reticuleT || 0) - dt) <= 0 || (e.mode === 'tactile' && DT.Save.data.reglages.tirAuto)) { G.reticuleT = 0.08; var mur = rayon(v.x, v.y, v.z, v.dx, v.dy, v.dz, a.portee || 80); G.surCible = toucher(v, mur, elargissement()).length > 0; }
    if (e.mode === 'tactile' && DT.Save.data.reglages.tirAuto && G.surCible) tir = true;
    if (p.change > 0) { p.change -= dt; return; }
    if (p.recharge > 0) { p.recharge -= dt; if (p.recharge <= 0) { p.recharge = 0; var m = a.chargeur - s.mun; if (s.reserve >= 0) { m = Math.min(m, s.reserve); s.reserve -= m; } s.mun += m; emettre('recharge-fin'); } return; }
    p.attente -= dt; if (p.attente > 0) { if (!tir) p.gachette = false; return; }
    if (!tir) { p.gachette = false; return; }
    if (a.semi && p.gachette && e.mode === 'souris') return;
    if (s.mun <= 0) { finChargeur(); return; }
    p.gachette = true; if (p.sprint) p.sprint = false; tirArme();
  }

  function exploser(x, y, z, rayonE, degats, source) {
    emettre('explosion', { x: x, y: y, z: z, rayon: rayonE });
    G.robots.slice().forEach(function (r) { var c = C.robots[r.type].corps[1], e = Math.hypot(r.x - x, r.y + c[0] - y, r.z - z); if (e < rayonE + 0.4) blesser(r, degats * (1 - 0.6 * Math.min(1, e / rayonE)), false, null, source === 'char'); });
    if (G.boss && G.boss.pret && Math.hypot(G.boss.x - x, G.boss.z - z) < rayonE + 1.5) blesser(G.boss, degats * 0.9, false, null, source === 'char');
    G.carte.barils.slice().forEach(function (b) { if (Math.hypot(b.x - x, b.z - z) < rayonE * 0.8) blesserBaril(b, 99); });
    if (source === 'baril') { var p = G.joueur, d = Math.hypot(p.x - x, p.z - z); if (d < rayonE * 0.7) subir(28 * (1 - d / rayonE), x, z); }
  }
  function blesserBaril(b, n) {
    if (b.vie <= 0) return; b.vie -= n; if (b.vie > 0) return; var c = G.carte; c.barils.splice(c.barils.indexOf(b), 1);
    c.box = c.box.filter(function (q) { return q.o !== b; }); var ch = c.champ; grille(c); c.champ = ch; emettre('baril', b); exploser(b.x, 0.6, b.z, C.baril.rayon, C.baril.degats, 'baril');
  }
  function blesser(r, degats, critique, pt, allie) {
    if (r.vie <= 0) return; degats = Math.max(1, Math.round(degats)); r.vie -= degats; r.touche = 0.12; r.alerte = 1;
    emettre('degats', { r: r, n: degats, critique: critique, pt: pt, allie: allie, mort: r.vie <= 0 });
    if (r.vie > 0) return; if (r.boss) { bossVaincu(); return; }
    var i = G.robots.indexOf(r), c = C.robots[r.type]; if (i < 0) return; G.robots.splice(i, 1);
    G.combo++; G.comboT = C.points.comboDuree; var pts = (c.points + (critique ? C.points.teteBonus : 0)) * multiplicateur(); G.course.score += pts; G.course.stats.robots++; if (critique && !allie) G.course.stats.tetes++;
    emettre('robot-detruit', { r: r, points: pts, critique: critique && !allie });
    for (i = 0; i < c.pieces; i++) objet('piece', r.x + hasard(-0.7, 0.7), r.z + hasard(-0.7, 0.7), 0.35);
    if (Math.random() < C.chanceBonus) poserBonus(r.x, r.z);
  }
  function multiplicateur() { return Math.min(C.points.comboMax, 1 + Math.floor(G.combo / C.points.comboPas)); }
  G.multiplicateur = multiplicateur;

  /* ================= Objets ================= */
  function objet(type, x, z, y, arme) { var o = { id: idEnt++, type: type, x: borne(x, -BORD + 1, BORD - 1), z: borne(z, -BORD + 1, BORD - 1), y: y, arme: arme, t: type === 'arme' || type === 'tresor' ? 1e9 : C.dureeObjet }; if (type !== 'tresor') { pousser(o, 0.5, 0); } G.objets.push(o); return o; }
  function poserArme(a) { objet('arme', a[0], a[1], 0.9, tirer(C.armesAuSol)); }
  function poserBonus(x, z) { var p = G.joueur, t = ['soin', 'bouclier', 'grenade', 'turbo', 'aimant', 'double', 'escouade']; if (p.vie < p.vieMax * 0.6) t.push('soin', 'soin', 'soin', 'soin'); if (p.grenades < 1) t.push('grenade', 'grenade'); objet(tirer(t), x, z, 0.75); }
  function majObjets(dt) {
    var p = G.joueur, l = G.objets, i, o, d, B = C.pieces, r = G.effets.aimant > 0 ? B.rayonAimant : B.rayon;
    for (i = l.length - 1; i >= 0; i--) {
      o = l[i]; if (!o) continue; o.t -= dt; if (o.t <= 0) { l.splice(i, 1); continue; } d = dist2(o, p);
      if (o.type === 'piece' && d < r) { var k = Math.min(1, dt * 14 / Math.max(0.5, d)); o.x += (p.x - o.x) * k; o.z += (p.z - o.z) * k; }
      if (d < (o.type === 'tresor' ? 2 : o.type === 'piece' ? 0.75 : 1.25) && p.y < 2.2) { l.splice(i, 1); if (o.type === 'tresor') { ouvrirTresor(); return; } ramasser(o); }
    }
    G.armeT += dt; if (G.armeT > C.delaiArmeAuSol) { G.armeT = 0; var a = G.carte.armes.filter(function (q) { return !G.objets.some(function (o) { return o.type === 'arme' && Math.hypot(o.x - q[0], o.z - q[1]) < 2; }) && Math.hypot(p.x - q[0], p.z - q[1]) > 5; }); if (a.length > 1) poserArme(tirer(a)); }
  }
  function ramasser(o) {
    var p = G.joueur, B = C.bonus[o.type]; if (o.type === 'piece') { G.course.stats.pieces += C.pieces.valeur * (G.effets.double > 0 ? 2 : 1); G.course.score += 5; emettre('piece', o); return; }
    if (o.type === 'arme') { G.course.stats.armes++; donnerArme(o.arme, false); emettre('bonus', { type: 'arme', nom: C.armes[o.arme].nom, couleur: C.armes[o.arme].couleur }); return; }
    if (o.type === 'soin') p.vie = Math.min(p.vieMax, p.vie + B.gain); else if (o.type === 'bouclier') p.bouclier = p.bouclierMax; else if (o.type === 'grenade') p.grenades = Math.min(J.grenadesMax, p.grenades + 2); else G.effets[o.type] = B.duree * G.equipement.bonus;
    emettre('bonus', { type: o.type, nom: B.nom, couleur: B.couleur });
  }

  /* ================= Mise à jour ================= */
  function maj(dt) {
    if (G.etat === 'decompte') { var av = Math.ceil(G.decompte); G.decompte -= dt; var ap = Math.ceil(G.decompte); if (G.decompte <= 0) { G.etat = 'course'; emettre('decompte', 0); } else if (ap !== av) emettre('decompte', ap); return; }
    if (G.etat !== 'course') return;
    G.temps += dt; majJoueur(dt);
    if ((G.champT -= dt) <= 0) { G.champT = 0.3; calculChamp(); }
    if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
    Object.keys(G.effets).forEach(function (k) { G.effets[k] -= dt; if (G.effets[k] <= 0) delete G.effets[k]; });
    var suite = [majArme, majRobots, majTirs, majGrenades, majAllies, majPhase, majObjets], i, niv = G.niveau; for (i = 0; i < suite.length; i++) { suite[i](dt); if (G.etat !== 'course' || G.niveau !== niv) return; }
    G.sauveT += dt; if (G.sauveT > C.sauvegardeAuto) { G.sauveT = 0; verser(); }
  }
  function majJoueur(dt) {
    var p = G.joueur, e = G.entree, l = Math.hypot(e.x, e.y), ex = e.x, ey = e.y, s = Math.sin(p.yaw), c = Math.cos(p.yaw), v, ax = p.x, az = p.z; if (l > 1) { ex /= l; ey /= l; l = 1; }
    p.sprint = p.sol && !p.accroupi && p.vise < 0.3 && p.recharge <= 0 && !e.tir && ey > 0.6 && (e.sprint || (e.mode === 'tactile' && ey > 0.93));
    v = p.accroupi ? J.accroupi : p.sprint ? J.sprint : J.marche * (p.vise > 0.5 ? 0.6 : 1);
    var wx = (c * ex - s * ey) * v, wz = (-s * ex - c * ey) * v, k = Math.min(1, dt * (p.sol ? 12 : 3));
    if (p.glisse > 0) { p.glisse -= dt; var q = J.accroupi + (J.glissade - J.accroupi) * Math.max(0, p.glisse / J.dureeGlissade); wx = p.gx * q; wz = p.gz * q; k = 1; if (p.glisse <= 0) p.glisse = 0; }
    p.vx += (wx - p.vx) * k; p.vz += (wz - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; pousser(p, J.rayon, p.y);
    if (G.boss) { var bx = p.x - G.boss.x, bz = p.z - G.boss.z, bd = Math.hypot(bx, bz); if (bd < 2.6) { bd = bd || 1; p.x = G.boss.x + (bx / bd || 1) * 2.6; p.z = G.boss.z + bz / bd * 2.6; pousser(p, J.rayon, p.y); } }
    var h = appui(p.x, p.z, p.y); if (!p.sol || p.y > h + 0.01) { p.vy -= J.gravite * dt; p.y += p.vy * dt; p.sol = false; if (p.y <= h && p.vy <= 0) { p.y = h; if (p.vy < -3) emettre('atterrit'); p.vy = 0; p.sol = true; } } else if (h > p.y) p.y = h;
    var d = Math.hypot(p.x - ax, p.z - az); p.vitesse = d / dt; G.course.stats.metres += d;
    p.yeux += ((p.accroupi ? J.yeuxAccroupi : J.yeux) - p.yeux) * Math.min(1, dt * 11);
    if (p.inv > 0) p.inv -= dt; p.calme += dt; if (p.calme > J.delaiRegenBouclier) p.bouclier = Math.min(p.bouclierMax, p.bouclier + J.regenBouclier * dt); if (p.calme > J.delaiRegenVie && p.vie < p.vieMax * J.regenVieMax) p.vie = Math.min(p.vieMax * J.regenVieMax, p.vie + J.regenVie * dt);
    if (G.equipement.soin) p.vie = Math.min(p.vieMax, p.vie + G.equipement.soin * dt);
  }
  function subir(n, x, z) { var p = G.joueur; if (p.inv > 0 || G.etat !== 'course') return; p.calme = 0; var b = Math.min(p.bouclier, n); p.bouclier -= b; p.vie -= n - b; emettre('blesse', { n: n, bouclier: b >= n, x: x, z: z }); if (p.vie <= 0) { p.vie = 0; tomber(); } }

  function creerRobot(type) {
    var p = G.joueur, a = G.carte.apparitions.slice().sort(function (u, v) { return score(u) - score(v); }); function score(q) { var d = dist2(q, p); return (d < 16 ? 200 : 0) + (voit(q.x, 1.4, q.z, p.x, p.y + 1.5, p.z) ? 30 : 0) + d * 0.3 + Math.random() * 34; }
    var s = a[0], c = C.robots[type], v = Math.round(c.vie * G.mondeActuel().multVie * (1 + 0.9 * Math.floor(G.niveau / C.mondes.length)));
    var r = { id: idEnt++, type: type, x: s.x + hasard(-1, 1), z: s.z + hasard(-1, 1), y: c.vol || 0, yaw: Math.atan2(p.x - s.x, p.z - s.z), vie: v, vieMax: v, tir: hasard(1, 2.2), rafale: 0, t: hasard(0, 6), touche: 0, vitesse: 0, cote: Math.random() < 0.5 ? 1 : -1, coteT: hasard(1, 3), voit: false, vueT: Math.random() * 0.3 };
    pousser(r, c.rayon, 0); G.robots.push(r); emettre('apparition', r); return r;
  }
  function typeRobot() { var n = G.niveau + G.vague * 0.35, q = Math.random(); if (q < 0.3) return 'araignee'; if (q < 0.3 + Math.min(0.2, 0.05 + n * 0.05)) return 'drone'; if (q > 1 - Math.min(0.2, 0.02 + n * 0.045)) return 'lourd'; return 'humanoide'; }

  function majRobots(dt) {
    var p = G.joueur, l = G.robots, i, r, c, d, dir, vx, vz, v, j, o, cible = p.y + (p.accroupi ? 0.75 : 1.3);
    for (i = l.length - 1; i >= 0; i--) {
      r = l[i]; if (!r) continue; c = C.robots[r.type]; d = dist2(r, p) || 0.01; r.t += dt; if (r.touche > 0) r.touche -= dt; if (r.feu > 0) r.feu -= dt;
      if ((r.vueT -= dt) <= 0) { r.vueT = 0.2; r.voit = d < (c.portee || 40) && voit(r.x, r.y + (c.canon || 0.6), r.z, p.x, cible, p.z); }
      vx = vz = 0; if ((r.coteT -= dt) <= 0) { r.coteT = hasard(1.2, 3); r.cote = -r.cote; }
      var ux = (p.x - r.x) / d, uz = (p.z - r.z) / d;
      if (c.vol) { if (d > c.garde + 3) { vx = ux; vz = uz; } else if (d < c.garde - 2) { vx = -ux; vz = -uz; } vx += -uz * r.cote * 0.7; vz += ux * r.cote * 0.7; r.y = c.vol + Math.sin(r.t * 1.7) * 0.5 - (r.voit ? 1.1 : 0) * 0; }
      else if (r.voit && c.garde && d < c.garde * 1.9) { if (d < c.garde * 0.6) { dir = direction(r.x, r.z, -1); if (dir) { vx = dir[0]; vz = dir[1]; } } else { vx = -uz * r.cote * 0.75; vz = ux * r.cote * 0.75; } if (r.rafale > 0) vx = vz = 0; }
      else if (d > (c.melee ? 1.35 : 2)) { if (d < 3 && r.voit) { vx = ux; vz = uz; } else { dir = direction(r.x, r.z, 1); if (dir) { vx = dir[0]; vz = dir[1]; } else { vx = ux; vz = uz; } } }
      for (j = 0; j < l.length; j++) { o = l[j]; if (o === r) continue; var ex = r.x - o.x, ez = r.z - o.z, ed = ex * ex + ez * ez; if (ed < 2.2 && ed > 1e-4) { ed = Math.sqrt(ed); vx += ex / ed * (1.5 - ed) * 0.9; vz += ez / ed * (1.5 - ed) * 0.9; } }
      v = Math.hypot(vx, vz); if (v > 1) { vx /= v; vz /= v; } var k = Math.min(1, dt * 7); r.vx = (r.vx || 0) + (vx * c.vitesse - (r.vx || 0)) * k; r.vz = (r.vz || 0) + (vz * c.vitesse - (r.vz || 0)) * k; r.x += r.vx * dt; r.z += r.vz * dt; if (c.vol) { r.x = borne(r.x, -BORD, BORD); r.z = borne(r.z, -BORD, BORD); } else pousser(r, Math.min(0.46, c.rayon * 0.8), 0);
      // Secours : un robot coincé hors de vue repart d'un point d'apparition
      if (r.voit || Math.hypot(r.x - (r.px || 0), r.z - (r.pz || 0)) > 1.2) { r.px = r.x; r.pz = r.z; r.fixe = 0; } else if ((r.fixe = (r.fixe || 0) + dt) > 5 && d > 6) { var ap = tirer(G.carte.apparitions); r.x = ap.x; r.z = ap.z; r.fixe = 0; }
      r.vitesse = Math.hypot(r.vx, r.vz); var but = r.voit || r.vitesse < 0.4 ? Math.atan2(ux, uz) : Math.atan2(r.vx, r.vz), da = Math.atan2(Math.sin(but - r.yaw), Math.cos(but - r.yaw)); r.yaw += da * Math.min(1, dt * 8);
      if (c.melee) { r.tir -= dt; if (d < 1.6 && p.y < 1.3) { if (r.tir <= 0) { r.tir = c.attaque; r.bond = 0.25; emettre('morsure', r); subir(c.melee, r.x, r.z); if (G.etat !== 'course') return; } } else if (r.tir < 0.25) r.tir = 0.25; if (r.bond > 0) r.bond -= dt; continue; }
      if (!r.voit) { r.tir = Math.max(r.tir, 0.45); r.rafale = 0; continue; }
      r.tir -= dt; if (r.tir > 0) continue;
      if (r.rafale <= 0) r.rafale = c.rafale; r.rafale--; r.tir = r.rafale > 0 ? 0.15 : c.tir * hasard(0.8, 1.35) / (1 + G.niveau * 0.05);
      var s = Math.sin(r.yaw), co = Math.cos(r.yaw), a = r.type === 'lourd' ? 0.95 : r.type === 'humanoide' ? 0.75 : 0.4, lat = r.type === 'lourd' ? 0.98 * (r.rafale % 2 ? 1 : -1) : r.type === 'humanoide' ? 0.22 : 0;
      nouveauTir(r.x + s * a + co * lat, r.y + c.canon, r.z + co * a - s * lat, C.tirs.vitesse, c.degats, C.tirs.imprecision, r.type === 'lourd' ? 'gros' : 'normal'); r.feu = 0.09; emettre('tir-robot', r);
    }
  }
  function nouveauTir(x, y, z, v, degats, imp, type) {
    var p = G.joueur, tx = p.x, ty = p.y + (p.accroupi ? 0.75 : 1.3), tz = p.z, d = Math.hypot(tx - x, tz - z), t = d / v * 0.45; tx += p.vx * t; tz += p.vz * t;
    var dx = tx - x + hasard(-1, 1) * imp * d, dy = ty - y + hasard(-0.6, 0.6) * imp * d, dz = tz - z + hasard(-1, 1) * imp * d, l = Math.hypot(dx, dy, dz) || 1;
    G.tirs.push({ id: idEnt++, x: x, y: y, z: z, vx: dx / l * v, vy: dy / l * v, vz: dz / l * v, v: v, degats: degats, type: type, t: 4 });
  }
  function majTirs(dt) {
    var p = G.joueur, l = G.tirs, i, t, h = p.accroupi ? J.hauteurAccroupi : J.hauteur, m, d;
    for (i = l.length - 1; i >= 0; i--) {
      t = l[i]; if (!t) continue; t.t -= dt; m = t.v * dt; d = rayon(t.x, t.y, t.z, t.vx / t.v, t.vy / t.v, t.vz / t.v, m);
      if (d < m) { emettre('impact', { x: t.x + t.vx / t.v * d, y: t.y + t.vy / t.v * d, z: t.z + t.vz / t.v * d, axe: rayon.axe, dx: t.vx / t.v, dy: t.vy / t.v, dz: t.vz / t.v, ennemi: true }); l.splice(i, 1); continue; }
      t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; if (t.t <= 0 || Math.abs(t.x) > 60 || Math.abs(t.z) > 60) { l.splice(i, 1); continue; }
      d = Math.hypot(t.x - p.x, t.z - p.z); if (d < 0.5 && t.y > p.y && t.y < p.y + h + 0.1) { l.splice(i, 1); subir(t.degats, t.x - t.vx, t.z - t.vz); if (G.etat !== 'course') return; } else if (d < 1.6 && !t.siffle) { t.siffle = true; emettre('siffle'); }
    }
    l = G.roquettes; for (i = l.length - 1; i >= 0; i--) {
      t = l[i]; if (!t) continue; t.t -= dt; m = t.a.vitesse * dt; var v = { x: t.x, y: t.y, z: t.z, dx: t.vx / t.a.vitesse, dy: t.vy / t.a.vitesse, dz: t.vz / t.a.vitesse }; d = rayon(v.x, v.y, v.z, v.dx, v.dy, v.dz, m); var c = toucher(v, Math.max(d, 0.7), 0.01)[0];
      if (c && c.t < d) d = c.t; else if (d >= m && t.t > 0) { t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; continue; }
      l.splice(i, 1); d = Math.max(0, d - 0.1); exploser(t.x + v.dx * d, Math.max(0.1, t.y + v.dy * d), t.z + v.dz * d, t.a.zone, t.a.degats * G.equipement.degats); 
    }
  }
  function majGrenades(dt) {
    var l = G.grenadesVol, i, g, d, v; for (i = l.length - 1; i >= 0; i--) {
      g = l[i]; g.t -= dt; g.vy -= 14 * dt; v = Math.hypot(g.vx, g.vy, g.vz) || 1; d = rayon(g.x, g.y, g.z, g.vx / v, g.vy / v, g.vz / v, v * dt + 0.08);
      if (d < v * dt + 0.08) { var ax = rayon.axe; if (ax === 0) g.vx *= -0.4; else if (ax === 2) g.vz *= -0.4; else { g.vy = Math.abs(g.vy) * 0.38; g.vx *= 0.62; g.vz *= 0.62; } if (v > 3) emettre('rebond', g); } else { g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; }
      if (g.y < 0.08) { g.y = 0.08; if (g.vy < 0) g.vy = -g.vy * 0.35; } if (g.t <= 0) { l.splice(i, 1); exploser(g.x, g.y + 0.3, g.z, J.rayonGrenade, J.degatsGrenade * G.equipement.degats); }
    }
  }
  function majAllies(dt) {
    var p = G.joueur, A = C.allies, renfort = G.effets.escouade > 0;
    G.allies.forEach(function (a) {
      a.t += dt; if (a.feu > 0) a.feu -= dt; var d = dist2(a, p), vx = 0, vz = 0, dir, best = null, bd = A.portee; a.tir -= dt;
      G.robots.concat(G.boss && G.boss.pret ? [G.boss] : []).forEach(function (r) { var q = dist2(r, a); if (q < bd) { bd = q; best = r; } });
      if (d > 8 || (a.bouge && d > 4.5)) { a.bouge = true; dir = direction(a.x, a.z, 1); if (dir) { vx = dir[0] * 4.6; vz = dir[1] * 4.6; } } else { a.bouge = false; if (d < 2) { var q = d || 1; vx = (a.x - p.x) / q * 2.5 + 0.1; vz = (a.z - p.z) / q * 2.5; } }
      a.x += vx * dt; a.z += vz * dt; pousser(a, 0.4, 0); var o = G.allies[0] === a ? G.allies[1] : G.allies[0]; if (o && dist2(a, o) < 1.2) { a.x += a.cote * dt * 2; pousser(a, 0.4, 0); }
      a.vitesse += (Math.hypot(vx, vz) - a.vitesse) * Math.min(1, dt * 8); var but = best ? Math.atan2(-(best.x - a.x), -(best.z - a.z)) : a.vitesse > 0.5 ? Math.atan2(-vx, -vz) : a.yaw; a.yaw += Math.atan2(Math.sin(but - a.yaw), Math.cos(but - a.yaw)) * Math.min(1, dt * 7);
      if (!best || a.tir > 0) return; var c = (best.boss ? C.boss.corps[2] : C.robots[best.type].corps[1])[0];
      a.balles = (a.balles || 0) + 1; a.tir = a.balles % 5 ? A.cadence : hasard(0.6, 1.3); if (!voit(a.x, 1.45, a.z, best.x, best.y + c, best.z)) { a.tir = 0.5; return; }
      a.feu = 0.06; var ok = Math.random() < A.precision; emettre('tir-allie', { a: a, x: best.x + (ok ? 0 : hasard(-1, 1)), y: best.y + c + (ok ? 0 : hasard(-0.5, 0.8)), z: best.z + (ok ? 0 : hasard(-1, 1)) }); if (ok) blesser(best, A.degats * (renfort ? 3 : 1), false, { x: best.x, y: best.y + c, z: best.z }, true);
    });
    var t = G.carte.char; if (!t) return; G.charT -= dt; var cb = null, m = 40; G.robots.concat(G.boss && G.boss.pret ? [G.boss] : []).forEach(function (r) { if (r.type === 'drone') return; var q = dist2(r, t); if (q < m && q > 7) { m = q; cb = r; } }); t.cible = cb ? Math.atan2(cb.x - t.x, cb.z - t.z) : null;
    if (cb && G.charT <= 0) { G.charT = C.char.cadence; emettre('tir-char', { char: t, x: cb.x, z: cb.z }); exploser(cb.x, 0.6, cb.z, C.char.rayon, C.char.degats, 'char'); }
  }

  /* ================= Vagues, boss et trésor ================= */
  function majPhase(dt) {
    var M = G.mondeActuel(), i, f, p = G.joueur;
    if (G.phase === 'repit') { G.repit -= dt; if (G.repit <= 0) { if (G.vague >= M.vagues.length) arriveeBoss(); else { G.vague++; G.phase = 'vague'; G.aCreer = M.vagues[G.vague - 1] + 2 * Math.floor(G.niveau / C.mondes.length); G.creeT = 0; emettre('vague', { n: G.vague, sur: M.vagues.length }); } } }
    else if (G.phase === 'vague') { G.creeT -= dt; if (G.aCreer > 0 && G.robots.length < M.ensemble && G.creeT <= 0) { G.aCreer--; G.creeT = hasard(0.5, 1.4); creerRobot(typeRobot()); } if (!G.aCreer && !G.robots.length) { G.phase = 'repit'; G.repit = 4.5; emettre('vague-finie', { n: G.vague, sur: M.vagues.length }); } }
    if (G.boss) majBoss(dt); if (G.etat !== 'course') return;
    for (i = G.frappes.length - 1; i >= 0; i--) { f = G.frappes[i]; f.t -= dt; if (f.t > 0) continue; G.frappes.splice(i, 1); emettre('explosion', { x: f.x, y: 0.4, z: f.z, rayon: 4 }); var d = Math.hypot(p.x - f.x, p.z - f.z); if (d < C.boss.rayonMissile) { subir(C.boss.degatsMissile, f.x, f.z); if (G.etat !== 'course') return; } }
    for (i = G.ondes.length - 1; i >= 0; i--) { f = G.ondes[i]; var r0 = f.r; f.r += 13 * dt; d = Math.hypot(p.x - f.x, p.z - f.z); if (!f.touche && d >= r0 - 0.3 && d < f.r + 0.3 && p.y < 0.45) { f.touche = true; subir(C.boss.degatsOnde, f.x, f.z); if (G.etat !== 'course') return; } if (f.r > 34) G.ondes.splice(i, 1); }
  }
  function arriveeBoss() {
    var B = G.mondeActuel().boss, v = Math.round(B.vie * (1 + 0.9 * Math.floor(G.niveau / C.mondes.length))), p = G.joueur; G.phase = 'boss';
    if (Math.hypot(p.x, p.z) < 6) { var a = Math.atan2(p.x, p.z || 1); p.x = Math.sin(a) * 6; p.z = Math.cos(a) * 6; }
    G.boss = { boss: true, id: idEnt++, nom: B.nom, vie: v, vieMax: v, x: 0, y: 30, z: 0, yaw: Math.atan2(p.x, p.z), t: 0, touche: 0, pret: false, attente: 0.8, file: [], vitesse: 0 }; emettre('boss', G.boss);
  }
  function majBoss(dt) {
    var b = G.boss, B = C.boss, p = G.joueur, i, a, d = dist2(b, p) || 1; b.t += dt; if (b.touche > 0) b.touche -= dt; if (b.feu > 0) b.feu -= dt;
    if (!b.pret) { b.y = Math.max(0, 30 * (1 - Math.pow(Math.min(1, b.t / 0.9), 2))); if (!b.y && !b.pose) { b.pose = true; emettre('boss-pose', b); } if (b.t > B.arrivee) b.pret = true; return; }
    var but = Math.atan2(p.x - b.x, p.z - b.z); b.yaw += Math.atan2(Math.sin(but - b.yaw), Math.cos(but - b.yaw)) * Math.min(1, dt * 2.6);
    var tx = p.x, tz = p.z, l = Math.hypot(tx, tz), v = 0; if (l > B.zone) { tx *= B.zone / l; tz *= B.zone / l; } var mx = tx - b.x, mz = tz - b.z, ml = Math.hypot(mx, mz); if (ml > 0.6 && d > 7) { v = B.vitesse; b.x += mx / ml * v * dt; b.z += mz / ml * v * dt; } b.vitesse += (v - b.vitesse) * Math.min(1, dt * 5);
    for (i = b.file.length - 1; i >= 0; i--) { a = b.file[i]; a.t -= dt; if (a.t <= 0) { b.file.splice(i, 1); a.f(); if (G.boss !== b) return; } }
    b.attente -= dt; if (b.attente > 0) return;
    var furie = b.vie < b.vieMax * 0.4, liste = ['rafale', 'rafale', 'missiles', 'onde'], c, dur; if (G.robots.length < 3) liste.push('renfort'); do { c = tirer(liste); } while (c === b.derniere); b.derniere = c;
    if (c === 'rafale') { var n = furie ? 12 : 8; for (i = 0; i < n; i++) (function (k) { b.file.push({ t: 0.5 + k * 0.13, f: function () { var s = Math.sin(b.yaw), co = Math.cos(b.yaw), q = (k % 2 ? 1 : -1) * 2.06; nouveauTir(b.x + s * 2.3 + co * q, 3.05, b.z + co * 2.3 - s * q, C.tirs.vitesseBoss, B.degatsTir, 0.07, 'boss'); b.feu = 0.1; b.canon = k % 2; emettre('tir-boss', b); } }); })(i); dur = 0.5 + n * 0.13; }
    else if (c === 'missiles') { n = furie ? 6 : 4; emettre('alerte', 'missiles'); for (i = 0; i < n; i++) (function (k) { b.file.push({ t: k * 0.42, f: function () { G.frappes.push({ x: borne(p.x + p.vx * 0.5 + hasard(-1, 1) * k * 0.4, -BORD, BORD), z: borne(p.z + p.vz * 0.5 + hasard(-1, 1) * k * 0.4, -BORD, BORD), t: 1.35, duree: 1.35 }); emettre('missile', b); } }); })(i); dur = n * 0.42 + 0.9; }
    else if (c === 'onde') { emettre('alerte', 'onde'); b.charge = 0.9; b.file.push({ t: 0.9, f: function () { G.ondes.push({ id: idEnt++, x: b.x, z: b.z, r: 2 }); emettre('onde', b); } }); dur = 1.7; }
    else { for (i = 0; i < 2 + Math.min(2, G.niveau); i++) creerRobot('araignee'); dur = 1; }
    b.attente = dur + B.pause * (furie ? 0.65 : 1);
  }
  function bossVaincu() {
    var b = G.boss; G.boss = null; G.phase = 'tresor'; G.tirs = []; G.frappes = []; G.ondes = []; G.course.stats.boss++; G.course.score += 1000 * (G.niveau + 1);
    G.robots.slice().forEach(function (r) { blesser(r, 99999, false, null, true); }); objet('tresor', b.x, b.z, 0, G.mondeActuel().tresor); emettre('boss-vaincu', b);
  }
  function ouvrirTresor() {
    var arme = G.mondeActuel().tresor, neuve = DT.Save.data.armes.indexOf(arme) < 0 && G.course.tresors.indexOf(arme) < 0;
    G.course.stats.pieces += C.pieces.tresor * (G.effets.double > 0 ? 2 : 1); G.course.stats.armes++; if (G.course.tresors.indexOf(arme) < 0) G.course.tresors.push(arme);
    donnerArme(arme, true); emettre('tresor', { arme: arme, neuve: neuve });
    G.niveau++; G.course.monde = G.niveau; G.course.mondeMax = Math.max(G.course.mondeMax, Math.min(G.niveau, C.mondes.length - 1)); G.joueur.vie = Math.min(G.joueur.vieMax, G.joueur.vie + 50); G.joueur.grenades = Math.min(J.grenadesMax, G.joueur.grenades + 2);
    DT.Save.data.monde = Math.min(G.niveau, C.mondes.length - 1);   // la prochaine partie repart du monde atteint
    verser(); entrerMonde(false);
  }
})();
