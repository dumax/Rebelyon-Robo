/* save.js : sauvegarde tolérante (abîmée, ancienne, absente) et versement des gains sans double compte. */
(function () {
  'use strict';
  var DT = window.DT, C = DT.Config;
  var CLE = 'defans-te', SECOURS = 'defans-te-secours', VERSION = 1;
  var STATS = ['robots', 'pieces', 'metres', 'armes', 'boss', 'tetes', 'grenades'];

  function neuf() {
    return {
      version: VERSION, rev: 0, dollars: 0, record: 0, mondeMax: 0, monde: 0,
      soldat: 'lourd', soldats: ['lourd'], arme: 'fusil', armes: ['fusil', 'pistolet'],
      ameliorations: { vie: 0, bouclier: 0, degats: 0, bonus: 0 },
      missions: { index: 0, actives: [], tour: 0 },
      stats: { robots: 0, pieces: 0, metres: 0, armes: 0, boss: 0, tetes: 0, grenades: 0, parties: 0 },
      scores: [], pubs: { parties: 0 }, aide: false,
      reglages: { musique: true, sons: true, vibrations: true, qualite: 'auto', inverserAB: false, inverserY: false, tirAuto: false, sensibilite: 3 }
    };
  }
  function entier(v, def, max) {
    v = Number(v);
    if (!isFinite(v) || v < 0) return def;
    return Math.min(Math.floor(v), max === undefined ? 1e12 : max);
  }
  function objet(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  function possede(o, k) { return typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); }
  function liste(v, table, base) {
    var out = [base];
    if (Array.isArray(v)) v.forEach(function (k) { if (possede(table, k) && out.indexOf(k) < 0) out.push(k); });
    return out;
  }

  /* Reconstruit une sauvegarde valide champ par champ, quoi qu'on lui donne. */
  function nettoyer(brut) {
    var d = neuf(), b = objet(brut), nM = C.mondes.length;
    d.rev = entier(b.rev, 0);
    d.dollars = entier(b.dollars, 0);
    d.record = entier(b.record, 0);
    d.mondeMax = entier(b.mondeMax, 0, nM - 1);
    d.monde = entier(b.monde, 0, d.mondeMax);
    d.soldats = liste(b.soldats, C.soldats, 'lourd');
    d.soldat = d.soldats.indexOf(b.soldat) >= 0 ? b.soldat : 'lourd';
    d.armes = liste(b.armes, C.armes, 'fusil'); if (d.armes.indexOf('pistolet') < 0) d.armes.push('pistolet');
    d.arme = d.armes.indexOf(b.arme) >= 0 ? b.arme : 'fusil';
    var a = objet(b.ameliorations);
    Object.keys(d.ameliorations).forEach(function (k) { d.ameliorations[k] = entier(a[k], 0, C.ameliorations[k].prix.length); });
    var s = objet(b.stats);
    Object.keys(d.stats).forEach(function (k) { d.stats[k] = entier(s[k], 0); });
    var r = objet(b.reglages);
    ['musique', 'sons', 'vibrations', 'inverserAB', 'inverserY', 'tirAuto'].forEach(function (k) { if (typeof r[k] === 'boolean') d.reglages[k] = r[k]; });
    if (['auto', 'basse', 'haute'].indexOf(r.qualite) >= 0) d.reglages.qualite = r.qualite;
    if (r.sensibilite >= 1 && r.sensibilite <= 5) d.reglages.sensibilite = Math.round(r.sensibilite);
    d.pubs.parties = entier(objet(b.pubs).parties, 0, 1000);
    d.aide = b.aide === true;
    if (Array.isArray(b.scores)) {
      d.scores = b.scores.filter(function (x) { return x && isFinite(Number(x.score)); }).map(function (x) {
        return { id: String(x.id || '').slice(0, 40), score: entier(x.score, 0), metres: entier(x.metres, 0), monde: entier(x.monde, 0, nM - 1), date: entier(x.date, 0) };
      }).sort(function (x, y) { return y.score - x.score; }).slice(0, 10);
    }
    var m = objet(b.missions), n = C.missions.length;
    d.missions.index = entier(m.index, 0);
    d.missions.tour = entier(m.tour, 0);
    if (Array.isArray(m.actives)) m.actives.slice(0, 3).forEach(function (x) {
      x = objet(x);
      var i = entier(x.i, -1);
      if (i >= 0 && i < n) d.missions.actives.push({ i: i, fait: entier(x.fait, 0) });
    });
    completerMissions(d);
    return d;
  }
  function completerMissions(d) {
    while (d.missions.actives.length < 3) {
      d.missions.actives.push({ i: d.missions.index % C.missions.length, fait: 0 });
      d.missions.index++;
    }
  }

  function lire(cle) {
    try { var t = localStorage.getItem(cle); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  }
  function lireNatif() {
    try {
      if (window.DefansAndroid && window.DefansAndroid.lireSauvegarde) { var t = window.DefansAndroid.lireSauvegarde(); return t ? JSON.parse(t) : null; }
    } catch (e) {}
    return null;
  }

  var Save = DT.Save = {
    data: null,
    nettoyer: nettoyer,
    charger: function () {
      // On garde la copie valide la plus récente.
      var copies = [lire(CLE), lire(SECOURS), lireNatif()].filter(function (x) { return x && typeof x === 'object' && !Array.isArray(x); });
      copies.sort(function (a, b) { return entier(b.rev, 0) - entier(a.rev, 0); });
      try { Save.data = nettoyer(copies[0]); } catch (e) { Save.data = nettoyer(null); }
      return Save.data;
    },
    ecrire: function () {
      var d = Save.data; if (!d) return;
      d.rev++;
      var t = JSON.stringify(d);
      try {
        var avant = localStorage.getItem(CLE);
        localStorage.setItem(CLE, t);
        if (avant) localStorage.setItem(SECOURS, avant);
      } catch (e) { /* stockage plein ou interdit : le jeu continue */ }
      try { if (window.DefansAndroid && window.DefansAndroid.ecrireSauvegarde) window.DefansAndroid.ecrireSauvegarde(t); } catch (e) {}
    },
    effacer: function () {
      var rev = Save.data ? Save.data.rev : 0, reg = Save.data && Save.data.reglages;
      Save.data = nettoyer(null); Save.data.rev = rev; if (reg) Save.data.reglages = reg;
      Save.ecrire(); Save.ecrire();   // remplace aussi la copie de secours
    },
    depenser: function (n) {
      if (Save.data.dollars < n) return false;
      Save.data.dollars -= n; Save.ecrire(); return true;
    },
    gagner: function (n) { Save.data.dollars += Math.floor(n); Save.ecrire(); },

    /* Verse au porte-monnaie ce qui n'a pas encore été versé pour cette course.
       course.stats = totaux ; course.verse = déjà versé. Appelable autant de fois qu'on veut. */
    verser: function (course) {
      if (!course) return [];
      var d = Save.data, finies = [];
      var v = course.verse || (course.verse = {});
      STATS.forEach(function (k) {
        var total = Math.floor(course.stats[k] || 0), delta = total - (v[k] || 0);
        if (delta <= 0) return;
        v[k] = total;
        d.stats[k] += delta;
        if (k === 'pieces') d.dollars += delta;
        d.missions.actives.forEach(function (m) { if (C.missions[m.i].stat === k) m.fait += delta; });
      });
      d.missions.actives = d.missions.actives.filter(function (m) {
        var def = C.missions[m.i];
        if (m.fait < def.but) return true;
        d.dollars += def.prix; finies.push(def); return false;
      });
      completerMissions(d);
      if (course.mondeMax > d.mondeMax) d.mondeMax = Math.min(course.mondeMax, C.mondes.length - 1);
      (course.tresors || []).forEach(function (a) { if (d.armes.indexOf(a) < 0) d.armes.push(a); });
      DT.Leaderboard.noter(course);
      Save.ecrire();
      return finies;
    }
  };
})();
