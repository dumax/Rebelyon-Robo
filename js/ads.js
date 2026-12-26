/* ads.js : règles de publicité. Tout passe par le pont natif Android ; sur le Web, rien ne s'affiche. */
(function () {
  'use strict';
  var DT = window.DT, P = DT.Config.pubs;
  var pont = window.DefansAndroid || null, attente = null, dernier = 0, minuterie = 0;

  function maintenant() { return Date.now() / 1000; }
  function appeler(nom, arg) {
    try { if (pont && typeof pont[nom] === 'function') return arg === undefined ? pont[nom]() : pont[nom](arg); } catch (e) {}
    return false;
  }
  function finir(ok) {
    clearTimeout(minuterie);
    var f = attente; attente = null;
    if (f) { dernier = maintenant(); DT.Audio.reprendre(); f(!!ok); }
  }
  function ouvrir(nom, cb) {
    if (attente) { cb(false); return; }
    attente = cb;
    DT.Audio.suspendre();
    if (appeler(nom) !== true) {        // rien n'a pu être affiché : le jeu continue
      attente = null; DT.Audio.reprendre(); cb(false); return;
    }
    // Filet de sécurité : si le natif ne répond jamais alors que le jeu est de nouveau visible.
    minuterie = setTimeout(function verifier() {
      if (!attente) return;
      if (appeler('publiciteOuverte') === true) minuterie = setTimeout(verifier, 5000); else finir(false);
    }, 10000);
  }

  DT.Ads = {
    android: !!pont,
    enCours: function () { return !!attente; },
    banniere: function (visible) { appeler('banniere', !!visible); },
    videoPrete: function () { return appeler('videoPrete') === true; },
    /* cb(true) seulement si la vidéo a été vue en entier. */
    video: function (cb) { ouvrir('montrerVideo', cb); },
    /* À appeler une fois par course terminée. */
    partieFinie: function () { DT.Save.data.pubs.parties++; DT.Save.ecrire(); },
    /* Entre deux parties : plein écran toutes les 3 parties, 90 s d'écart minimum. */
    pleinEcran: function (suite) {
      var s = DT.Save.data.pubs;
      if (!pont || s.parties < P.partiesEntrePleinEcran || maintenant() - dernier < P.ecartMinSecondes) { suite(); return; }
      ouvrir('montrerPleinEcran', function (vue) {
        if (vue) { s.parties = 0; DT.Save.ecrire(); }
        suite();
      });
    },
    confidentialiteRequise: function () { return appeler('confidentialiteRequise') === true; },
    confidentialite: function () { appeler('ouvrirConfidentialite'); },
    /* --- appelé par le code natif --- */
    _fin: function (ok) { finir(ok); },
    _hauteurBanniere: function (px) { document.documentElement.style.setProperty('--banniere', (Number(px) || 0) + 'px'); },
    _etat: function () { if (DT.UI) DT.UI.pubsChangees(); }
  };
})();
