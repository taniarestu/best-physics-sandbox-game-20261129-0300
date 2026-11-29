// save.js — progress persistence in localStorage (no cookies, no service worker).
var TW = window.TW || (window.TW = {});

TW.Save = (function () {
  var KEY = 'tumbleworks-save-v1';
  var data = { stars: {}, best: {}, totalScore: 0, muted: false, seenHow: false };

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.stars) data.stars = parsed.stars;
          if (parsed.best) data.best = parsed.best;
          if (typeof parsed.totalScore === 'number') data.totalScore = parsed.totalScore;
          if (typeof parsed.muted === 'boolean') data.muted = parsed.muted;
          if (typeof parsed.seenHow === 'boolean') data.seenHow = parsed.seenHow;
        }
      }
    } catch (e) { /* storage unavailable: play without saving */ }
    return data;
  }

  function persist() {
    try { window.localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }

  function totalStars() {
    var n = 0;
    for (var k in data.stars) n += data.stars[k] || 0;
    return n;
  }

  return {
    load: load,
    get: function () { return data; },
    setStars: function (levelId, stars, points) {
      var prev = data.stars[levelId] || 0;
      if (stars > prev) data.stars[levelId] = stars;
      var prevBest = data.best[levelId] || 0;
      if (points > prevBest) {
        data.totalScore += points - prevBest;
        data.best[levelId] = points;
      }
      persist();
    },
    totalStars: totalStars,
    setMuted: function (m) { data.muted = !!m; persist(); },
    setSeenHow: function () { data.seenHow = true; persist(); }
  };
})();
