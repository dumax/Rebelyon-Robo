/* leaderboard.js : les 10 meilleurs scores, sur l'appareil. Une course = une seule ligne, mise à jour. */
(function () {
  'use strict';
  var DT = window.DT;
  DT.Leaderboard = {
    noter: function (course) {
      var d = DT.Save.data, score = Math.floor(course.score);
      if (score <= 0) return;
      var ligne = d.scores.filter(function (s) { return s.id === course.id; })[0];
      if (!ligne) { ligne = { id: course.id, date: Date.now() }; d.scores.push(ligne); }
      ligne.score = Math.max(score, ligne.score || 0);
      ligne.metres = Math.floor(course.stats.metres);
      ligne.monde = course.monde % DT.Config.mondes.length;
      d.scores.sort(function (a, b) { return b.score - a.score; });
      d.scores.length = Math.min(10, d.scores.length);
      if (score > d.record) d.record = score;
    },
    liste: function () { return DT.Save.data.scores; },
    rang: function (id) {
      for (var i = 0; i < DT.Save.data.scores.length; i++) if (DT.Save.data.scores[i].id === id) return i + 1;
      return 0;
    }
  };
})();
