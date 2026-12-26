/* audio.js : sons et musique entièrement synthétisés (Web Audio). */
(function () {
  'use strict';
  var DT = window.DT;
  var ctx = null, maitre, busSons, busMusique, bruit, suspendu = false, dernierSon = {};
  var mus = { actif: false, pas: 0, suivant: 0, monde: null, boss: false, minuterie: 0 };

  function init() {
    if (ctx) { if (ctx.state !== 'running' && !suspendu) ctx.resume().catch(function () {}); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6;
      maitre = ctx.createGain(); maitre.gain.value = 0.85; maitre.connect(comp); comp.connect(ctx.destination);
      busSons = ctx.createGain(); busSons.connect(maitre);
      busMusique = ctx.createGain(); busMusique.connect(maitre);
      var n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      bruit = b; regler();
      mus.minuterie = setInterval(planifier, 30);
    } catch (e) { ctx = null; }
  }
  function regler() {
    if (!ctx) return;
    var r = DT.Save.data.reglages;
    busSons.gain.value = r.sons ? 0.9 : 0; busMusique.gain.value = r.musique ? 0.42 : 0;
  }

  function env(g, t, vol, dur, att) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + (att || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function note(o) { // {f, f2, dur, vol, type, t, bus, coupe}
    var t = o.t || ctx.currentTime, s = ctx.createOscillator(), g = ctx.createGain(), fin = g;
    s.type = o.type || 'square'; s.frequency.setValueAtTime(o.f, t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
    env(g, t, o.vol, o.dur, o.att);
    if (o.coupe) { var q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.coupe; q.Q.value = o.q || 1; s.connect(q); q.connect(g); } else s.connect(g);
    fin.connect(o.bus || busSons); s.start(t); s.stop(t + o.dur + 0.03);
  }
  function souffle(o) { // bruit filtré {f, f2, dur, vol, filtre, q}
    var t = o.t || ctx.currentTime, s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = bruit; q.type = o.filtre || 'lowpass'; q.Q.value = o.q || 0.8; q.frequency.setValueAtTime(o.f, t);
    if (o.f2) q.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
    env(g, t, o.vol, o.dur, o.att);
    s.connect(q); q.connect(g); g.connect(o.bus || busSons); s.start(t, Math.random() * 0.4, o.dur + 0.05);
  }

  var S = {
    pistolet: function () { souffle({ f: 5200, f2: 420, dur: 0.11, vol: 0.34 }); note({ f: 260, f2: 62, dur: 0.09, vol: 0.28, type: 'triangle' }); souffle({ f: 900, f2: 160, dur: 0.24, vol: 0.09, t: ctx.currentTime + 0.03 }); },
    fusil: function () { souffle({ f: 6200, f2: 520, dur: 0.075, vol: 0.34 }); note({ f: 170, f2: 48, dur: 0.09, vol: 0.34, type: 'triangle' }); souffle({ f: 1300, f2: 180, dur: 0.26, vol: 0.1, t: ctx.currentTime + 0.02 }); },
    pompe: function () { souffle({ f: 4200, f2: 180, dur: 0.3, vol: 0.62 }); note({ f: 130, f2: 34, dur: 0.24, vol: 0.55, type: 'triangle' }); souffle({ f: 700, f2: 90, dur: 0.55, vol: 0.18, t: ctx.currentTime + 0.05 }); souffle({ f: 2400, dur: 0.05, vol: 0.16, filtre: 'bandpass', t: ctx.currentTime + 0.42 }); souffle({ f: 1900, dur: 0.05, vol: 0.16, filtre: 'bandpass', t: ctx.currentTime + 0.54 }); },
    sniper: function () { souffle({ f: 8000, f2: 260, dur: 0.34, vol: 0.55 }); note({ f: 210, f2: 36, dur: 0.28, vol: 0.5, type: 'triangle' }); souffle({ f: 1100, f2: 120, dur: 0.95, vol: 0.18, t: ctx.currentTime + 0.05 }); },
    roquette: function () { souffle({ f: 500, f2: 2400, dur: 0.4, vol: 0.35, filtre: 'bandpass' }); note({ f: 90, f2: 45, dur: 0.22, vol: 0.4, type: 'triangle' }); },
    allie: function () { souffle({ f: 2600, f2: 400, dur: 0.07, vol: 0.09 }); },
    siffle: function () { souffle({ f: 3600, f2: 1300, dur: 0.16, vol: 0.12, filtre: 'bandpass', q: 5 }); },
    touche: function () { note({ f: 1500, f2: 900, dur: 0.035, vol: 0.06, type: 'square', coupe: 3500 }); },
    critique: function () { note({ f: 2300, f2: 1700, dur: 0.07, vol: 0.1, type: 'triangle' }); },
    plasma: function () { note({ f: 980, f2: 190, dur: 0.13, vol: 0.13, type: 'sawtooth', coupe: 3200 }); note({ f: 490, f2: 120, dur: 0.12, vol: 0.12 }); },
    tirRobot: function () { note({ f: 620, f2: 160, dur: 0.16, vol: 0.1, type: 'square', coupe: 1700 }); },
    tirBoss: function () { note({ f: 300, f2: 60, dur: 0.24, vol: 0.24, type: 'sawtooth', coupe: 1500 }); souffle({ f: 1400, f2: 200, dur: 0.18, vol: 0.2 }); },
    onde: function () { note({ f: 70, f2: 240, dur: 0.6, vol: 0.35, type: 'sawtooth', coupe: 900 }); souffle({ f: 300, f2: 1500, dur: 0.5, vol: 0.25 }); },
    explosion: function () { souffle({ f: 1500, f2: 60, dur: 0.85, vol: 0.75 }); note({ f: 95, f2: 26, dur: 0.6, vol: 0.6, type: 'sine' }); },
    robotMort: function () { souffle({ f: 2400, f2: 200, dur: 0.26, vol: 0.3 }); note({ f: 420, f2: 60, dur: 0.24, vol: 0.14, type: 'square', coupe: 1500 }); },
    saut: function () { souffle({ f: 500, f2: 1700, dur: 0.16, vol: 0.13, filtre: 'bandpass' }); },
    glisse: function () { souffle({ f: 1900, f2: 420, dur: 0.42, vol: 0.2, filtre: 'bandpass' }); },
    voie: function () { souffle({ f: 900, f2: 1500, dur: 0.08, vol: 0.09, filtre: 'bandpass' }); },
    pas: function () { souffle({ f: 420, f2: 130, dur: 0.06, vol: 0.11 }); },
    piece: function () { note({ f: 1320, dur: 0.07, vol: 0.075, type: 'sine' }); note({ f: 1980, dur: 0.16, vol: 0.075, type: 'sine', t: ctx.currentTime + 0.05 }); },
    bonus: function () { [523, 659, 784, 1047].forEach(function (f, i) { note({ f: f, dur: 0.17, vol: 0.12, type: 'triangle', t: ctx.currentTime + i * 0.055 }); }); },
    arme: function () { souffle({ f: 3200, dur: 0.05, vol: 0.28, filtre: 'highpass' }); souffle({ f: 2200, dur: 0.07, vol: 0.32, filtre: 'bandpass', t: ctx.currentTime + 0.12 }); note({ f: 392, f2: 784, dur: 0.22, vol: 0.12, type: 'triangle', t: ctx.currentTime + 0.12 }); },
    recharge: function () { souffle({ f: 2600, dur: 0.04, vol: 0.2, filtre: 'bandpass' }); souffle({ f: 1700, dur: 0.06, vol: 0.2, filtre: 'bandpass', t: ctx.currentTime + 0.22 }); },
    rechargeFin: function () { souffle({ f: 3100, dur: 0.05, vol: 0.26, filtre: 'bandpass' }); },
    blesse: function () { note({ f: 190, f2: 70, dur: 0.2, vol: 0.3, type: 'sawtooth', coupe: 900 }); souffle({ f: 900, f2: 200, dur: 0.14, vol: 0.28 }); },
    bouclier: function () { note({ f: 880, f2: 380, dur: 0.18, vol: 0.14, type: 'triangle' }); },
    choc: function () { souffle({ f: 1100, f2: 80, dur: 0.4, vol: 0.6 }); note({ f: 120, f2: 34, dur: 0.32, vol: 0.5, type: 'triangle' }); },
    vide: function () { note({ f: 170, dur: 0.08, vol: 0.12 }); },
    alerte: function () { note({ f: 880, dur: 0.09, vol: 0.1 }); note({ f: 880, dur: 0.09, vol: 0.1, t: ctx.currentTime + 0.13 }); },
    sirene: function () { for (var i = 0; i < 3; i++) note({ f: 330, f2: 620, dur: 0.5, vol: 0.16, type: 'sawtooth', coupe: 1500, t: ctx.currentTime + i * 0.55 }); },
    victoire: function () { [392, 523, 659, 784, 1047].forEach(function (f, i) { note({ f: f, dur: 0.55, vol: 0.14, type: 'sawtooth', coupe: 2600, t: ctx.currentTime + i * 0.12 }); }); },
    defaite: function () { [330, 262, 208, 165].forEach(function (f, i) { note({ f: f, dur: 0.6, vol: 0.16, type: 'sawtooth', coupe: 1100, t: ctx.currentTime + i * 0.2 }); }); },
    bip: function () { note({ f: 660, dur: 0.13, vol: 0.18, type: 'triangle' }); },
    go: function () { note({ f: 1320, dur: 0.35, vol: 0.2, type: 'triangle' }); },
    clic: function () { note({ f: 720, f2: 980, dur: 0.06, vol: 0.09, type: 'triangle' }); },
    achat: function () { [784, 988, 1319].forEach(function (f, i) { note({ f: f, dur: 0.2, vol: 0.12, type: 'sine', t: ctx.currentTime + i * 0.07 }); }); }
  };
  var ECART = { piece: 0.045, robotMort: 0.05, explosion: 0.07, fusil: 0.05, allie: 0.07, siffle: 0.12, touche: 0.04, tirRobot: 0.05, blesse: 0.08 };

  function jouer(nom) {
    if (!ctx || suspendu || ctx.state !== 'running' || !DT.Save.data.reglages.sons || !S[nom]) return;
    var t = ctx.currentTime;
    if (dernierSon[nom] !== undefined && t - dernierSon[nom] < (ECART[nom] || 0.02)) return;
    dernierSon[nom] = t;
    try { S[nom](); } catch (e) {}
  }

  /* ---- Musique : 16 pas par mesure, 4 accords, une couleur par monde ---- */
  var ACCORDS = [[0, 3, 7], [-4, 0, 3], [-7, -4, 0], [-2, 2, 5]];
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function planifier() {
    if (!ctx || suspendu || !mus.actif || ctx.state !== 'running') return;
    if (mus.suivant < ctx.currentTime - 0.3) mus.suivant = ctx.currentTime + 0.05;
    var M = mus.monde, pas = 60 / (M.tempo * (mus.boss ? 1.12 : 1)) / 4;
    while (mus.suivant < ctx.currentTime + 0.14) { if (DT.Save.data.reglages.musique) jouerPas(mus.pas, mus.suivant, pas, M); mus.pas++; mus.suivant += pas; }
  }
  function jouerPas(p, t, d, M) {
    var s = p % 16, mesure = Math.floor(p / 16), ac = ACCORDS[mesure % 4], b = mus.boss, calme = mus.calme, B = busMusique, base = M.tonique;
    if (!calme) {
      if (s % 4 === 0 || (b && s % 4 === 2)) note({ f: 140, f2: 42, dur: 0.2, vol: 0.75, type: 'sine', t: t, bus: B });
      if (s === 4 || s === 12) souffle({ f: 2300, f2: 700, dur: 0.16, vol: 0.38, filtre: 'bandpass', t: t, bus: B });
      if (s % 2 === 0) souffle({ f: 8000, dur: s % 4 === 2 ? 0.07 : 0.03, vol: 0.1, filtre: 'highpass', t: t, bus: B });
    }
    if (s % 2 === 0 || b) note({ f: hz(base + ac[0] - 12 + (s % 8 === 6 ? 12 : 0)), dur: d * 1.7, vol: calme ? 0.16 : 0.32, type: 'sawtooth', coupe: 280 + (s % 8) * 60 + (b ? 350 : 0), q: 5, t: t, bus: B });
    if (mesure % 8 >= 2 || calme) {
      var suite = [0, 1, 2, 1, 0, 2, 1, 2];
      if (s % 2 === 0) note({ f: hz(base + 24 + ac[suite[(s / 2 + mesure) % 8]]), dur: d * 2.2, vol: 0.075, type: 'square', coupe: 1700, t: t, bus: B });
    }
    if (s === 0) ac.forEach(function (n) { note({ f: hz(base + 12 + n), dur: d * 16, vol: 0.07, type: 'sawtooth', coupe: 720, att: 0.25, t: t, bus: B }); });
    if (b && s % 4 === 0) note({ f: hz(base + 36 + ac[(s / 4) % 3] + (s === 12 ? 1 : 0)), dur: d * 3, vol: 0.09, type: 'sawtooth', coupe: 2400, t: t, bus: B });
  }

  DT.Audio = {
    init: init, regler: regler, jouer: jouer,
    musique: function (monde, mode) { mus.monde = monde; mus.boss = mode === 'boss'; mus.calme = mode === 'calme'; mus.actif = true; },
    silence: function () { mus.actif = false; },
    suspendre: function () { suspendu = true; if (ctx) ctx.suspend().catch(function () {}); },
    reprendre: function () { if (document.hidden) return; suspendu = false; if (ctx) ctx.resume().catch(function () {}); }
  };
})();
