/* ui.js : écrans, affichage tête haute, commandes tactiles et clavier, boucle principale. */
(function () {
  'use strict';
  var DT = window.DT, C = DT.Config, G = DT.Game, S = DT.Save, A = DT.Audio, $ = function (i) { return document.getElementById(i); };
  var ecran = null, pile = [], onglet = 'soldats', entree = 'tactile', dernierFocus = {}, sur, x2, rx, chiffres = [], barres = [], hud = {}, toastT = 0, annonceT = 0, aideEtape = -1, aideT = 0, confirmer = 0;
  function n(v) { return Math.floor(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f'); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function vibrer(m) { try { if (S.data.reglages.vibrations && navigator.vibrate) navigator.vibrate(m); } catch (e) {} }
  function icone(type, coul) { var c = el('canvas', 'ic'), x; c.width = c.height = 64; x = c.getContext('2d'); x.translate(32, 32); x.fillStyle = x.strokeStyle = coul; DT.Models.icone(type, x, 60); return c; }

  /* ================= Écrans ================= */
  function montrer(nom, retour) {
    if (ecran) dernierFocus[ecran] = document.activeElement && document.activeElement.id;
    if (!retour && ecran && nom && ecran !== nom) pile.push(ecran); if (!nom) pile = [];
    document.querySelectorAll('.ecran').forEach(function (e) { e.classList.toggle('visible', e.id === 'e-' + nom); });
    ecran = nom; document.body.dataset.ecran = nom || 'jeu'; if (nom) deverrouiller(); confirmer = 0;
    DT.Ads.banniere(nom === 'accueil' || nom === 'fin');
    if (REMPLIR[nom]) REMPLIR[nom]();
    if (nom) { var f = $(dernierFocus[nom]), l = boutons(); if (!retour || !f || l.indexOf(f) < 0) f = $('e-' + nom).querySelector('[data-premier]') || l[0]; if (f) f.focus({ preventScroll: true }); $('e-' + nom).querySelectorAll('.defile').forEach(function (d) { if (!retour) d.scrollTop = 0; }); }
    else if (document.activeElement) document.activeElement.blur();
  }
  function retour() {
    if (!ecran || ecran === 'accueil') return false;
    A.jouer('clic');
    if (ecran === 'pause') { reprendre(); return true; }
    if (ecran === 'continuer') { G.terminer(); return true; }
    if (ecran === 'fin') { versAccueil(); return true; }
    montrer(pile.pop() || 'accueil', true); return true;
  }
  function versAccueil() { DT.Ads.pleinEcran(function () { G.quitter(); }); }
  function lancer() { DT.Ads.pleinEcran(function () { montrer(null); G.demarrer(); verrouiller(); }); }
  function reprendre() { montrer(null); G.reprendre(); verrouiller(); }

  function solde() { document.querySelectorAll('.solde').forEach(function (e) { e.textContent = n(S.data.dollars) + ' $'; }); }
  function boutonVideo(b, dispo) { b.hidden = !(DT.Ads.android && dispo !== false && DT.Ads.videoPrete()); }

  var REMPLIR = {
    accueil: function () {
      var d = S.data, l = $('mondes'); l.textContent = ''; solde();
      C.mondes.forEach(function (m, i) {
        var b = el('button', 'monde' + (i === d.monde ? ' choisi' : '') + (i > d.mondeMax ? ' ferme' : '')); b.id = 'monde-' + i; b.style.setProperty('--m', m.accent);
        b.style.setProperty('--c1', m.ciel[1]); b.style.setProperty('--c2', m.sol[0]);
        b.appendChild(el('span', 'num', String(i + 1))); b.appendChild(el('strong', '', m.nom)); if (i > d.mondeMax) b.appendChild(el('small', '', 'Bats le boss ' + i)); else b.appendChild(el('small', '', i === d.monde ? 'Départ ici' : 'Débloqué'));
        b.setAttribute('aria-pressed', i === d.monde); b.onclick = function () { if (i > d.mondeMax) { A.jouer('vide'); toast('Termine le monde ' + i + ' pour débloquer ' + m.nom); return; } A.jouer('clic'); d.monde = i; S.ecrire(); REMPLIR.accueil(); $('monde-' + i).focus({ preventScroll: true }); A.musique(m, 'calme'); }; l.appendChild(b);
      });
      $('record').textContent = d.record ? 'Record : ' + n(d.record) : 'Première mission, soldat !';
      var m = d.missions.actives[0], def = C.missions[m.i]; $('mission-une').textContent = def.texte + ' (' + n(Math.min(m.fait, def.but)) + '/' + n(def.but) + ')';
      boutonVideo($('b-video100'));
    },
    boutique: function () {
      solde(); boutonVideo($('b-video100b')); $('note-boutique').hidden = pile.indexOf('pause') < 0;
      document.querySelectorAll('.onglet').forEach(function (o) { o.setAttribute('aria-selected', o.dataset.o === onglet); });
      var l = $('articles'), d = S.data, V = DT.World.vignettes(), foc = document.activeElement && document.activeElement.id; l.textContent = '';
      function carte(id, nom, info, prix, etat, img, action, extra) {
        var a = el('button', 'article ' + etat); a.id = 'art-' + id; var v = el('span', 'vue'); if (typeof img === 'string') { var i = new Image(); i.src = img; i.alt = ''; v.appendChild(i); } else if (img) v.appendChild(img); a.appendChild(v);
        var t = el('span', 'txt'); t.appendChild(el('strong', '', nom)); t.appendChild(el('small', '', info)); if (extra) t.appendChild(extra); a.appendChild(t); a.appendChild(el('span', 'prix', prix)); a.onclick = action; l.appendChild(a);
      }
      function achat(prix, f) { return function () { if (S.data.dollars < prix) { A.jouer('vide'); toast('Il te manque ' + n(prix - S.data.dollars) + ' $'); return; } S.data.dollars -= prix; f(); S.ecrire(); A.jouer('achat'); vibrer(20); REMPLIR.boutique(); }; }
      function equiper(k, id) { return function () { S.data[k] = id; S.ecrire(); A.jouer('arme'); REMPLIR.boutique(); }; }
      if (onglet === 'soldats') Object.keys(C.soldats).forEach(function (id) { var s = C.soldats[id], a = d.soldats.indexOf(id) >= 0; carte(id, s.nom, s.info, a ? (d.soldat === id ? 'Équipé' : 'Choisir') : n(s.prix) + ' $', a ? (d.soldat === id ? 'equipe' : 'possede') : d.dollars >= s.prix ? '' : 'cher', V[id], a ? equiper('soldat', id) : achat(s.prix, function () { d.soldats.push(id); d.soldat = id; })); });
      if (onglet === 'armes') Object.keys(C.armes).forEach(function (id) { var s = C.armes[id], a = d.armes.indexOf(id) >= 0, t = s.tresor !== undefined; carte(id, s.nom, s.info, a ? (d.arme === id ? 'Équipée' : 'Choisir') : t ? 'À gagner' : n(s.prix) + ' $', a ? (d.arme === id ? 'equipe' : 'possede') : t ? 'cher' : d.dollars >= s.prix ? '' : 'cher', V[id], a ? equiper('arme', id) : t ? function () { A.jouer('vide'); toast('Bats le boss de ' + C.mondes[s.tresor].nom + ' pour la gagner'); } : achat(s.prix, function () { d.armes.push(id); d.arme = id; })); });
      if (onglet === 'ameliorations') Object.keys(C.ameliorations).forEach(function (id) { var s = C.ameliorations[id], k = d.ameliorations[id], max = k >= s.prix.length, j = el('span', 'crans'); for (var i = 0; i < s.prix.length; i++) j.appendChild(el('i', i < k ? 'plein' : '')); carte(id, s.nom, s.info + ' par niveau', max ? 'Maximum' : n(s.prix[k]) + ' $', max ? 'equipe' : d.dollars >= s.prix[k] ? '' : 'cher', icone({ vie: 'soin', bouclier: 'bouclier', degats: 'grenade', bonus: 'turbo' }[id], { vie: '#4ade80', bouclier: '#38bdf8', degats: '#a3e635', bonus: '#fb923c' }[id]), max ? function () {} : achat(s.prix[k], function () { d.ameliorations[id]++; }), j); });
      if (foc && $(foc)) $(foc).focus({ preventScroll: true });
    },
    missions: function () {
      var l = $('liste-missions'); l.textContent = '';
      S.data.missions.actives.forEach(function (m) { var d = C.missions[m.i], f = Math.min(1, m.fait / d.but), c = el('div', 'mission'), j = el('div', 'jauge'), b = el('i'); b.style.width = f * 100 + '%'; j.appendChild(b); c.appendChild(el('strong', '', d.texte)); c.appendChild(el('span', 'prix', '+' + n(d.prix) + ' $')); c.appendChild(j); c.appendChild(el('small', '', n(Math.min(m.fait, d.but)) + ' sur ' + n(d.but))); l.appendChild(c); });
      var s = S.data.stats; $('carriere').textContent = 'Carrière : ' + n(s.robots) + ' robots détruits, ' + n(s.metres) + ' m parcourus, ' + n(s.boss) + ' boss vaincus en ' + n(s.parties) + ' parties.';
    },
    scores: function () {
      var l = $('liste-scores'), t = DT.Leaderboard.liste(); l.textContent = '';
      if (!t.length) l.appendChild(el('p', 'vide', 'Aucun score pour le moment. Lance ta première partie !'));
      t.forEach(function (s, i) { var r = el('li', G.course && s.id === G.course.id ? 'moi' : ''); r.appendChild(el('b', '', String(i + 1))); r.appendChild(el('strong', '', n(s.score))); r.appendChild(el('span', '', n(s.metres) + ' m, ' + C.mondes[s.monde].nom)); r.appendChild(el('small', '', s.date ? new Date(s.date).toLocaleDateString('fr-FR') : '')); l.appendChild(r); });
    },
    reglages: function () {
      var r = S.data.reglages; [['b-musique', 'musique'], ['b-sons', 'sons'], ['b-vibre', 'vibrations'], ['b-ab', 'inverserAB'], ['b-auto', 'tirAuto'], ['b-invy', 'inverserY']].forEach(function (k) { $(k[0]).querySelector('span').textContent = r[k[1]] ? 'Oui' : 'Non'; $(k[0]).setAttribute('aria-pressed', r[k[1]]); });
      $('b-sensi').querySelector('span').textContent = r.sensibilite + ' sur 5'; $('b-qualite').querySelector('span').textContent = { auto: 'Automatique', basse: 'Rapide', haute: 'Haute' }[r.qualite]; $('b-confid').hidden = !DT.Ads.confidentialiteRequise(); $('b-effacer').querySelector('span').textContent = confirmer ? 'Appuie encore pour confirmer' : 'Tout remettre à zéro'; $('version').textContent = 'Version ' + C.version;
    },
    pause: function () { solde(); $('pause-infos').textContent = G.mondeActuel().nom + ', ' + n(G.course.stats.robots) + ' robots détruits. Score ' + n(G.course.score) + '. Tes ' + n(G.course.stats.pieces) + ' $ sont déjà dans ton porte-monnaie.'; },
    continuer: function () {
      solde(); $('chute-titre').textContent = 'Soldat à terre !'; var p = C.pieces.continuerPrix;
      $('chute-info').textContent = G.course.continuee ? 'Tu as déjà utilisé ta seconde chance.' : 'Une seconde chance, vie et gilet au complet ?';
      boutonVideo($('b-cont-video'), !G.course.continuee); $('b-cont-payer').hidden = G.course.continuee || S.data.dollars < p; $('b-cont-payer').querySelector('span').textContent = n(p) + ' $';
    },
    fin: function () {
      var c = G.course, s = c.stats, r = DT.Leaderboard.rang(c.id); solde(); $('fin-score').textContent = n(c.score); $('fin-titre').textContent = r === 1 ? 'Nouveau record !' : r ? 'Tu entres au classement : n° ' + r : 'Mission terminée';
      var l = $('fin-stats'); l.textContent = ''; [[n(s.robots), 'robots détruits'], [n(s.tetes), 'tirs critiques'], [n(s.boss), 'boss vaincus'], ['+' + n(s.pieces * (c.doublee ? 2 : 1)) + ' $', c.doublee ? 'gagnés, doublés' : 'gagnés']].forEach(function (k) { var d = el('div'); d.appendChild(el('strong', '', k[0])); d.appendChild(el('span', '', k[1])); l.appendChild(d); });
      boutonVideo($('b-doubler'), !c.doublee && s.pieces > 0);
    }
  };

  /* ================= Navigation clavier / manette ================= */
  function boutons() { var e = ecran && $('e-' + ecran); return e ? Array.prototype.filter.call(e.querySelectorAll('button'), function (b) { return !b.hidden && !b.disabled && b.offsetParent !== null; }) : []; }
  function naviguer(dir) {
    var l = boutons(), f = document.activeElement; if (!l.length) return; if (l.indexOf(f) < 0) { l[0].focus(); return; }
    var r = f.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, best = null, bs = 1e9;
    l.forEach(function (b) {
      if (b === f) return; var q = b.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy, p, o;
      if (dir === 'gauche' || dir === 'droite') { p = dir === 'droite' ? dx : -dx; o = Math.max(0, Math.abs(dy) - (q.height + r.height) / 2 + 4); } else { p = dir === 'bas' ? dy : -dy; o = Math.max(0, Math.abs(dx) - (q.width + r.width) / 2 + 4); }
      if (p < 6) return; var s = p + o * 3 + (dir === 'haut' || dir === 'bas' ? Math.abs(dx) : Math.abs(dy)) * 0.15; if (s < bs) { bs = s; best = b; }
    });
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); A.jouer('voie'); }
  }

  /* ================= Affichage en course ================= */
  function texte(id, v) { if (hud[id] !== v) { hud[id] = v; $(id).textContent = v; } }
  function largeurJ(id, v) { v = Math.round(Math.max(0, Math.min(1, v)) * 200) / 2; if (hud[id] !== v) { hud[id] = v; $(id).style.width = v + '%'; } }
  function classe(id, c, on) { on = !!on; if (hud[id + c] !== on) { hud[id + c] = on; $(id).classList.toggle(c, on); } }
  function majHud() {
    var p = G.joueur, s = p.sacs[p.main], a = C.armes[s.id], m = G.multiplicateur(), b = p.bouclier / p.bouclierMax;
    largeurJ('j-vie', p.vie / p.vieMax); texte('t-vie', String(Math.ceil(p.vie))); classe('h-etat', 'danger', p.vie < p.vieMax * 0.3); b = Math.round(b * 60); if (hud.gi !== b) { hud.gi = b; $('g-niveau').setAttribute('y', 3 + 70 * (1 - b / 60)); }
    texte('t-score', n(G.course.score)); texte('t-dollars', n(G.course.stats.pieces) + ' $'); texte('t-combo', 'x' + m); classe('t-combo', 'actif', m > 1);
    texte('t-arme', a.nom); if (hud.ca !== a.couleur) { hud.ca = a.couleur; $('h-arme').style.setProperty('--a', a.couleur); } texte('t-mun', p.recharge > 0 ? 'Recharge' : String(s.mun)); texte('t-reserve', p.recharge > 0 ? '' : s.reserve < 0 ? '/ \u221e' : '/ ' + s.reserve); classe('h-arme', 'faible', s.mun <= a.chargeur * 0.25);
    texte('t-gren', String(p.grenades)); classe('b-grenade', 'vide', !p.grenades); classe('b-viser', 'actif', p.viser || G.entree.viser); classe('b-accroupir', 'actif', p.accroupi);
    var M = G.mondeActuel(), r = G.restants(); classe('h-boss', 'visible', G.boss); classe('h-vague', 'cache', G.boss); if (G.boss) { texte('t-boss', G.boss.nom); largeurJ('j-boss', G.boss.vie / G.boss.vieMax); }
    texte('t-vague', G.phase === 'vague' ? 'Vague ' + G.vague + ' sur ' + M.vagues.length + ' : ' + r + (r > 1 ? ' robots' : ' robot') : G.phase === 'tresor' ? 'Ramasse le trésor' : G.vague >= M.vagues.length ? 'Le boss arrive' : 'Prépare-toi');
    if (hud.lu !== DT.World.lunette) { hud.lu = DT.World.lunette; document.body.classList.toggle('lunette', hud.lu); }
    var e = Object.keys(G.effets), cle = e.join(); if (hud.eff !== cle) { hud.eff = cle; var z = $('effets'); z.textContent = ''; Object.keys(hud).forEach(function (k) { if (k.indexOf('eff-') === 0) delete hud[k]; }); e.forEach(function (k) { var d = el('div', 'effet'); d.style.setProperty('--a', C.bonus[k].couleur); d.appendChild(icone(k, C.bonus[k].couleur)); var i = el('i'); i.id = 'eff-' + k; d.appendChild(i); d.title = C.bonus[k].nom; z.appendChild(d); }); }
    e.forEach(function (k) { largeurJ('eff-' + k, G.effets[k] / (C.bonus[k].duree * G.equipement.bonus)); });
  }
  function radar() {
    var p = G.joueur, R = 110, k = 100 / 32, s = Math.sin(p.yaw), c = Math.cos(p.yaw); rx.clearRect(0, 0, 220, 220); rx.save(); rx.translate(R, R); rx.fillStyle = 'rgba(28,30,26,.55)'; rx.beginPath(); rx.arc(0, 0, 104, 0, 7); rx.fill(); rx.clip();
    function pt(x, z) { x -= p.x; z -= p.z; return [(x * c - z * s) * k, (x * s + z * c) * k]; }
    rx.fillStyle = 'rgba(235,228,205,.28)'; G.carte.box.forEach(function (b) { if (b.x1 - b.x0 < 1 && b.z1 - b.z0 < 1) return; rx.beginPath(); [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]].forEach(function (q, i) { q = pt(q[0], q[1]); rx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); rx.fill(); });
    function rond(o, coul, r) { var q = pt(o.x, o.z), l = Math.hypot(q[0], q[1]); if (l > 96) { q[0] *= 96 / l; q[1] *= 96 / l; } rx.fillStyle = coul; rx.beginPath(); rx.arc(q[0], q[1], r, 0, 7); rx.fill(); }
    G.objets.forEach(function (o) { if (o.type === 'arme') rond(o, '#ffd257', 5); else if (o.type === 'tresor') rond(o, '#ffd257', 9); else if (o.type !== 'piece') rond(o, '#7fe09a', 4); }); G.allies.forEach(function (o) { rond(o, '#7cc8ff', 6); }); G.robots.forEach(function (o) { rond(o, '#ff4a3a', 6); }); if (G.boss) rond(G.boss, '#ff4a3a', 12);
    rx.restore(); rx.fillStyle = '#fff'; rx.beginPath(); rx.moveTo(R, R - 11); rx.lineTo(R + 8, R + 8); rx.lineTo(R, R + 3); rx.lineTo(R - 8, R + 8); rx.fill(); rx.strokeStyle = '#f2f2ec'; rx.lineWidth = 5; rx.beginPath(); rx.arc(R, R, 104, 0, 7); rx.stroke();
  }
  var touche = { t: 0, c: false, m: false }, coups = [];
  function viseur(w, h) {
    var p = G.joueur, a = C.armes[p.sacs[p.main].id], cx = w / 2, cy = h / 2, rouge = G.surCible;
    if (DT.World.lunette) {
      var r = Math.min(w, h) * 0.44; x2.fillStyle = '#050505'; x2.beginPath(); x2.rect(0, 0, w, h); x2.arc(cx, cy, r, 0, 7, true); x2.fill(); var g = x2.createRadialGradient(cx, cy, r * 0.8, cx, cy, r); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.75)'); x2.fillStyle = g; x2.beginPath(); x2.arc(cx, cy, r, 0, 7); x2.fill();
      x2.strokeStyle = 'rgba(10,10,10,.9)'; x2.lineWidth = 1.4; x2.beginPath(); x2.moveTo(cx - r, cy); x2.lineTo(cx + r, cy); x2.moveTo(cx, cy - r); x2.lineTo(cx, cy + r); for (var i = 1; i < 6; i++) { x2.moveTo(cx - 6, cy + i * r * 0.13); x2.lineTo(cx + 6, cy + i * r * 0.13); x2.moveTo(cx + i * r * 0.13, cy - 6); x2.lineTo(cx + i * r * 0.13, cy + 6); x2.moveTo(cx - i * r * 0.13, cy - 6); x2.lineTo(cx - i * r * 0.13, cy + 6); } x2.stroke(); x2.lineWidth = 5; x2.beginPath(); x2.moveTo(cx - r, cy); x2.lineTo(cx - r * 0.68, cy); x2.moveTo(cx + r * 0.68, cy); x2.lineTo(cx + r, cy); x2.moveTo(cx, cy + r * 0.68); x2.lineTo(cx, cy + r); x2.stroke(); x2.fillStyle = rouge ? '#ff2a1c' : '#e8432f'; x2.beginPath(); x2.arc(cx, cy, 2.4, 0, 7); x2.fill();
    } else if (p.vise < 0.75) {
      var e = 7 + (a.disp * 260 + p.chaleur * 9 + Math.min(1, p.vitesse / 6) * 7 + (p.sol ? 0 : 9)) * (p.accroupi ? 0.7 : 1) * (1 - p.vise), L = 9; x2.globalAlpha = 1 - p.vise; [['rgba(0,0,0,.6)', 4.4], [rouge ? '#ff4433' : '#f8f8f2', 2.2]].forEach(function (q) { x2.strokeStyle = q[0]; x2.lineWidth = q[1]; x2.beginPath(); x2.moveTo(cx - e - L, cy); x2.lineTo(cx - e, cy); x2.moveTo(cx + e, cy); x2.lineTo(cx + e + L, cy); x2.moveTo(cx, cy - e - L); x2.lineTo(cx, cy - e); x2.moveTo(cx, cy + e); x2.lineTo(cx, cy + e + L); x2.stroke(); }); x2.fillStyle = rouge ? '#ff4433' : '#fff'; x2.fillRect(cx - 1, cy - 1, 2, 2); x2.globalAlpha = 1;
    }
    if (touche.t > 0) { x2.strokeStyle = touche.m ? '#ff4a3a' : touche.c ? '#ffd84d' : '#fff'; x2.lineWidth = touche.m ? 3.4 : 2.4; x2.globalAlpha = Math.min(1, touche.t * 7); x2.beginPath(); [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (q) { x2.moveTo(cx + q[0] * 9, cy + q[1] * 9); x2.lineTo(cx + q[0] * 18, cy + q[1] * 18); }); x2.stroke(); x2.globalAlpha = 1; }
    if (p.recharge > 0) { x2.strokeStyle = 'rgba(0,0,0,.5)'; x2.lineWidth = 5; x2.beginPath(); x2.arc(cx, cy, 27, 0, 7); x2.stroke(); x2.strokeStyle = '#ffd257'; x2.lineWidth = 3; x2.beginPath(); x2.arc(cx, cy, 27, -1.57, -1.57 + 6.283 * (1 - p.recharge / p.rechargeMax)); x2.stroke(); }
  }
  function reperes(w, h, dt) {
    var W = DT.World, l = [], p = G.joueur; G.objets.forEach(function (o) { if (o.type === 'tresor') l.push([o.x, 2.6, o.z, '#ffd257', 'Trésor']); }); if (G.phase === 'vague' && !G.aCreer && G.robots.length <= 3) G.robots.forEach(function (r) { l.push([r.x, r.y + 2.3, r.z, '#ff5a48', '']); }); if (G.boss) l.push([G.boss.x, 7, G.boss.z, '#ff5a48', '']);
    l.forEach(function (q) { var e = W.repere(q[0], q[1], q[2], 70), d = Math.round(Math.hypot(q[0] - p.x, q[2] - p.z)); x2.save(); x2.translate(e.x, e.y); x2.rotate(e.bord ? e.a : Math.PI / 2); x2.fillStyle = q[3]; x2.strokeStyle = 'rgba(0,0,0,.65)'; x2.lineWidth = 2; x2.beginPath(); x2.moveTo(12, 0); x2.lineTo(-7, -9); x2.lineTo(-3, 0); x2.lineTo(-7, 9); x2.closePath(); x2.stroke(); x2.fill(); x2.restore(); x2.font = '800 15px "Roboto Condensed","Arial Narrow",Arial,sans-serif'; x2.textAlign = 'center'; x2.lineWidth = 3.5; x2.strokeStyle = 'rgba(0,0,0,.7)'; var t = (q[4] ? q[4] + ' ' : '') + d + ' m'; x2.strokeText(t, e.x, e.y - 15); x2.fillText(t, e.x, e.y - 15); });
    for (var i = coups.length - 1; i >= 0; i--) { var c = coups[i]; c.t -= dt; if (c.t <= 0) { coups.splice(i, 1); continue; } var a = Math.atan2(c.x - p.x, c.z - p.z) - (p.yaw + Math.PI), R = Math.min(w, h) * 0.27; x2.save(); x2.translate(w / 2, h / 2); x2.rotate(-a); x2.globalAlpha = Math.min(1, c.t * 2); x2.strokeStyle = c.b ? '#8fd0ff' : '#ff3528'; x2.lineWidth = 9; x2.beginPath(); x2.arc(0, 0, R, -1.57 - 0.32, -1.57 + 0.32); x2.stroke(); x2.restore(); }
  }
  function surimpression(dt) {
    var w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1); if (sur.width !== Math.round(w * d) || sur.height !== Math.round(h * d)) { sur.width = Math.round(w * d); sur.height = Math.round(h * d); }
    x2.setTransform(d, 0, 0, d, 0, 0); x2.clearRect(0, 0, w, h); if ((G.etat !== 'course' && G.etat !== 'decompte') || ecran) { barres.length = chiffres.length = coups.length = 0; return; }
    if (touche.t > 0) touche.t -= dt; viseur(w, h); reperes(w, h, dt);
    barres.forEach(function (b) { x2.fillStyle = 'rgba(0,0,0,.65)'; x2.fillRect(b.x - 22, b.y, 44, 6); x2.fillStyle = '#ff3b30'; x2.fillRect(b.x - 21, b.y + 1, 42 * b.v, 4); }); barres.length = 0;
    x2.textAlign = 'center'; x2.lineJoin = 'round';
    for (var i = chiffres.length - 1; i >= 0; i--) { var c = chiffres[i]; c.t += dt; if (c.t > 0.7) { chiffres.splice(i, 1); continue; } x2.globalAlpha = Math.min(1, (0.7 - c.t) * 4); x2.font = '800 ' + (c.k ? 21 : 15) + 'px "Roboto Condensed","Arial Narrow",Arial,sans-serif'; x2.lineWidth = 4; x2.strokeStyle = 'rgba(0,0,0,.7)'; x2.fillStyle = c.k === 'points' ? '#7dffb0' : c.k ? '#ffe066' : '#fff'; x2.strokeText(c.n, c.x, c.y - c.t * 46); x2.fillText(c.n, c.x, c.y - c.t * 46); } x2.globalAlpha = 1;
  }
  function toast(t, coul) { var e = $('toast'); e.textContent = t; e.style.setProperty('--a', coul || '#7dd3fc'); e.classList.add('visible'); toastT = 2.2; }
  function annonce(gros, petit, coul, duree) { $('ann-gros').textContent = gros; $('ann-petit').textContent = petit || ''; $('annonce').style.setProperty('--a', coul || '#7dd3fc'); $('annonce').classList.remove('visible'); void $('annonce').offsetWidth; $('annonce').classList.add('visible'); annonceT = duree || 2; }
  var ordreT = 0; function ordre(t) { var e = $('ordre'); e.textContent = t; e.classList.remove('visible'); void e.offsetWidth; e.classList.add('visible'); ordreT = 0.9; }

  /* ---- Aide de la première partie ---- */
  var AIDE = [
    { tactile: 'Le joystick à gauche pour te déplacer', clavier: 'ZQSD (ou WASD) pour te déplacer, Maj pour courir', manette: 'Stick gauche pour te déplacer, appuie dessus pour courir' },
    { tactile: 'Glisse le doigt à droite de l’écran pour viser', clavier: 'Bouge la souris pour viser. Sans souris : flèches et touche F', manette: 'Stick droit pour viser' },
    { tactile: 'La grosse balle pour tirer. Vise la tête !', clavier: 'Clic gauche pour tirer, clic droit pour viser. Vise la tête !', manette: 'RT (R2) pour tirer, LT (L2) pour viser. Vise la tête !' },
    { tactile: 'Mets-toi à couvert : accroupis-toi, ton gilet se répare seul', clavier: 'C : s’accroupir. Espace : sauter. G : grenade. R : recharger', manette: 'B (Rond) : à couvert. A (Croix) : sauter. LB (L1) : grenade' }];
  var aideM = 0;
  function aide(i) { aideEtape = i; aideT = 0; aideM = 0; var on = i >= 0 && i < AIDE.length; $('aide').classList.toggle('visible', on); if (on) $('aide').textContent = AIDE[i][entree]; else if (i >= AIDE.length) { aideEtape = -1; S.data.aide = true; S.ecrire(); } }
  function suivreAide(dt) {
    if (aideEtape < 0 || G.etat !== 'course') return; aideT += dt; var e = G.entree; if (aideEtape === 0) aideM += Math.hypot(e.x, e.y) * dt * 2; if (aideEtape === 2 && e.tir) aideM += dt * 3;
    if (aideT > (aideEtape === 3 ? 6 : 10) || (aideT > 1.5 && aideM > 1)) aide(aideEtape + 1);
  }
  function agir(a) { G.action(a); }

  /* ---- Commandes continues : clavier, souris, joystick tactile, manette ---- */
  var tenues = {}, sourisTir = false, sourisVise = false, sourisB = null, verrou = false, voulu = 0, manche = { x: 0, y: 0 }, tirDoigt = false, pad = { x: 0, y: 0, vx: 0, vy: 0, tir: false, viser: false, sprint: false };
  function sensi() { return [0.45, 0.7, 1, 1.4, 1.9][S.data.reglages.sensibilite - 1]; }
  function regarder(dx, dy, k) { var p = G.joueur; if (!p) return; k *= sensi() * (1 - p.vise * (1 - 1 / C.armes[p.sacs[p.main].id].zoom)); G.tourner(dx * k, dy * k * (S.data.reglages.inverserY ? -1 : 1)); if (aideEtape === 1) aideM += Math.abs(dx * k) + Math.abs(dy * k); }
  function relacher() { tenues = {}; sourisTir = sourisVise = tirDoigt = false; sourisB = null; manche.x = manche.y = 0; pad.x = pad.y = pad.vx = pad.vy = 0; pad.tir = pad.viser = pad.sprint = false; var b = $('manche').querySelector('b'); b.style.transform = ''; document.querySelectorAll('.rond.presse').forEach(function (r) { r.classList.remove('presse'); }); }
  function majEntree(dt) {
    var e = G.entree, t = tenues; e.mode = entree === 'tactile' ? 'tactile' : entree === 'manette' ? 'manette' : 'souris'; if (G.etat !== 'course' && G.etat !== 'decompte') return;
    if (entree === 'manette') { e.x = pad.x; e.y = pad.y; e.tir = pad.tir; e.viser = pad.viser; e.sprint = pad.sprint; if (pad.vx || pad.vy) regarder(pad.vx, pad.vy, C.visee.manette * dt); }
    else if (entree === 'tactile') { e.x = manche.x; e.y = manche.y; e.tir = tirDoigt; e.viser = false; e.sprint = false; }
    else {
      e.x = (t.KeyD ? 1 : 0) - (t.KeyA ? 1 : 0); e.y = (t.KeyW || t.ArrowUp ? 1 : 0) - (t.KeyS || t.ArrowDown ? 1 : 0); e.sprint = !!(t.ShiftLeft || t.ShiftRight); e.tir = sourisTir || !!t.KeyF || !!t.Enter; e.viser = sourisVise || !!t.KeyV;
      var g = (t.ArrowRight ? 1 : 0) - (t.ArrowLeft ? 1 : 0), v = (t.PageDown ? 1 : 0) - (t.PageUp ? 1 : 0); if (g || v) regarder(g, v, 2 * dt);
      if (!verrou && sourisB && G.etat === 'course') { var bx = sourisB.x / innerWidth, by = sourisB.y / innerHeight, q = 0.12; if (bx < q || bx > 1 - q || by < q || by > 1 - q) regarder(bx < q ? bx / q - 1 : bx > 1 - q ? (bx - 1 + q) / q : 0, (by < q ? by / q - 1 : by > 1 - q ? (by - 1 + q) / q : 0) * 0.6, 2.4 * dt); }
    }
    if (G.etat !== 'course') e.tir = false;
  }
  function verrouiller() { if (entree !== 'clavier' || ecran || verrou) return; var z = $('zone'); if (!z.requestPointerLock) return; try { var r = z.requestPointerLock(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  function deverrouiller() { relacher(); voulu = 1; if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); }

  /* ================= Branchements ================= */
  function brancher() {
    function clic(id, f) { $(id).onclick = function () { A.init(); A.jouer('clic'); f(); }; }
    clic('b-jouer', lancer); clic('b-boutique', function () { montrer('boutique'); }); clic('b-missions', function () { montrer('missions'); }); clic('b-scores', function () { montrer('scores'); }); clic('b-reglages', function () { montrer('reglages'); });
    document.querySelectorAll('.b-retour').forEach(function (b) { b.onclick = function () { A.init(); retour(); }; });
    document.querySelectorAll('.onglet').forEach(function (b) { b.onclick = function () { A.init(); A.jouer('clic'); onglet = b.dataset.o; REMPLIR.boutique(); }; });
    clic('b-pause', function () { G.pause(); }); clic('b-reprendre', reprendre); clic('b-p-boutique', function () { montrer('boutique'); }); clic('b-p-missions', function () { montrer('missions'); }); clic('b-p-reglages', function () { montrer('reglages'); });
    clic('b-recommencer', function () { clore(); lancer(); }); clic('b-quitter', function () { G.quitter(); });
    clic('b-cont-payer', function () { if (S.depenser(C.pieces.continuerPrix)) { montrer(null); G.continuer(); verrouiller(); } }); clic('b-cont-video', function () { DT.Ads.video(function (ok) { if (ok) { montrer(null); G.continuer(); verrouiller(); } else { toast('Vidéo non terminée : pas de récompense'); REMPLIR.continuer(); } }); }); clic('b-abandon', function () { G.terminer(); });
    clic('b-rejouer', lancer); clic('b-f-accueil', versAccueil); clic('b-f-boutique', function () { montrer('boutique'); });
    clic('b-doubler', function () { var c = G.course; DT.Ads.video(function (ok) { if (ok && !c.doublee) { c.doublee = true; S.gagner(c.stats.pieces); A.jouer('victoire'); } else if (!ok) toast('Vidéo non terminée : pas de récompense'); REMPLIR.fin(); }); });
    ['b-video100', 'b-video100b'].forEach(function (id) { clic(id, function () { DT.Ads.video(function (ok) { if (ok) { S.gagner(C.pubs.piecesVideo); A.jouer('achat'); toast('+' + C.pubs.piecesVideo + ' $', '#ffd84d'); } else toast('Vidéo non terminée : pas de récompense'); if (REMPLIR[ecran]) REMPLIR[ecran](); }); }); });
    [['b-musique', 'musique'], ['b-sons', 'sons'], ['b-vibre', 'vibrations'], ['b-ab', 'inverserAB'], ['b-auto', 'tirAuto'], ['b-invy', 'inverserY']].forEach(function (k) { clic(k[0], function () { S.data.reglages[k[1]] = !S.data.reglages[k[1]]; S.ecrire(); A.regler(); REMPLIR.reglages(); if (k[1] === 'vibrations') vibrer(30); }); });
    clic('b-sensi', function () { var r = S.data.reglages; r.sensibilite = r.sensibilite % 5 + 1; S.ecrire(); REMPLIR.reglages(); });
    clic('b-qualite', function () { var q = ['auto', 'haute', 'basse'], r = S.data.reglages; r.qualite = q[(q.indexOf(r.qualite) + 1) % 3]; S.ecrire(); DT.World.qualite(); REMPLIR.reglages(); }); clic('b-confid', DT.Ads.confidentialite);
    clic('b-effacer', function () { if (!confirmer) { confirmer = 1; REMPLIR.reglages(); return; } confirmer = 0; if (pile.indexOf('pause') >= 0) { toast('Quitte d’abord la partie en cours'); REMPLIR.reglages(); return; } S.effacer(); toast('Progression effacée'); REMPLIR.reglages(); });
    // Souris : regarder, tirer, viser ; molette : changer d'arme
    var z = $('zone'), doigts = {}, mancheId = null, M = $('manche'), boule = M.querySelector('b'), base = { x: 0, y: 0 };
    document.addEventListener('pointerlockchange', function () { var v = !!document.pointerLockElement; if (verrou && !v && !voulu && !ecran) G.pause(); verrou = v; if (v) voulu = 0; });
    window.addEventListener('mousemove', function (e) { if (ecran || entree === 'tactile') return; if (entree === 'manette') { if (Math.abs(e.movementX) + Math.abs(e.movementY) < 6) return; modeEntree('clavier'); } if (!verrou) sourisB = { x: e.clientX, y: e.clientY }; var mx = Math.max(-160, Math.min(160, e.movementX || 0)), my = Math.max(-160, Math.min(160, e.movementY || 0)); regarder(mx, my, C.visee.souris); });
    window.addEventListener('mouseup', function (e) { if (e.button === 0) sourisTir = false; if (e.button === 2) sourisVise = false; });
    document.addEventListener('mouseleave', function () { sourisB = null; });
    z.addEventListener('wheel', function (e) { if (Math.abs(e.deltaY) > 3 && !(z.roue > Date.now())) { z.roue = Date.now() + 260; agir('changer'); } }, { passive: true });
    // Tactile : joystick dans la moitié gauche, regard partout ailleurs
    function placerManche(e) { var k = Math.max(1, M.getBoundingClientRect().width * 0.36), dx = (e.clientX - base.x) / k, dy = (e.clientY - base.y) / k, l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } if (l < 0.14) dx = dy = 0; manche.x = dx; manche.y = -dy; boule.style.transform = 'translate(' + dx * 62 + 'px,' + dy * 62 + 'px)'; }
    function finDoigt(e) { if (doigts[e.pointerId] === undefined) return; delete doigts[e.pointerId]; if (mancheId === e.pointerId) { mancheId = null; manche.x = manche.y = 0; boule.style.transform = ''; } }
    z.addEventListener('pointerdown', function (e) {
      A.init(); e.preventDefault(); if (e.pointerType === 'mouse') { modeEntree('clavier'); if (!verrou) { voulu = 0; verrouiller(); sourisB = { x: e.clientX, y: e.clientY }; } if (e.button === 0) sourisTir = true; if (e.button === 2) sourisVise = true; return; }
      modeEntree('tactile'); try { z.setPointerCapture(e.pointerId); } catch (q) {} doigts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var r = M.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; if (mancheId === null && e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.38) { mancheId = e.pointerId; base = Math.hypot(e.clientX - cx, e.clientY - cy) < r.width * 0.62 ? { x: cx, y: cy } : { x: e.clientX, y: e.clientY }; placerManche(e); }
    });
    function glisser(e) { var o = doigts[e.pointerId]; if (!o) return; if (e.pointerId === mancheId) { placerManche(e); return; } var k = C.visee.tactile * Math.min(1.5, 700 / Math.max(innerWidth, innerHeight) + 0.45); regarder(e.clientX - o.x, e.clientY - o.y, k); o.x = e.clientX; o.y = e.clientY; }
    z.addEventListener('pointermove', glisser); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (k) { z.addEventListener(k, finDoigt); });
    // Boutons ronds : le bouton de tir permet aussi de viser en glissant
    [['b-grenade', 'grenade'], ['b-changer', 'changer'], ['b-recharger', 'recharger'], ['b-viser', 'viser'], ['b-accroupir', 'accroupir'], ['b-sauter', 'sauter'], ['b-tir', null]].forEach(function (q) {
      var b = $(q[0]); b.tabIndex = -1;
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); A.init(); if (e.pointerType !== 'mouse') modeEntree('tactile'); b.classList.add('presse'); try { b.setPointerCapture(e.pointerId); } catch (x) {} doigts[e.pointerId] = { x: e.clientX, y: e.clientY }; if (q[1]) agir(q[1]); else if (e.pointerType === 'mouse') sourisTir = true; else tirDoigt = true; });
      b.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') glisser(e); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (k) { b.addEventListener(k, function (e) { finDoigt(e); b.classList.remove('presse'); if (!q[1]) { tirDoigt = false; sourisTir = false; } }); });
    });

    // Clavier (positions des touches : ZQSD sur AZERTY, WASD sur QWERTY)
    var ACTIONS = { Space: 'sauter', KeyC: 'accroupir', KeyG: 'grenade', KeyR: 'recharger', KeyQ: 'changer', KeyE: 'changer', Digit1: 'arme1', Digit2: 'arme2' }, TENIR = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, ShiftLeft: 1, ShiftRight: 1, KeyF: 1, Enter: 1, KeyV: 1, PageUp: 1, PageDown: 1 };
    var NAV = { ArrowLeft: 'gauche', KeyA: 'gauche', ArrowRight: 'droite', KeyD: 'droite', ArrowUp: 'haut', KeyW: 'haut', ArrowDown: 'bas', KeyS: 'bas' };
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return; A.init();
      if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) { if (ecran) retour(); else G.pause(); } return; }
      if (!ecran) { var a = ACTIONS[e.code]; if (!a && !TENIR[e.code]) return; e.preventDefault(); if (e.repeat) return; modeEntree('clavier'); if (a) agir(a); else tenues[e.code] = true; return; }
      if (NAV[e.code]) { e.preventDefault(); modeEntree('clavier'); naviguer(NAV[e.code]); }
    });
    window.addEventListener('keyup', function (e) { delete tenues[e.code]; });
    window.addEventListener('blur', function () { relacher(); if (!DT.Ads.enCours()) G.pause(); });
    window.addEventListener('pointerdown', function () { A.init(); }, true);
    window.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) arrierePlan(); else A.reprendre(); });
    window.addEventListener('pagehide', function () { arrierePlan(); }); window.addEventListener('pageshow', function () { A.reprendre(); });
  }
  function clore() { G.pause(); G.quitter(); }
  function arrierePlan() { if (!G.pause() && G.course && !G.course.finie) G.verser(); A.suspendre(); }
  function modeEntree(m) { if (entree === m) return; entree = m; document.body.dataset.entree = m; relacher(); if (aideEtape >= 0) $('aide').textContent = AIDE[aideEtape][entree]; }

  function ecouter() {
    var mus = function () { A.musique(G.mondeActuel(), G.boss ? 'boss' : G.phase === 'vague' ? 'course' : 'calme'); };
    G.sur('depart', function () { hud = {}; $('effets').textContent = ''; coups.length = 0; aide(S.data.aide ? -1 : 0); });
    G.sur('monde', function (e) { annonce('Monde ' + (e.niveau % 4 + 1), e.monde.nom + (e.niveau > 3 ? ', difficulté +' + Math.floor(e.niveau / 4) : ''), e.monde.accent, 2.2); mus(); });
    G.sur('pause', function () { $('decompte').classList.remove('visible'); montrer('pause'); A.musique(G.mondeActuel(), 'calme'); });
    G.sur('decompte', function (s) { var e = $('decompte'); if (!verrou) { voulu = 0; verrouiller(); } if (s === 0) { e.textContent = 'GO'; A.jouer('go'); mus(); setTimeout(function () { e.classList.remove('visible'); }, 450); } else { e.textContent = s; A.jouer('bip'); } e.classList.remove('visible'); void e.offsetWidth; e.classList.add('visible'); });
    G.sur('chute', function () { A.jouer('defaite'); A.silence(); deverrouiller(); vibrer([80, 60, 160]); setTimeout(function () { if (G.etat === 'chute' && !ecran) { if (G.course.continuee) G.terminer(); else montrer('continuer'); } }, 1100); });
    G.sur('fin', function () { texte('b-rejouer', 'Rejouer le monde ' + (S.data.monde + 1)); montrer('fin'); pile = []; A.musique(G.mondeActuel(), 'calme'); });
    G.sur('quitter', function () { montrer('accueil'); pile = []; A.musique(C.mondes[S.data.monde], 'calme'); });
    G.sur('mission', function (m) { toast('Mission accomplie : ' + m.texte + ' (+' + m.prix + ' $)', '#4ade80'); A.jouer('bonus'); });
    G.sur('boss', function (b) { annonce(b.nom, 'Vise la tête ou le cœur lumineux', G.mondeActuel().boss.lueur, 1.7); A.jouer('sirene'); mus(); });
    G.sur('boss-pose', function () { A.jouer('explosion'); vibrer(120); });
    G.sur('boss-vaincu', function (b) { annonce('Victoire', b.nom + ' est détruit', '#ffd84d', 2.2); A.jouer('explosion'); A.jouer('victoire'); vibrer([60, 40, 60, 40, 200]); mus(); });
    G.sur('tresor', function (e) { annonce(C.armes[e.arme].nom, e.neuve ? 'Arme puissante débloquée pour toujours !' : 'Arme puissante, +' + C.pieces.tresor + ' $', '#ffd84d', 3); A.jouer('victoire'); });
    G.sur('alerte', function (t) { A.jouer('alerte'); ordre(t === 'onde' ? 'Saute par-dessus l’onde !' : 'Missiles ! Bouge !'); });
    G.sur('vague', function (v) { annonce('Vague ' + v.n, v.n === v.sur ? 'Dernière vague avant le boss' : '', G.mondeActuel().accent, 1.8); A.jouer('sirene'); mus(); });
    G.sur('vague-finie', function (v) { annonce(v.n === v.sur ? 'Le boss approche' : 'Zone nettoyée', 'Recharge et ramasse les armes', '#7fe09a', 2.4); A.jouer('bonus'); mus(); });
    G.sur('bonus', function (e) { toast(e.nom, e.couleur); A.jouer(e.type === 'arme' ? 'arme' : 'bonus'); });
    G.sur('blesse', function (e) { coups.push({ x: e.x, z: e.z, t: 1.1, b: e.bouclier }); if (coups.length > 5) coups.shift(); A.jouer(e.bouclier ? 'bouclier' : 'blesse'); vibrer(35); var v = $('voile'); v.style.setProperty('--v', e.bouclier ? '70,180,255' : '255,30,40'); v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash'); });
    G.sur('tir', function (e) { A.jouer(C.armes[e.arme].son); });
    G.sur('degats', function (e) { if (!e.allie && !e.mort) A.jouer(e.critique ? 'critique' : 'touche'); });
    G.sur('arme', function () { A.jouer('recharge'); });
    // Sons placés dans l'espace : gauche ou droite, plus faibles au loin
    var LIEU = { explosion: 1, 'robot-detruit': 1, 'tir-robot': 1, 'tir-boss': 1, 'tir-allie': 1, 'tir-char': 1, missile: 1, onde: 1, rebond: 1 };
    function lieu(o) { var p = G.joueur; if (!o || !isFinite(o.x) || !isFinite(o.z) || !p) return 0; var dx = o.x - p.x, dz = o.z - p.z, D = Math.hypot(dx, dz) || 1; return { vol: Math.max(0.12, 1 / (1 + D * 0.045)), pan: Math.max(-0.85, Math.min(0.85, (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / D * Math.min(1, D / 5))) }; }
    var s = { saut: 'saut', glisse: 'glisse', atterrit: 'pas', piece: 'piece', explosion: 'explosion', 'robot-detruit': 'robotMort', recharge: 'recharge', 'recharge-fin': 'rechargeFin', morsure: 'choc', vide: 'vide', 'tir-robot': 'tirRobot', 'tir-boss': 'tirBoss', onde: 'onde', missile: 'roquette', grenade: 'saut', rebond: 'pas', siffle: 'siffle', 'tir-allie': 'allie', 'tir-char': 'pompe' };
    Object.keys(s).forEach(function (k) { G.sur(k, function (e) { A.jouer(s[k], LIEU[k] ? lieu(e && (e.r || e.a || e.char || e)) : 0); }); });
  }

  var dernier = 0, pasM = 0;
  function boucle(ts) {
    requestAnimationFrame(boucle); var dt = Math.min(0.05, (ts - dernier) / 1000 || 0); dernier = ts;
    DT.Gamepad.maj(dt); majEntree(dt);
    if (!document.hidden) {
      var reste = dt * DT.World.vitesseTemps(); while (reste > 0) { var p = Math.min(reste, 1 / 60); G.maj(p); reste -= p; }
      if (G.etat === 'course' || G.etat === 'decompte') { majHud(); radar(); var me = G.course.stats.metres; if (me < pasM) pasM = 0; if (G.joueur.sol && !(G.joueur.glisse > 0) && me - pasM > 2.3) { pasM = me; A.jouer('pas'); } }
      suivreAide(dt);
      DT.World.dessiner(dt); surimpression(dt);
    }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('visible'); } if (annonceT > 0) { annonceT -= dt; if (annonceT <= 0) $('annonce').classList.remove('visible'); } if (ordreT > 0) { ordreT -= dt; if (ordreT <= 0) $('ordre').classList.remove('visible'); }
  }

  DT.UI = {
    agir: agir, pad: pad, marque: function (c, m) { touche.t = m ? 0.3 : 0.18; touche.c = c; touche.m = m; }, naviguer: naviguer, retour: retour, toast: toast, modeEntree: modeEntree, arrierePlan: arrierePlan,
    valider: function () { var f = document.activeElement; if (ecran && f && f.tagName === 'BUTTON' && boutons().indexOf(f) >= 0) f.click(); else naviguer('bas'); },
    boutonStart: function () { if (ecran === 'pause') reprendre(); else if (!ecran) G.pause(); else if (ecran === 'accueil') $('b-jouer').click(); },
    retourAndroid: function () { if (ecran) return retour(); G.pause(); return true; },
    pubsChangees: function () { if (ecran && REMPLIR[ecran] && ecran !== 'boutique') { var f = document.activeElement && document.activeElement.id; REMPLIR[ecran](); if (f && $(f)) $(f).focus({ preventScroll: true }); } else if (ecran === 'boutique') boutonVideo($('b-video100b')); },
    chiffre: function (p, v, k) { if (!p) return; if (chiffres.length > 26) chiffres.shift(); chiffres.push({ x: p.x, y: p.y, n: k === 'points' ? v : '-' + v, k: k, t: 0 }); },
    barre: function (p, v, vu) { if (p && vu) barres.push({ x: p.x, y: p.y, v: v }); }
  };

  function erreur(t) { $('erreur').textContent = t; $('erreur').hidden = false; $('charge').hidden = true; }
  window.addEventListener('load', function () {
    S.charger();
    if (!window.THREE) { erreur('Le fichier lib/three.min.js est introuvable. Garde tout le dossier docs/ ensemble, puis rouvre index.html.'); return; }
    try { DT.World.init($('jeu')); } catch (e) { erreur('La 3D (WebGL) n’est pas disponible sur cet appareil. Mets à jour le navigateur ou active l’accélération graphique.'); if (window.console) console.error(e); return; }
    sur = $('surimpression'); x2 = sur.getContext('2d'); rx = $('radar').getContext('2d'); document.body.dataset.entree = entree = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 'tactile' : 'clavier';
    brancher(); ecouter(); montrer('accueil'); pile = []; A.musique(C.mondes[S.data.monde], 'calme'); requestAnimationFrame(boucle); $('charge').hidden = true;
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !DT.Ads.android) navigator.serviceWorker.register('sw.js').catch(function () {});
  });
})();
