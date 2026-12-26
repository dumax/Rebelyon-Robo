/* gamepad.js : manettes Xbox, PlayStation et Switch Pro, en jeu et dans les menus. */
(function () {
  'use strict';
  var DT = window.DT, avant = {}, active = -1, repete = { dir: null, t: 0 };

  function estSwitch(id) { return /057e|nintendo|switch|pro controller/i.test(id) && !/xbox|playstation|dualsense|dualshock/i.test(id); }
  /* Chaque manette est ramenée à : A valider/sauter, B retour/s'accroupir (selon les lettres gravées ; sur PlayStation : Croix et Rond). */
  function lire(p) {
    var b = function (i) { var x = p.buttons[i]; return !!x && (x.pressed || x.value > 0.5); }, a = p.axes || [], inv = estSwitch(p.id || '') !== !!DT.Save.data.reglages.inverserAB;
    var x = a[0] || 0, y = a[1] || 0, h = p.mapping !== 'standard' && a.length > 9 ? a[9] : 9;   // croix « chapeau » des manettes non standard
    var e = {
      A: b(inv ? 1 : 0), B: b(inv ? 0 : 1), X: b(2), Y: b(3), L1: b(4), R1: b(5), L2: b(6), R2: b(7), L3: b(10), R3: b(11), start: b(9),
      gauche: b(14) || (x < -0.55 && Math.abs(x) > Math.abs(y)), droite: b(15) || (x > 0.55 && Math.abs(x) > Math.abs(y)),
      haut: b(12) || (y < -0.55 && Math.abs(y) >= Math.abs(x)), bas: b(13) || (y > 0.55 && Math.abs(y) >= Math.abs(x))
    };
    if (h >= -1.05 && h <= 1.05) { if (h < -0.6 || h > 0.9) e.haut = true; else if (h > -0.55 && h < -0.1) e.droite = true; else if (h > 0 && h < 0.45) e.bas = true; else if (h > 0.6 && h < 0.9) e.gauche = true; }
    return e;
  }
  /* Sticks avec zone morte et réponse progressive. */
  function axes(p) { var a = p.axes || [], f = function (i, j) { var x = a[i] || 0, y = a[j] || 0, l = Math.hypot(x, y), k; if (l < 0.16) return [0, 0]; k = Math.min(1, (l - 0.16) / 0.8); return [x / l * k, y / l * k]; }, g = f(0, 1), d = p.mapping === 'standard' || a.length < 6 ? f(2, 3) : f(2, 5), c = function (v) { return Math.sign(v) * Math.pow(Math.abs(v), 1.7); }; return [g[0], g[1], c(d[0]), c(d[1])]; }
  function manettes() { try { return Array.prototype.slice.call(navigator.getGamepads ? navigator.getGamepads() : []); } catch (e) { return []; } }

  function maj(dt) {
    if (DT.Ads.enCours()) return;
    manettes().forEach(function (p) {
      if (!p || !p.connected) return;
      var e = lire(p), v = avant[p.index] || e, front = function (k) { return e[k] && !v[k]; }, U = DT.UI;
      avant[p.index] = e;
      if (Object.keys(e).some(front)) { active = p.index; DT.Audio.init(); U.modeEntree('manette'); }
      if (front('start')) { U.boutonStart(); return; }
      if (DT.Game.etat === 'course' || DT.Game.etat === 'decompte') {
        var P = U.pad, s = axes(p); if (active < 0 && (s[0] || s[1] || s[2] || s[3])) { active = p.index; U.modeEntree('manette'); } if (p.index !== active) return;
        if (s[0] || s[1] || s[2] || s[3]) U.modeEntree('manette');
        P.x = s[0]; P.y = -s[1]; P.vx = s[2]; P.vy = s[3] * 0.75; P.tir = e.R2; P.viser = e.L2; if (front('L3')) P.sprint = true; if (P.y < 0.4) P.sprint = false; if (P.y > 0.97) P.sprint = true;
        if (front('A')) U.agir('sauter'); if (front('B')) U.agir('accroupir'); if (front('X')) U.agir('recharger'); if (front('Y')) U.agir('changer'); if (front('L1') || front('R1')) U.agir('grenade'); return;
      }
      if (p.index !== active) return;
      if (front('A')) { U.valider(); return; }
      if (front('B')) { U.retour(); return; }
      var dir = ['haut', 'bas', 'gauche', 'droite'].filter(function (k) { return e[k]; })[0] || null;
      if (dir !== repete.dir) { repete.dir = dir; repete.t = 0.38; if (dir) U.naviguer(dir); }
      else if (dir) { repete.t -= dt; if (repete.t <= 0) { repete.t = 0.13; U.naviguer(dir); } }
    });
  }
  window.addEventListener('gamepaddisconnected', function (e) {
    delete avant[e.gamepad.index];
    if (e.gamepad.index !== active) return;
    active = -1; DT.Game.pause(); DT.UI.modeEntree('tactile'); DT.UI.toast('Manette débranchée');
  });
  window.addEventListener('gamepadconnected', function () { DT.UI.toast('Manette connectée'); });
  DT.Gamepad = { maj: maj, lire: lire };
})();
