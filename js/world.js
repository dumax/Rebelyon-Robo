/* world.js : rendu 3D à la première personne. Lit l'état de Game, ne modifie jamais les règles. */
(function () {
  'use strict';
  var DT = window.DT, T = window.THREE, C = DT.Config, G = DT.Game, MD = DT.Models, FX = DT.Effets;
  if (!T) return;
  var W = DT.World = { pret: false, lunette: false }, scene, cam, rendu, soleil, hemi, ciel, eclairL, scV, camV, eclairV, flashV, porte;
  var temps = 0, secousse = 0, ralenti = 0, dpr = 1, mesure = { n: 0, t: 0 }, ombres = true, themeI = -1, largeur = 1, hauteur = 1, img = 0, chute = 0, fondu = 0;
  var v3 = new T.Vector3(), v4 = new T.Vector3(), v5 = new T.Vector3(), m4 = new T.Matrix4(), q4 = new T.Quaternion(), q5 = new T.Quaternion(), e3 = new T.Euler(0, 0, 0, 'YXZ'), c3 = new T.Color(), AXE = new T.Vector3(0, 0, 1), HAUT = new T.Vector3(0, 1, 0);
  var cielTex = {}, terrains = {}, terrain = null, barils = {}, bossM = {}, bossVu = null, tourelle = null, helico = null, vitrine = null;

  /* ================= Particules : un nuage de points par mode de fusion ================= */
  function Nuage(max, additif) {
    this.max = max; this.l = []; this.flash = [];
    var g = new T.BufferGeometry(); this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.s = new Float32Array(max * 2);
    g.setAttribute('position', new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('teinte', new T.BufferAttribute(this.c, 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('taille', new T.BufferAttribute(this.s, 2).setUsage(T.DynamicDrawUsage));
    this.mat = new T.ShaderMaterial({
      uniforms: { h: { value: 800 }, tex: { value: W.texB || (W.texB = MD.texBouffee()) } }, transparent: true, depthWrite: false, blending: additif ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: 'attribute vec4 teinte;attribute vec2 taille;varying vec4 vC;varying float vR;uniform float h;void main(){vC=teinte;vR=taille.y;vec4 p=modelViewMatrix*vec4(position,1.);vC.a*=smoothstep(' + (additif ? '.15,.6' : '.8,4.') + ',-p.z);gl_Position=projectionMatrix*p;gl_PointSize=min(taille.x*h/-p.z,700.);}',
      fragmentShader: additif ? 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),1.7);if(a<.01)discard;gl_FragColor=vec4(vC.rgb,vC.a*a);}'
        : 'varying vec4 vC;varying float vR;uniform sampler2D tex;void main(){vec2 u=gl_PointCoord-.5;float c=cos(vR),s=sin(vR);u=mat2(c,-s,s,c)*u;if(dot(u,u)>.25)discard;vec4 t=texture2D(tex,u+.5);float a=t.a*vC.a;if(a<.01)discard;gl_FragColor=vec4(vC.rgb*t.rgb,a);}'
    });
    this.m = new T.Points(g, this.mat); this.m.frustumCulled = false; this.m.renderOrder = additif ? 5 : 4; scene.add(this.m);
  }
  Nuage.prototype = {
    ajoute: function (o) { if (this.l.length >= this.max - 60) this.l.shift(); o.r = Math.random() * 6.3; o.vr = (Math.random() - 0.5) * 0.7; this.l.push(o); },
    eclat: function (x, y, z, taille, coul, a) { if (this.flash.length < 60) this.flash.push([x, y, z, taille, coul, a === undefined ? 1 : a]); },
    maj: function (dt) {
      var l = this.l, n = 0, i, o, k;
      for (i = l.length - 1; i >= 0; i--) { o = l[i]; o.t += dt; if (o.t >= o.d) { l.splice(i, 1); continue; } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.r += o.vr * dt; o.vy -= (o.g || 0) * dt; k = Math.max(0, 1 - (o.f || 0) * dt); o.vx *= k; o.vy *= k; o.vz *= k; if (o.g && o.y < 0.03) { o.y = 0.03; o.vy *= -0.4; } }
      for (i = 0; i < l.length && n < this.max; i++, n++) { o = l[i]; k = o.t / o.d; this.pose(n, o.x, o.y, o.z, o.s * (1 + (o.e || 0) * k), o.c, o.a * (o.m ? Math.min(1, k * 7) : 1) * (1 - k), o.r); }
      for (i = 0; i < this.flash.length && n < this.max; i++, n++) { o = this.flash[i]; this.pose(n, o[0], o[1], o[2], o[3], o[4], o[5], 0); }
      this.flash.length = 0;
      var a = this.m.geometry.attributes; a.position.needsUpdate = a.teinte.needsUpdate = a.taille.needsUpdate = true; this.m.geometry.setDrawRange(0, n);
    },
    pose: function (n, x, y, z, s, c, a, r) { this.p[n * 3] = x; this.p[n * 3 + 1] = y; this.p[n * 3 + 2] = z; this.c[n * 4] = c[0]; this.c[n * 4 + 1] = c[1]; this.c[n * 4 + 2] = c[2]; this.c[n * 4 + 3] = a; this.s[n * 2] = s; this.s[n * 2 + 1] = r; }
  };
  var feu, fumee, teintes = {};
  function rvb(h) { if (!teintes[h]) { c3.set(h); c3.convertLinearToSRGB(); teintes[h] = [c3.r, c3.g, c3.b]; } return teintes[h]; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function etincelles(x, y, z, n, coul, v, taille) { var c = rvb(coul); for (var i = 0; i < n; i++) feu.ajoute({ x: x, y: y, z: z, vx: rnd(-v, v), vy: rnd(0, v), vz: rnd(-v, v), g: 14, f: 1, t: 0, d: rnd(0.25, 0.7), s: rnd(0.5, 1) * (taille || 0.14), c: c, a: 1 }); }
  function boum(x, y, z, r) {
    var i, k = r / 5;
    for (i = 0; i < 16; i++) feu.ajoute({ x: x + rnd(-1, 1) * k, y: y + rnd(0, 1) * k, z: z + rnd(-1, 1) * k, vx: rnd(-4, 4) * k, vy: rnd(1, 6) * k, vz: rnd(-4, 4) * k, f: 2.5, t: 0, d: rnd(0.25, 0.6), s: rnd(1.6, 3) * k, e: 0.8, c: rvb(['#ff7a1a', '#ffb52e', '#ff4d12'][i % 3]), a: 0.7 });
    for (i = 0; i < 9; i++) fumee.ajoute({ x: x + rnd(-1, 1) * k, y: y + rnd(0, 1.2) * k, z: z + rnd(-1, 1) * k, vx: rnd(-3, 3) * k, vy: rnd(1, 5) * k, vz: rnd(-3, 3) * k, f: 2, t: 0, d: rnd(0.3, 0.7), s: rnd(2, 3.4) * k, e: 0.7, c: rvb(['#ff8a2a', '#ffc04a', '#e0561a'][i % 3]), a: 0.95 });
    for (i = 0; i < 14; i++) fumee.ajoute({ x: x + rnd(-1, 1) * k, y: y + rnd(0.3, 1.6) * k, z: z + rnd(-1, 1) * k, vx: rnd(-2, 2) * k, vy: rnd(1, 4) * k, vz: rnd(-2, 2) * k, f: 1.2, t: 0, d: rnd(1, 2.4), s: rnd(2, 3.6) * k, e: 1.5, c: rvb(['#2a2624', '#3b3531', '#564c43'][i % 3]), a: 0.75, m: 1 });
    etincelles(x, y + 0.3, z, 22, '#ffcf6a', 9 * Math.sqrt(k)); feu.ajoute({ x: x, y: y + 0.6, z: z, vx: 0, vy: 0, vz: 0, t: 0, d: 0.16, s: 9 * k, c: rvb('#ffe3b0'), a: 0.9 });
    var d = cam.position.distanceTo(v3.set(x, y, z)); secousse = Math.max(secousse, Math.min(0.9, k * 6 / (d + 3)));
  }

  /* ================= Mise en place ================= */
  W.init = function (canvas) {
    W.rendu = rendu = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    rendu.outputEncoding = T.sRGBEncoding; rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.05; rendu.autoClear = false;
    rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFSoftShadowMap; rendu.shadowMap.autoUpdate = false;
    scene = new T.Scene(); scene.fog = new T.Fog('#888888', 25, 100);
    cam = new T.PerspectiveCamera(60, 1, 0.08, 500); cam.rotation.order = 'YXZ'; scene.add(cam);
    hemi = new T.HemisphereLight('#cfe0f5', '#6d5a48', 0.6); scene.add(hemi);
    soleil = new T.DirectionalLight('#ffffff', 2); soleil.castShadow = true; soleil.shadow.mapSize.set(C.rendu.ombres, C.rendu.ombres);
    var s = soleil.shadow.camera; s.left = s.bottom = -27; s.right = s.top = 27; s.near = 1; s.far = 110; soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.035; scene.add(soleil, soleil.target);
    eclairL = new T.PointLight('#ffc36a', 0, 14, 2); scene.add(eclairL);
    // Arme en main : dessinée par-dessus, dans sa propre scène (elle ne traverse jamais les murs)
    scV = new T.Scene(); camV = new T.PerspectiveCamera(48, 1, 0.01, 10); scV.add(camV); porte = new T.Group(); scV.add(porte);
    scV.hemi = new T.HemisphereLight('#dfe9f5', '#8a745a', 0.8); scV.sol = new T.DirectionalLight('#fff0d8', 2.6); scV.contre = new T.DirectionalLight('#a9c8ff', 0.6); scV.contre.position.set(2, 0.6, 1.5); scV.add(scV.hemi, scV.sol, scV.sol.target, scV.contre);
    eclairV = new T.PointLight('#ffb45a', 0, 2, 1.5); scV.add(eclairV); flashV = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: MD.texEclair(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); flashV.visible = false; scV.add(flashV);
    FX.init(rendu, scene, cam);
    ciel = new T.Mesh(new T.SphereGeometry(400, 40, 24), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, depthWrite: false, toneMapped: false })); ciel.renderOrder = -10; scene.add(ciel);
    feu = new Nuage(520, true); fumee = new Nuage(420, false); instances();
    helico = MD.helico(); scene.add(helico);
    evenements(); W.taille(); W.qualite();
    window.addEventListener('resize', W.taille); window.addEventListener('orientationchange', function () { setTimeout(W.taille, 250); });
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); G.pause(); });
    canvas.addEventListener('webglcontextrestored', environnement);
    W.pret = true;
  };
  var ciels = {}; // éclairage par image : une lumière par monde, tirée de son ciel
  function environnement() { ciels = {}; if (themeI >= 0) { var i = themeI; themeI = -1; theme(i); } }
  W.taille = function () {
    largeur = window.innerWidth; hauteur = window.innerHeight; if (!largeur || !hauteur) return;
    rendu.setPixelRatio(dpr); rendu.setSize(largeur, hauteur, false); cam.aspect = camV.aspect = largeur / hauteur; cam.updateProjectionMatrix(); camV.fov = cam.aspect < 1 ? 62 : 46; camV.updateProjectionMatrix();
  };
  W.qualite = function () {
    var q = DT.Save.data.reglages.qualite, d = window.devicePixelRatio || 1;
    dpr = q === 'basse' ? Math.min(d, 1) * 0.8 : Math.min(d, q === 'haute' ? C.rendu.dprMax : 1.6); ombres = q !== 'basse'; FX.post = FX.reflets = ombres; mesure.dpr0 = dpr;
    soleil.castShadow = ombres; mesure.n = mesure.t = 0; mesure.auto = q === 'auto'; W.taille();
  };
  function adapter(dt) { // qualité automatique selon la fluidité mesurée
    if (!mesure.auto || dt > 0.2 || document.hidden) return; mesure.n++; mesure.t += dt; if (mesure.t < 2.5) return;
    var ips = mesure.n / mesure.t; mesure.n = mesure.t = 0;
    if (ips < C.rendu.ipsCible - 6) { if (ips < 32 && FX.post) FX.post = FX.reflets = false; else if (FX.reflets && C.mondes[themeI].mouille) FX.reflets = false; else if (dpr > Math.max(1, mesure.dpr0 * 0.66)) { dpr = Math.max(1, dpr * 0.82); W.taille(); } else if (FX.post) FX.post = FX.reflets = false; else if (dpr > C.rendu.dprMin) { dpr = Math.max(C.rendu.dprMin, dpr * 0.82); W.taille(); } else if (ombres) { ombres = false; soleil.castShadow = false; } }
  }
  function theme(i) {
    if (i === themeI) return; themeI = i; var M = C.mondes[i]; if (!cielTex[i]) cielTex[i] = MD.texCiel(i);
    ciel.material.map = cielTex[i]; ciel.material.needsUpdate = true; scene.fog.color.set(M.brume); scene.fog.far = M.brumeLoin; scene.fog.near = M.brumeLoin * 0.16;
    soleil.color.set(M.soleil); soleil.intensity = M.soleilForce; if (!ciels[i]) ciels[i] = FX.lumiereDuCiel(cielTex[i], M); scene.environment = scV.environment = ciels[i]; FX.monde(M); hemi.intensity = M.ambiance * 0.42; hemi.color.set(M.ciel[1]).lerp(c3.set('#ffffff'), 0.4); hemi.groundColor.set(M.sol[0]); scV.sol.color.set(M.soleil); scV.sol.intensity = M.soleilForce; scV.hemi.color.copy(hemi.color); scV.hemi.groundColor.copy(hemi.groundColor);
  }
  function faireTerrain(i) { if (!terrains[i]) terrains[i] = MD.terrain(G.creerCarte(i)); return terrains[i]; }
  function poserMonde(i, carte) {
    theme(i); if (terrain) scene.remove(terrain); terrain = faireTerrain(i); scene.add(terrain);
    for (var k in barils) scene.remove(barils[k]); barils = {}; carte.barils.forEach(function (b) { var g = MD.baril(); g.position.set(b.x, 0, b.z); g.rotation.y = b.id; barils[b.id] = g; scene.add(g); });
    if (carte.char) { if (!tourelle) tourelle = MD.tourelle(); tourelle.position.set(carte.char.x, 1.75, carte.char.z); tourelle.rotation.y = Math.PI / 2; scene.add(tourelle); } else if (tourelle) scene.remove(tourelle);
    traces.n = 0; iTrous.count = 0; debris.length = 0;
  }
  W.preparer = function (i) { i %= C.mondes.length; if (!cielTex[i]) cielTex[i] = MD.texCiel(i); faireTerrain(i); };

  /* ================= Réserve d'objets affichés ================= */
  var affiches = new Map(), reserve = {}, vuesI = new Set();
  function afficher(o, cle, fabrique) { vuesI.add(o.id); var a = affiches.get(o.id); if (!a) { var l = reserve[cle] || (reserve[cle] = []); a = { cle: cle, g: l.pop() || fabrique() }; scene.add(a.g); affiches.set(o.id, a); } return a.g; }
  function nettoyerAffiches() { affiches.forEach(function (a, id) { if (!vuesI.has(id)) { scene.remove(a.g); reserve[a.cle].push(a.g); affiches.delete(id); } }); vuesI.clear(); }

  /* ================= Instances : pièces, traçantes, tirs, impacts, douilles, débris ================= */
  var iPieces, iBalles, iTirs, iTrous, iDouilles, iDebris, balles = [], douilles = [], debris = [], traces = { n: 0 }, ondes = [], cibles = [];
  function inst(g, m, n, sc) { var i = new T.InstancedMesh(g, m, n); i.frustumCulled = false; i.instanceMatrix.setUsage(T.DynamicDrawUsage); i.count = 0; (sc || scene).add(i); return i; }
  function additif(o) { return new T.MeshBasicMaterial(Object.assign({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }, o)); }
  function instances() {
    iPieces = inst(MD.pieceGeo(), MD.matiere('metal').clone(), 90); iPieces.material.emissive = new T.Color('#7a4a00'); iPieces.material.emissiveIntensity = 0.35; iPieces.material.metalness = 0.95; iPieces.material.roughness = 0.3;
    iBalles = inst(new T.BoxGeometry(1, 1, 1), additif({}), 80); iTirs = inst(new T.SphereGeometry(0.5, 8, 6), new T.MeshBasicMaterial({ toneMapped: false, fog: false }), 60); [iBalles, iTirs].forEach(function (i) { i.setColorAt(0, c3.set('#fff')); });
    iTrous = inst(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ map: MD.texTrou(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 1 }), 70);
    iDouilles = inst(new T.CylinderGeometry(0.0062, 0.0068, 0.036, 10), new T.MeshStandardMaterial({ color: '#d9a546', metalness: 1, roughness: 0.2, envMapIntensity: 1.4 }), 14, scV);
    iDebris = inst(new T.BoxGeometry(1, 0.6, 0.8), new T.MeshStandardMaterial({ color: '#4d525b', metalness: 0.5, roughness: 0.5 }), 70); iDebris.castShadow = true;
    for (var k = 0; k < 3; k++) { var o = new T.Mesh(new T.CylinderGeometry(1, 1, 0.55, 64, 1, true), additif({ color: '#ff8a5a', side: T.DoubleSide, opacity: 0.8 })), r = new T.Mesh(new T.RingGeometry(0.94, 1, 64), additif({ color: '#ffb08a', side: T.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.y = -0.24; o.add(r); o.visible = false; scene.add(o); ondes.push(o); }
    for (k = 0; k < 8; k++) { var m = new T.Mesh(new T.RingGeometry(0.88, 1, 40), new T.MeshBasicMaterial({ color: '#ff3040', transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide })), n = new T.Mesh(new T.CircleGeometry(1, 32), new T.MeshBasicMaterial({ color: '#ff3040', transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.add(n); m.userData.c = n; m.visible = false; scene.add(m); cibles.push(m); }
  }
  function trou(e) { // impact de balle collé sur la surface touchée
    var n = v4.set(e.axe === 0 ? -Math.sign(e.dx) : 0, e.axe === 1 ? -Math.sign(e.dy) : 0, e.axe === 2 ? -Math.sign(e.dz) : 0), s = rnd(0.07, 0.12); q4.setFromUnitVectors(AXE, n); m4.compose(v3.set(e.x, e.y, e.z).addScaledVector(n, 0.012), q4, v5.set(s, s, s)); iTrous.setMatrixAt(traces.n++ % 70, m4); iTrous.count = Math.min(70, traces.n); iTrous.instanceMatrix.needsUpdate = true;
  }

  /* ================= Arme en main ================= */
  var armes = {}, tenue = null, V = { recul: 0, bx: 0, by: 0, pas: 0, yaw: 0, pitch: 0, flash: 0, chg: 0 };
  function prendreArme(id) { var k = id + G.equipement.soldat; if (tenue && tenue.cle === k) return; if (tenue) porte.remove(tenue.g); if (!armes[k]) armes[k] = { cle: k, id: id, g: MD.armeEnMain(id, G.equipement.soldat) }; tenue = armes[k]; porte.add(tenue.g); }
  function boucheMonde(out) { // bout du canon ramené dans la scène principale
    var A = tenue.g.userData.info; porte.updateMatrixWorld(true); out.set(A.bouche[0], A.bouche[1], A.bouche[2]).applyMatrix4(tenue.g.matrixWorld); var k = Math.tan(cam.fov * Math.PI / 360) / Math.tan(camV.fov * Math.PI / 360); out.x *= k; out.y *= k; return out.applyMatrix4(cam.matrixWorld);
  }
  function majArme(dt) {
    var p = G.joueur, s = p.sacs[p.main], a = C.armes[s.id], ok = G.etat !== 'chute' && G.etat !== 'fin'; prendreArme(s.id); var A = tenue.g.userData.info, vi = p.vise * p.vise * (3 - 2 * p.vise), por = cam.aspect < 1;
    W.lunette = !!a.lunette && p.vise > 0.85 && ok; porte.visible = ok && !W.lunette;
    V.recul = Math.max(0, V.recul - dt * (4 + V.recul * 9)); V.pas += p.sol ? p.vitesse * dt * 1.35 : 0; var am = Math.min(1, p.vitesse / 5) * (1 - vi * 0.85) * (p.sprint ? 1.8 : 1) * (p.sol ? 1 : 0.2);
    var dy = Math.atan2(Math.sin(p.yaw - V.yaw), Math.cos(p.yaw - V.yaw)), dp = p.pitch - V.pitch; V.yaw = p.yaw; V.pitch = p.pitch; var k = Math.min(1, dt * 9); V.bx += (Math.max(-0.05, Math.min(0.05, dy * 0.5)) - V.bx) * k; V.by += (Math.max(-0.04, Math.min(0.04, -dp * 0.4)) - V.by) * k;
    var r = p.recharge > 0 ? Math.sin(Math.min(1, (1 - p.recharge / p.rechargeMax) * 1.02) * Math.PI) : 0; r = Math.min(1, r * 1.8); var ch = p.change > 0 ? Math.min(1, p.change / 0.42) : 0, sp = V.sp = (V.sp || 0) + ((p.sprint ? 1 : 0) - (V.sp || 0)) * Math.min(1, dt * 8);
    var hx = por ? 0.085 : 0.15, hy = -0.2, hz = por ? -0.5 : -0.43, z = -0.24, cx, cy, res; if (s.id === 'pistolet') { hx = por ? 0.05 : 0.095; hy = -0.135; hz = -0.36; z = -0.33; } cx = Math.sin(V.pas)* 0.009 * am; cy = -Math.abs(Math.cos(V.pas)) * 0.011 * am; res = Math.sin(temps * 1.5) * 0.0016;
    porte.position.set(hx + (0 - hx) * vi + V.bx + cx, hy + (-A.mire - hy) * vi + V.by + cy + res * (1 - vi * 0.7) - r * 0.07 - ch * 0.26 - sp * 0.035, hz + (z - hz) * vi + V.recul * (0.055 - vi * 0.025));
    porte.rotation.set(V.recul * 0.075 * (1 - vi * 0.75) - r * 0.35 - ch * 0.7 - sp * 0.22 + V.by * 0.6, (0.09 + sp * 0.55) * (1 - vi) - V.bx * 0.9, (-0.02 - r * 0.42 - sp * 0.1) * (1 - vi * 0.6) + V.bx * 1.2);
    tenue.g.userData.gauche.position.set(0, -r * 0.12, r * 0.09);
    // Lumière du soleil dans le repère de la caméra
    var L = C.mondes[themeI].soleilPos; v3.set(L[0], L[1], L[2]).normalize().applyQuaternion(q4.copy(cam.quaternion).invert()); scV.sol.position.copy(v3);
    V.flash -= dt; if (V.flash > 0) { v4.set(A.bouche[0], A.bouche[1], A.bouche[2] - 0.05).applyMatrix4(tenue.g.matrixWorld); flashV.visible = true; flashV.position.copy(v4); flashV.scale.setScalar(V.ft); flashV.rotation.z = V.fr; eclairV.position.set(v4.x, v4.y + 0.05, v4.z + 0.12); eclairV.intensity = 1.6; } else { flashV.visible = false; eclairV.intensity = 0; }
    for (var i = douilles.length - 1, n = 0; i >= 0; i--) { var d = douilles[i]; d.t += dt; if (d.t > 0.9) { douilles.splice(i, 1); continue; } d.vy -= 2.6 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; q4.setFromEuler(e3.set(d.a + d.t * d.w, d.t * d.w * 0.7, 1.4 + d.t * d.w * 0.4)); m4.compose(v3.set(d.x, d.y, d.z), q4, v4.set(1, 1, 1)); if (n < 14) iDouilles.setMatrixAt(n++, m4); }
    iDouilles.count = n; iDouilles.instanceMatrix.needsUpdate = true;
  }

  /* ================= Événements du jeu ================= */
  var suivantT = 0;
  function evenements() {
    G.sur('depart', function () { balles.length = feu.l.length = fumee.l.length = douilles.length = 0; secousse = 0; chute = 0; quitterVitrine(); affiches.forEach(function (a) { scene.remove(a.g); reserve[a.cle].push(a.g); }); affiches.clear(); });
    G.sur('monde', function (e) { poserMonde(e.niveau % C.mondes.length, G.carte); suivantT = 0; if (!e.debut) fondu = 1; V.yaw = G.joueur.yaw; V.pitch = G.joueur.pitch; });
    G.sur('tir', function (e) {
      var a = C.armes[e.arme], b, A; prendreArme(e.arme); A = tenue.g.userData.info; b = boucheMonde(new T.Vector3()); V.recul = Math.min(1.3, V.recul + (a.cadence > 0.3 ? 1.2 : 0.42)); V.flash = 0.045; V.ft = (a.cadence > 0.3 ? 0.34 : 0.2) * rnd(0.8, 1.2); V.fr = Math.random() * 6; eclairL.position.copy(b); eclairL.intensity = 5; eclairL.color.set(a.zone || !a.perce ? '#ffbe6a' : a.couleur);
      if (A.ejec && douilles.length < 14) { v3.set(A.ejec[0], A.ejec[1], A.ejec[2]).applyMatrix4(tenue.g.matrixWorld); douilles.push({ x: v3.x, y: v3.y, z: v3.z, vx: rnd(0.45, 0.8), vy: rnd(0.5, 0.85), vz: rnd(-0.12, 0.12), a: Math.random() * 6, w: rnd(12, 22), t: 0 }); }
      if (Math.random() < 0.5) fumee.ajoute({ x: b.x, y: b.y, z: b.z, vx: rnd(-0.2, 0.2), vy: 0.5, vz: rnd(-0.2, 0.2), t: 0, d: 0.5, s: 0.35, e: 2, c: rvb('#cfc6b8'), a: 0.25 });
      e.traces.forEach(function (t) { var L = Math.hypot(t.x - b.x, t.y - b.y, t.z - b.z); if (balles.length > 70) balles.shift(); if (L > 2) balles.push({ a: b, b: t, L: L, t: 0, v: 190, coul: a.couleur, w: a.perce ? 0.05 : 0.022, l: a.perce ? 14 : 5 }); });
    });
    G.sur('tir-allie', function (e) { var a = e.a, s = Math.sin(a.yaw), c = Math.cos(a.yaw), b = new T.Vector3(a.x - s * 0.95 + c * 0.1, 1.38, a.z - c * 0.95 - s * 0.1); feu.eclat(b.x, b.y, b.z, 0.8, rvb('#ffcf7a')); balles.push({ a: b, b: e, L: b.distanceTo(v3.set(e.x, e.y, e.z)), t: 0, v: 150, coul: '#ffd27a', w: 0.02, l: 4 }); });
    G.sur('impact', function (e) { var c = C.mondes[themeI]; etincelles(e.x, e.y, e.z, e.ennemi ? 3 : 2, e.ennemi ? '#ff7a5a' : '#ffd88a', 2.6, 0.07); if (Math.random() < 0.8) fumee.ajoute({ x: e.x - e.dx * 0.1, y: e.y - e.dy * 0.1 + 0.03, z: e.z - e.dz * 0.1, vx: -e.dx * 0.7, vy: rnd(0.4, 1.1), vz: -e.dz * 0.7, f: 1.5, t: 0, d: rnd(0.4, 0.8), s: 0.28, e: 2.4, c: rvb(e.axe === 1 ? c.sol[0] : c.bati[0]), a: 0.6 }); if (!e.ennemi && e.axe >= 0 && !(e.boite && e.boite.o.type === 'baril')) trou(e); });
    G.sur('degats', function (e) { var c = e.r.boss ? C.boss.corps[2] : C.robots[e.r.type].corps[1], x = e.pt ? e.pt.x : e.r.x, y = e.pt ? e.pt.y : e.r.y + c[0], z = e.pt ? e.pt.z : e.r.z; etincelles(x, y, z, 4, e.critique ? '#ffe08a' : '#ffb27a', 3.4, 0.09); if (DT.UI && !e.allie) { DT.UI.chiffre(W.ecran(x + rnd(-0.2, 0.2), y + 0.35, z), e.n, e.critique); DT.UI.marque(e.critique, e.mort); } });
    G.sur('robot-detruit', function (e) { var r = e.r, y = r.y + 0.8, i; boum(r.x, y, r.z, r.type === 'lourd' ? 5 : 2.8); etincelles(r.x, y, r.z, 10, '#9fd4ff', 6); for (i = 0; i < (r.type === 'lourd' ? 12 : 6); i++) { if (debris.length > 66) debris.shift(); debris.push({ x: r.x, y: y, z: r.z, vx: rnd(-5, 5), vy: rnd(2, 7), vz: rnd(-5, 5), a: rnd(0, 6), w: rnd(-9, 9), s: rnd(0.08, r.type === 'lourd' ? 0.34 : 0.2), t: 0 }); } });
    G.sur('explosion', function (e) { boum(e.x, e.y, e.z, e.rayon); eclairL.position.set(e.x, e.y + 1.5, e.z); eclairL.intensity = 14; eclairL.color.set('#ff9a4a'); });
    G.sur('baril', function (b) { if (barils[b.id]) { scene.remove(barils[b.id]); delete barils[b.id]; } });
    G.sur('tir-char', function (e) { var a = Math.atan2(e.x - e.char.x, e.z - e.char.z), x = e.char.x + Math.sin(a) * 5.2, z = e.char.z + Math.cos(a) * 5.2; tourelle.rotation.y = a; for (var i = 0; i < 8; i++) fumee.ajoute({ x: x, y: 2.2, z: z, vx: Math.sin(a) * rnd(1, 7), vy: rnd(-0.3, 1), vz: Math.cos(a) * rnd(1, 7), f: 2, t: 0, d: rnd(0.5, 1.2), s: 1.2, e: 1.6, c: rvb('#b7a88c'), a: 0.6 }); feu.ajoute({ x: x, y: 2.2, z: z, vx: 0, vy: 0, vz: 0, t: 0, d: 0.12, s: 4.5, c: rvb('#ffd08a'), a: 1 }); secousse = Math.max(secousse, 0.25); });
    G.sur('blesse', function () { secousse = Math.max(secousse, 0.28); });
    G.sur('atterrit', function () { poussiere(6); V.by -= 0.03; }); G.sur('glisse', function () { poussiere(9); });
    G.sur('tir-robot', function (r) { feu.eclat(r.x + Math.sin(r.yaw), r.y + (C.robots[r.type].canon || 0), r.z + Math.cos(r.yaw), 1.3, rvb('#ff6a48')); });
    G.sur('tir-boss', function (b) { var s = Math.sin(b.yaw), c = Math.cos(b.yaw), q = b.canon ? 2.06 : -2.06; feu.eclat(b.x + s * 2.3 + c * q, 3.05, b.z + c * 2.3 - s * q, 3, rvb(G.mondeActuel().boss.lueur)); });
    G.sur('missile', function (b) { for (var i = 0; i < 6; i++) feu.ajoute({ x: b.x, y: 6 + i * 0.6, z: b.z, vx: rnd(-1, 1), vy: 9 + i * 2, vz: rnd(-1, 1), t: 0, d: 0.6, s: 1, c: rvb('#ff8a3a'), a: 0.9 }); });
    G.sur('boss-pose', function (b) { secousse = 0.9; for (var i = 0; i < 26; i++) { var a = i / 26 * 6.3; fumee.ajoute({ x: b.x + Math.cos(a), y: 0.4, z: b.z + Math.sin(a), vx: Math.cos(a) * 9, vy: rnd(0.5, 2), vz: Math.sin(a) * 9, f: 2, t: 0, d: 1.5, s: 2.4, e: 1.4, c: rvb(C.mondes[themeI].sol[0]), a: 0.7, m: 1 }); } });
    G.sur('boss-vaincu', function (b) { for (var i = 0; i < 7; i++) (function (k) { setTimeout(function () { if (G.etat === 'course') boum(b.x + rnd(-2, 2), rnd(0.5, 5), b.z + rnd(-2, 2), 6 + k * 0.5); }, k * 130); })(i); ralenti = 0.7; suivantT = 2.2; });
  }
  /* Poussière ou éclaboussures soulevées par les pas, les roues et les chenilles */
  function sillage(x, z, k) {
    var M = C.mondes[themeI], e = M.mouille === 1, i;
    for (i = 0; i < 2; i++) fumee.ajoute({ x: x + rnd(-0.3, 0.3) * k, y: 0.12, z: z + rnd(-0.3, 0.3) * k, vx: rnd(-0.8, 0.8), vy: rnd(0.3, 0.9) * (e ? 1.6 : 1), vz: rnd(-0.8, 0.8), g: e ? 5 : 0, f: 1.5, t: 0, d: e ? 0.45 : rnd(0.7, 1.4), s: (e ? 0.3 : 0.55) * k, e: e ? 1.2 : 2.6, c: rvb(e ? '#a9a5b4' : M.sol[0]), a: e ? 0.4 : 0.42, m: 1 });
  }
  function poussiere(n) { var p = G.joueur; for (var i = 0; i < n; i++) fumee.ajoute({ x: p.x + rnd(-0.6, 0.6), y: 0.1, z: p.z + rnd(-0.6, 0.6), vx: rnd(-2, 2), vy: rnd(0.3, 1.2), vz: rnd(-2, 2), f: 2, t: 0, d: 0.7, s: 0.8, e: 1, c: rvb(C.mondes[themeI].sol[0]), a: 0.4 }); }
  W.ecran = function (x, y, z) { v4.set(x, y, z).project(cam); return v4.z > 1 ? null : { x: (v4.x * 0.5 + 0.5) * largeur, y: (-v4.y * 0.5 + 0.5) * hauteur }; };
  /* Position d'un repère à l'écran, ramenée au bord s'il est hors champ. */
  W.repere = function (x, y, z, marge) { v4.set(x, y, z).project(cam); var der = v4.z > 1, a = v4.x * (der ? -1 : 1), b = v4.y * (der ? -1 : 1), m = Math.max(Math.abs(a) / (1 - marge / largeur * 2), Math.abs(b) / (1 - marge / hauteur * 2)), bord = der || m > 1; if (bord) { if (der && m < 0.001) b = -1; m = Math.max(Math.abs(a) / (1 - marge / largeur * 2), Math.abs(b) / (1 - marge / hauteur * 2)) || 1; a /= m; b /= m; } return { x: (a * 0.5 + 0.5) * largeur, y: (-b * 0.5 + 0.5) * hauteur, bord: bord, a: Math.atan2(-b * hauteur, a * largeur) }; };

  /* ================= Ambiance : colonnes de fumée, hélicoptère, poussière ================= */
  var FEUX = [[17, 7.5, -41], [-42, 7, -24], [44, 7, 22]], feuT = 0, sonT = 0;
  function ambiance(dt) {
    feuT += dt; if (feuT > 0.085) {
      feuT = 0; FEUX.forEach(function (f, i) {
        if (Math.random() < 0.55) fumee.ajoute({ x: f[0] + rnd(-1.4, 1.4), y: f[1] + rnd(2, 3), z: f[2] + rnd(-1, 1), vx: rnd(0.3, 1.1), vy: rnd(2.6, 3.8), vz: rnd(-0.3, 0.3), t: 0, d: rnd(3.8, 5.6), s: rnd(3.4, 5), e: 1.5, c: rvb(['#1d1a18', '#2b2724', '#36302b'][Math.floor(Math.random() * 3)]), a: 0.9, m: 1 });
        if (Math.random() < 0.7) fumee.ajoute({ x: f[0] + rnd(-1.5, 1.5), y: f[1] + rnd(-0.4, 1), z: f[2] + rnd(-1, 1), vx: rnd(-0.2, 0.5), vy: rnd(2.4, 4), vz: 0, t: 0, d: rnd(0.7, 1.4), s: rnd(2.4, 3.8), e: -0.35, c: rvb(['#ff7a1c', '#ffb23a', '#f0501a'][i % 3]), a: 1, m: 1 });
        if (Math.random() < 0.4) feu.ajoute({ x: f[0] + rnd(-1.2, 1.2), y: f[1] + rnd(0, 1.6), z: f[2], vx: 0.2, vy: 3, vz: 0, t: 0, d: 0.8, s: rnd(3, 4.5), c: rvb('#ff8a2a'), a: 0.42, m: 1 });
      });
    }
    var a = temps * 0.16 + 0.95, R = 42; helico.position.set(Math.cos(a) * R + 4, 17 + Math.sin(temps * 0.4) * 1.5, -Math.sin(a) * R - 6); helico.rotation.set(0.14, a, 0.16, 'YXZ'); helico.rotation.y = Math.atan2(-Math.sin(a), -Math.cos(a)); helico.userData.rotor.rotation.y = temps * 31; helico.userData.queue.rotation.x = temps * 40; helico.visible = themeI !== 3;
    sonT -= dt || 0.016; if (sonT <= 0 && themeI >= 0) { sonT = 0.12; v3.copy(helico.position).sub(cam.position); var D = v3.length(), cote = (v3.x * Math.cos(cam.rotation.y) - v3.z * Math.sin(cam.rotation.y)) / D; DT.Audio.decor({ type: C.mondes[themeI].particules, actif: G.etat === 'course' || G.etat === 'accueil', dist: helico.visible ? D : 0, pan: cote }); }
  }

  /* ================= Boucle d'affichage ================= */
  W.vitesseTemps = function () { return ralenti > 0 ? 0.45 : 1; };
  W.dessiner = function (dtReel) {
    var fige = G.etat === 'pause' || G.etat === 'decompte', dt = fige ? 0 : dtReel; if (ralenti > 0) { ralenti -= dtReel; dt *= 0.45; }
    temps += dt; adapter(dtReel); eclairL.intensity = Math.max(0, eclairL.intensity * (1 - Math.min(1, dtReel * 22)) - dtReel * 4); ambiance(dt);
    if (G.etat === 'accueil' || !G.course) { accueil(dt); fin(dt, dtReel, false); return; }
    var p = G.joueur, a = C.armes[p.sacs[p.main].id], vi = p.vise * p.vise * (3 - 2 * p.vise), base = cam.aspect < 1 ? 74 : p.sprint ? C.visee.champSprint : C.visee.champ, z = 1 + (a.zoom - 1) * vi, f = 2 * Math.atan(Math.tan(base * Math.PI / 360) / z) * 180 / Math.PI;
    if (suivantT > 0) { suivantT -= dt; if (suivantT <= 0) W.preparer(G.niveau + 1); }
    cam.fov += (f - cam.fov) * Math.min(1, dtReel * 16); cam.updateProjectionMatrix();
    var mort = G.etat === 'chute' || G.etat === 'fin'; chute = mort ? Math.min(1, chute + dtReel * 2.2) : 0; var bob = Math.min(1, p.vitesse / 6) * (p.sol ? 1 : 0) * (1 - vi * 0.7);
    cam.position.set(p.x + rnd(-1, 1) * secousse * 0.07, Math.max(0.3, p.y + p.yeux * (1 - chute * 0.8)) + Math.abs(Math.cos(V.pas)) * 0.035 * bob + rnd(-1, 1) * secousse * 0.06, p.z + rnd(-1, 1) * secousse * 0.07);
    cam.rotation.set(p.pitch * (1 - chute) + 0.2 * chute + rnd(-1, 1) * secousse * 0.012, p.yaw, Math.sin(V.pas) * 0.004 * bob + chute * 0.9 + (p.glisse > 0 ? 0.05 : 0)); cam.updateMatrixWorld(true);
    majArme(dt); if (p.sol && p.sprint && Math.random() < dt * 7) sillage(p.x + Math.sin(p.yaw) * 0.5, p.z + Math.cos(p.yaw) * 0.5, 0.8);
    // Équipiers
    G.allies.forEach(function (al) { var g = afficher(al, 's-' + al.role, function () { var s = MD.soldat(al.role); MD.armer(s, al.role === 'snaype' ? 'sniper' : 'fusil'); return s; }); g.position.set(al.x, 0, al.z); g.rotation.set(0, al.yaw, 0); al.ph = (al.ph || 0) + al.vitesse * dt * 2.1; MD.animerSoldat(g, al.vitesse > 0.6 ? al.ph : temps * 8, al.vitesse > 0.6 ? 'cours' : 'repos', 0); g.userData.main.position.z = al.feu > 0 ? -0.26 : -0.3; });
    // Robots
    G.robots.forEach(function (r) {
      var g = afficher(r, 'r-' + r.type, function () { return MD.robot(r.type); }); g.position.set(r.x, r.y, r.z); if (r.type !== 'drone') g.rotation.y = r.yaw; r.ph = (r.ph || 0) + dt * (0.25 + r.vitesse * (r.type === 'araignee' ? 0.22 : r.type === 'lourd' ? 0.75 : 0.6)); g.userData.anim(r.type === 'drone' ? r.t : r.ph, 4, Math.min(1, r.vitesse / 2)); if (r.type === 'drone') g.rotation.y = r.yaw; if (r.bond > 0) g.position.y += Math.sin(r.bond * 12) * 0.35; if (r.type !== 'drone' && r.vitesse > 1 && Math.random() < dt * (r.type === 'lourd' ? 12 : 6)) sillage(r.x, r.z, r.type === 'lourd' ? 1.5 : 1);
      g.userData.flash.emissiveIntensity = r.touche > 0 ? 0.09 : 0; if (r.vie < r.vieMax * 0.5 && Math.random() < dt * 10) etincelles(r.x, r.y + 0.9, r.z, 1, '#ffd060', 2.4, 0.1); if (r.vie < r.vieMax * 0.4 && Math.random() < dt * 5) fumee.ajoute({ x: r.x, y: r.y + 1, z: r.z, vx: 0, vy: 1.4, vz: 0, t: 0, d: 1.2, s: 0.6, e: 2, c: rvb('#2b2827'), a: 0.6, m: 1 });
      if (DT.UI && r.vie < r.vieMax && r.vie > 0) DT.UI.barre(W.ecran(r.x, r.y + (r.type === 'drone' ? 0.75 : C.robots[r.type].corps[0][0] + 0.45), r.z), r.vie / r.vieMax, r.voit || cam.position.distanceTo(g.position) < 14);
    });
    // Objets au sol
    var n = 0; q4.setFromEuler(e3.set(0, temps * 3.2, 0));
    G.objets.forEach(function (o) {
      if (o.type === 'piece') { if (n < 90) { m4.compose(v3.set(o.x, 0.42 + Math.sin(temps * 4 + o.id) * 0.06, o.z), q4, v4.set(0.8, 0.8, 0.8)); iPieces.setMatrixAt(n++, m4); } return; }
      var g = afficher(o, o.type + (o.arme || ''), function () { return o.type === 'arme' ? MD.armeAuSol(o.arme) : o.type === 'tresor' ? MD.tresor(o.arme) : MD.bonus(o.type); }), bas = o.type === 'tresor' ? 0 : 0.72; g.position.set(o.x, bas, o.z); if (o.type !== 'tresor') g.scale.setScalar(0.7); if (g.userData.tourne) { g.userData.tourne.rotation.y = temps * 1.6; g.userData.tourne.position.y = (o.type === 'tresor' ? 1.55 : 0.05) + Math.sin(temps * 3) * 0.07; } if (o.t < 5) g.visible = Math.sin(o.t * 14) > -0.3; else g.visible = true;
    });
    iPieces.count = n; iPieces.instanceMatrix.needsUpdate = true;
    // Boss
    var b = G.boss, B = null; if (b) { var iB = G.niveau % 4; B = bossM[iB] || (bossM[iB] = MD.boss(iB)); } if (bossVu !== B) { if (bossVu) scene.remove(bossVu); if (B) scene.add(B); bossVu = B; }
    if (B) { B.position.set(b.x, b.y, b.z); B.rotation.y = b.yaw; b.ph = (b.ph || 0) + dt * (0.15 + b.vitesse * 0.45); B.userData.anim(b.ph, 5, Math.min(1, b.vitesse)); B.userData.flash.emissiveIntensity = b.touche > 0 ? 0.04 : 0; feu.eclat(b.x + Math.sin(b.yaw) * 0.95, b.y + 4.22, b.z + Math.cos(b.yaw) * 0.95, 1.6 + Math.sin(temps * 6) * 0.3, rvb(G.mondeActuel().boss.lueur), 0.8); if (b.vie < b.vieMax * 0.4 && Math.random() < dt * 14) fumee.ajoute({ x: b.x + rnd(-1.5, 1.5), y: rnd(3, 5), z: b.z + rnd(-1, 1), vx: 0, vy: 2.5, vz: 0, t: 0, d: 1.6, s: 1.4, e: 1.6, c: rvb('#262324'), a: 0.8, m: 1 }); }
    if (tourelle && G.carte.char) { var ci = G.carte.char.cible, y = tourelle.rotation.y; if (ci === null || ci === undefined) ci = Math.PI / 2 + Math.sin(temps * 0.3) * 0.25; tourelle.rotation.y = y + Math.atan2(Math.sin(ci - y), Math.cos(ci - y)) * Math.min(1, dt * 1.8); }
    projectiles(dt); nettoyerAffiches(); fin(dt, dtReel, true);
  };
  function projectiles(dt) {
    var i, b, n = 0, u, w;
    for (i = balles.length - 1; i >= 0; i--) { b = balles[i]; b.t += dt; u = b.t * b.v; if (u - b.l > b.L) { balles.splice(i, 1); continue; } var x0 = Math.max(0.6, u - b.l), x1 = Math.min(b.L, u); if (x1 <= x0 || n >= 80) continue; v4.set(b.b.x - b.a.x, b.b.y - b.a.y, b.b.z - b.a.z).divideScalar(b.L); q4.setFromUnitVectors(AXE, v4); m4.compose(v3.copy(b.a).addScaledVector(v4, (x0 + x1) / 2), q4, v5.set(b.w, b.w, x1 - x0)); iBalles.setMatrixAt(n, m4); iBalles.setColorAt(n++, c3.set(b.coul)); }
    iBalles.count = n; iBalles.instanceMatrix.needsUpdate = true; iBalles.instanceColor.needsUpdate = true; n = 0;
    G.tirs.forEach(function (t) { var c = t.type === 'boss' ? G.mondeActuel().boss.lueur : t.type === 'gros' ? '#ff9a3a' : '#ff4a3a', g = t.type === 'normal' ? 1 : 1.7; if (n < 60) { q4.setFromUnitVectors(AXE, v4.set(t.vx, t.vy, t.vz).divideScalar(t.v)); m4.compose(v3.set(t.x, t.y, t.z), q4, v5.set(0.07 * g, 0.07 * g, 0.9 * g)); iTirs.setMatrixAt(n, m4); iTirs.setColorAt(n++, c3.set('#ffe6d0')); } feu.eclat(t.x, t.y, t.z, 0.55 * g, rvb(c)); });
    iTirs.count = n; iTirs.instanceMatrix.needsUpdate = true; iTirs.instanceColor.needsUpdate = true;
    G.roquettes.forEach(function (r) { feu.eclat(r.x, r.y, r.z, 1, rvb(r.a.couleur)); if (dt) fumee.ajoute({ x: r.x, y: r.y, z: r.z, vx: 0, vy: 0.4, vz: 0, t: 0, d: 0.7, s: 0.4, e: 2, c: rvb('#cfc8bd'), a: 0.6 }); });
    G.grenadesVol.forEach(function (g) { var o = afficher(g, 'grenade', function () { var p = new MD.Piece(); p.boule(0.07, 0, 0, 0, '#4d5a34', 1, 1.25, 1, 10).cyl(0.025, 0.03, 0.06, 8, 0, 0.1, 0, '#6b6f73').boite(0.014, 0.1, 0.03, 0.035, 0.07, 0, '#6b6f73'); return MD.maille(p, 'metal'); }); o.position.set(g.x, g.y, g.z); o.rotation.set(g.t * 9, g.t * 5, 0); if (Math.sin(g.t * 26) > 0.4) feu.eclat(g.x, g.y + 0.1, g.z, 0.35, rvb('#ff4a3a')); });
    ondes.forEach(function (o, i) { var q = G.ondes[i]; o.visible = !!q; if (q) { o.position.set(q.x, 0.28, q.z); o.scale.set(q.r, 1, q.r); o.material.color.set(G.mondeActuel().boss.lueur); if (dt && Math.random() < 0.6) { var a = Math.random() * 6.3; fumee.ajoute({ x: q.x + Math.cos(a) * q.r, y: 0.2, z: q.z + Math.sin(a) * q.r, vx: 0, vy: 1, vz: 0, t: 0, d: 0.6, s: 0.9, e: 1, c: rvb(C.mondes[themeI].sol[0]), a: 0.5 }); } } });
    cibles.forEach(function (c, i) { var f = G.frappes[i]; c.visible = !!f; if (!f) return; var R = C.boss.rayonMissile; c.position.set(f.x, 0.06, f.z); c.scale.setScalar(R); c.userData.c.scale.setScalar(Math.max(0.05, 1 - f.t / f.duree)); feu.eclat(f.x, 0.5 + f.t * 30, f.z, 1.8, rvb('#ff7a2a')); if (dt) fumee.ajoute({ x: f.x, y: 1 + f.t * 30, z: f.z, vx: 0, vy: 0, vz: 0, t: 0, d: 0.6, s: 0.7, e: 1.5, c: rvb('#c8c0b4'), a: 0.5 }); });
    n = 0; for (i = debris.length - 1; i >= 0; i--) { b = debris[i]; b.t += dt; if (b.t > 6) { debris.splice(i, 1); continue; } b.vy -= 16 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.s * 0.3) { b.y = b.s * 0.3; b.vy *= -0.3; b.vx *= 0.6; b.vz *= 0.6; b.w *= 0.5; } b.a += b.w * dt; w = b.s * Math.min(1, (6 - b.t) * 2); q4.setFromEuler(e3.set(b.a, b.a * 0.7, b.a * 0.3)); m4.compose(v3.set(b.x, b.y, b.z), q4, v5.set(w, w, w)); iDebris.setMatrixAt(n++, m4); }
    iDebris.count = n; iDebris.instanceMatrix.needsUpdate = true;
  }
  function fin(dt, dtReel, arme) {
    FX.temps(temps, hauteur * dpr / (2 * Math.tan(cam.fov * Math.PI / 360))); secousse = Math.max(0, secousse - dtReel * 1.6); if (fondu > 0) fondu = Math.max(0, fondu - dtReel * 1.1); rendu.toneMappingExposure = 0.98 + fondu * fondu * 3.5;
    ciel.position.copy(cam.position); var L = C.mondes[themeI].soleilPos, pas = 54 / C.rendu.ombres * 16, cx = cam.position.x, cz = cam.position.z; cam.getWorldDirection(v3); cx = Math.round((cx + v3.x * 12) / pas) * pas; cz = Math.round((cz + v3.z * 12) / pas) * pas; soleil.target.position.set(cx, 0, cz); soleil.position.set(cx + L[0] * 1.5, L[1] * 1.5, cz + L[2] * 1.5);
    feu.maj(dt); fumee.maj(dt); feu.mat.uniforms.h.value = fumee.mat.uniforms.h.value = hauteur * dpr / (2 * Math.tan(cam.fov * Math.PI / 360));
    if (ombres && img++ % 2 === 0) rendu.shadowMap.needsUpdate = true; FX.avant([terrain && terrain.userData.sol, iTrous]); rendu.clear(); rendu.render(scene, cam); W.info = [rendu.info.render.triangles, rendu.info.render.calls]; if (arme && porte.visible) { rendu.clearDepth(); rendu.render(scV, camV); }
    FX.apres(C.mondes[themeI]);
  }

  /* Petites images des soldats et des armes pour la boutique (rendues une seule fois). */
  var vignettes = null;
  W.vignettes = function () {
    if (vignettes) return vignettes;
    vignettes = {};
    try {
      var r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), s = new T.Scene(), k = new T.PerspectiveCamera(30, 1, 0.05, 50), l = new T.DirectionalLight('#fff4e0', 3), l2 = new T.DirectionalLight('#8fc4ff', 1.6), o;
      r.setSize(256, 256); r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.8; l.position.set(-3, 5, 4); l2.position.set(4, 2, -3); s.add(l, l2, new T.HemisphereLight('#dfeaff', '#8a7a66', 1.5));
      var st = new T.Scene(), pm = new T.PMREMGenerator(r); [['#6f8296', 0, 0, 0, 0], ['#ffffff', -6, 5, 5, 9], ['#9fc8ff', 7, 2, -3, 5], ['#ffd9a8', 0, 7, -2, 4]].forEach(function (a) { var q = new T.Mesh(a[4] ? new T.SphereGeometry(2.4, 10, 8) : new T.SphereGeometry(20, 16, 10), new T.MeshBasicMaterial({ color: new T.Color(a[0]).multiplyScalar(a[4] || 0.7), side: T.DoubleSide, toneMapped: false })); q.position.set(a[1], a[2], a[3]); st.add(q); }); s.environment = pm.fromScene(st, 0.02).texture;
      Object.keys(C.soldats).forEach(function (id) { o = MD.soldat(id); MD.armer(o, id === 'snaype' ? 'sniper' : 'fusil'); MD.animerSoldat(o, 0, 'repos', 0); o.rotation.y = Math.PI - 0.65; s.add(o); k.position.set(0, 1.45, 2.6); k.lookAt(0, 1.33, 0); r.render(s, k); vignettes[id] = r.domElement.toDataURL(); s.remove(o); });
      Object.keys(C.armes).forEach(function (id) { o = MD.arme(id, 1); s.add(o); var b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()), t = b.getSize(new T.Vector3()), d = Math.max(t.z, t.y) * 0.92; k.position.set(c.x - d * 1.85, c.y + d * 0.3, c.z - d * 0.45); k.lookAt(c); r.render(s, k); vignettes[id] = r.domElement.toDataURL(); s.remove(o); });
      r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
    } catch (e) {}
    return vignettes;
  };

  /* ================= Accueil : l'escouade face aux robots ================= */
  function accueil(dt) {
    var d = DT.Save.data, i = d.monde, a = Math.sin(temps * 0.2) * 0.14;
    if (!vitrine) {
      vitrine = { r: [], s: {}, monde: -1 }; affiches.forEach(function (x) { scene.remove(x.g); reserve[x.cle].push(x.g); }); affiches.clear(); balles.length = debris.length = 0; [iPieces, iBalles, iTirs, iDebris].forEach(function (x) { x.count = 0; }); ondes.concat(cibles).forEach(function (x) { x.visible = false; }); if (bossVu) { scene.remove(bossVu); bossVu = null; }
      [['araignee', -3.4, 7], ['humanoide', 3.8, 4], ['araignee', 6.2, 9], ['humanoide', -5, 3], ['humanoide', 0.6, 6]].forEach(function (q) { var r = MD.robot(q[0]); r.position.set(q[1], 0, q[2]); r.rotation.y = Math.atan2(1 - q[1], 24 - q[2]); r.userData.t0 = Math.random() * 6; scene.add(r); vitrine.r.push(r); });
    }
    if (vitrine.monde !== i) { vitrine.monde = i; poserMonde(i, G.creerCarte(i)); if (vitrine.b) scene.remove(vitrine.b); vitrine.b = bossM[i] || (bossM[i] = MD.boss(i)); scene.add(vitrine.b); }
    vitrine.r.forEach(function (r) { r.userData.anim(temps * 0.12 + r.userData.t0, 4, 0.2); }); vitrine.b.position.set(2.2, 0, -3.5); vitrine.b.rotation.y = 0.05; vitrine.b.userData.anim(temps * 0.12, 5, 0.15); vitrine.b.userData.flash.emissiveIntensity = 0; feu.eclat(2.2, 4.22, -2.5, 1.9 + Math.sin(temps * 3) * 0.3, rvb(C.mondes[i].boss.lueur), 0.8);
    Object.keys(C.soldats).forEach(function (id) { var s = vitrine.s[id]; if (!s) { s = vitrine.s[id] = MD.soldat(id); scene.add(s); } var moi = id === d.soldat, o = Object.keys(C.soldats).filter(function (k) { return k !== d.soldat; }).indexOf(id); MD.armer(s, moi ? d.arme : id === 'snaype' ? 'sniper' : 'fusil'); MD.animerSoldat(s, temps * 8 + o, 'repos', 0); if (moi) { s.position.set(0.75, 0, 22.2); s.rotation.y = 0.95; } else { s.position.set(o ? 3.3 : -2.6, 0, o ? 19.6 : 18.4); s.rotation.y = o ? 0.25 : -0.2; } });
    if (tourelle) tourelle.rotation.y = Math.PI / 2 + Math.sin(temps * 0.25) * 0.2;
    var po = cam.aspect < 1; cam.fov = po ? 56 : 42; cam.updateProjectionMatrix(); cam.position.set((po ? 0.55 : -0.05) + a, 1.62, po ? 27.4 : 26.2); cam.lookAt(po ? 0.55 : 0.35, po ? 1.25 : 1.6, 14); cam.updateMatrixWorld(true); W.lunette = false; chute = 0;
  }
  function quitterVitrine() { if (!vitrine) return; vitrine.r.forEach(function (r) { scene.remove(r); }); Object.keys(vitrine.s).forEach(function (k) { scene.remove(vitrine.s[k]); }); if (vitrine.b) scene.remove(vitrine.b); vitrine = null; }
})();
