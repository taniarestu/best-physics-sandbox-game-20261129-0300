// ui.js — toolbar, HUD, overlays, level select, toasts, mute, sandbox extras.
var TW = window.TW || (window.TW = {});

TW.UI = (function () {
  var els = {};
  var toastTimer = null;

  function $(id) { return document.getElementById(id); }

  function init() {
    els = {
      hudLevel: $('hudLevel'), hudBudget: $('hudBudget'), hudScore: $('hudScore'),
      hudStars: $('hudStars'), btnPlay: $('btnPlay'), btnMute: $('btnMute'),
      btnMenu: $('btnMenu'), btnReset: $('btnReset'), windBadge: $('windBadge'),
      toast: $('toast'), partList: $('partList'), toolbarHint: $('toolbarHint'),
      toolErase: $('toolErase'), toolRotate: $('toolRotate'),
      overlayMenu: $('overlayMenu'), overlayLevels: $('overlayLevels'),
      overlayHow: $('overlayHow'), overlayPause: $('overlayPause'),
      overlayResult: $('overlayResult'), levelGrid: $('levelGrid'),
      resultTitle: $('resultTitle'), resultStars: $('resultStars'),
      resultLine: $('resultLine'), resultDetail: $('resultDetail')
    };
    buildToolbar();
    $('btnStartChallenges').addEventListener('click', function () { TW.Audio.unlock(); TW.Audio.click(); showLevels(); });
    $('btnStartSandbox').addEventListener('click', function () { TW.Audio.unlock(); TW.Audio.click(); TW.Game.startLevel('sandbox'); });
    $('btnHowTo').addEventListener('click', function () { TW.Audio.click(); open('overlayHow'); });
    $('btnHowBack').addEventListener('click', function () { TW.Audio.click(); close('overlayHow'); });
    $('btnLevelsBack').addEventListener('click', function () { TW.Audio.click(); open('overlayMenu'); close('overlayLevels'); });
    els.btnPlay.addEventListener('click', function () { TW.Audio.unlock(); TW.Game.togglePlay(); });
    els.btnReset.addEventListener('click', function () { TW.Audio.click(); TW.Game.resetLevel(); });
    els.btnMenu.addEventListener('click', function () { TW.Audio.click(); TW.Game.toMenu(); });
    els.btnMute.addEventListener('click', function () { toggleMute(); });
    $('btnResume').addEventListener('click', function () { TW.Audio.click(); TW.Game.togglePause(); });
    $('btnPauseRestart').addEventListener('click', function () { TW.Audio.click(); TW.Game.resetLevel(); });
    $('btnPauseMenu').addEventListener('click', function () { TW.Audio.click(); TW.Game.toMenu(); });
    $('btnNextLevel').addEventListener('click', function () { TW.Audio.click(); TW.Game.nextLevel(); });
    $('btnReplayLevel').addEventListener('click', function () { TW.Audio.click(); TW.Game.resetLevel(); });
    $('btnResultMenu').addEventListener('click', function () { TW.Audio.click(); showLevels(); });
    els.toolErase.addEventListener('click', function () { TW.Audio.click(); TW.Game.selectPart('erase'); });
    els.toolRotate.addEventListener('click', function () { TW.Audio.click(); TW.Game.rotateGhost(1); });
    buildLevelGrid();
    updateMuteLabel();
    updateStars();
  }

  function open(id) { $(id).classList.add('open'); }
  function close(id) { $(id).classList.remove('open'); }
  function closeAllOverlays() {
    ['overlayMenu', 'overlayLevels', 'overlayHow', 'overlayPause', 'overlayResult'].forEach(close);
  }

  function buildToolbar() {
    els.partList.innerHTML = '';
    TW.Parts.CATALOG.forEach(function (def, i) {
      var btn = document.createElement('button');
      btn.className = 'part-btn';
      btn.id = 'part-' + def.id;
      btn.title = def.desc + '  (key ' + (i + 1) + ')';
      var sw = document.createElement('span');
      sw.className = 'swatch';
      sw.style.background = def.color;
      if (def.shape === 'circle') sw.style.borderRadius = '50%';
      var nm = document.createElement('span');
      nm.textContent = def.name;
      var cost = document.createElement('span');
      cost.className = 'cost';
      cost.textContent = '$' + def.cost;
      btn.appendChild(sw); btn.appendChild(nm); btn.appendChild(cost);
      btn.addEventListener('click', function () { TW.Audio.unlock(); TW.Audio.click(); TW.Game.selectPart(def.id); });
      els.partList.appendChild(btn);
    });
    // Sandbox extras: wind, spawn, quake, gravity.
    var extra = document.createElement('div');
    extra.id = 'sandboxExtra';
    extra.style.display = 'none';
    extra.innerHTML =
      '<div style="border-top:1px solid rgba(255,255,255,.25);margin-top:8px;padding-top:8px">' +
      '<div style="font-size:12px;font-weight:800;color:#bfe8ff;margin-bottom:4px">Wind ' +
      '<input id="windRange" type="range" min="-10" max="10" value="0" step="1" style="width:110px;vertical-align:middle"> ' +
      '<span id="windVal">0</span></div>' +
      '<div class="tool-row"><button id="btnSpawnBall">+ Ball</button><button id="btnSpawnBox">+ Crate</button></div>' +
      '<div class="tool-row"><button id="btnQuake">Quake!</button><button id="btnGravity">Moon gravity</button></div>' +
      '</div>';
    $('toolbar').appendChild(extra);
    $('windRange').addEventListener('input', function (ev) {
      var v = parseInt(ev.target.value, 10) / 10;
      $('windVal').textContent = (v > 0 ? '+' : '') + v.toFixed(1);
      TW.Physics.setWind(v);
      updateWindBadge();
    });
    $('btnSpawnBall').addEventListener('click', function () { TW.Audio.click(); TW.Game.spawnProp('ball'); });
    $('btnSpawnBox').addEventListener('click', function () { TW.Audio.click(); TW.Game.spawnProp('box'); });
    $('btnQuake').addEventListener('click', function () { TW.Audio.click(); TW.Physics.quake(); TW.Audio.boom(); });
    $('btnGravity').addEventListener('click', function () {
      TW.Audio.click();
      var g = TW.Physics.getGravityScale();
      var next = g > 0.6 ? 0.35 : 1;
      TW.Physics.setGravityScale(next);
      $('btnGravity').textContent = next < 0.6 ? 'Normal gravity' : 'Moon gravity';
      toast(next < 0.6 ? 'Moon gravity! Everything floats…' : 'Normal gravity restored');
    });
  }

  function buildLevelGrid() {
    els.levelGrid.innerHTML = '';
    TW.Levels.LEVELS.forEach(function (lv) {
      var btn = document.createElement('button');
      btn.className = 'level-btn';
      var stars = (TW.Save.get().stars[lv.id] || 0);
      var starRow = '';
      for (var i = 0; i < 3; i++) starRow += i < stars ? '★' : '☆';
      btn.innerHTML = '<b>' + lv.name + '</b><span>' + lv.desc + '</span>' +
        '<span class="lv-stars">' + starRow + '</span>' +
        '<span>Budget $' + lv.budget + ' · ' + lv.goal + '</span>';
      btn.addEventListener('click', function () { TW.Audio.unlock(); TW.Audio.click(); TW.Game.startLevel(lv.id); });
      els.levelGrid.appendChild(btn);
    });
    var sb = document.createElement('button');
    sb.className = 'level-btn';
    sb.innerHTML = '<b>Free Play Sandbox</b><span>Open yard, huge budget, wind, quake and moon gravity.</span>' +
      '<span>Budget $999 · No goal, just fun</span>';
    sb.addEventListener('click', function () { TW.Audio.unlock(); TW.Audio.click(); TW.Game.startLevel('sandbox'); });
    els.levelGrid.appendChild(sb);
  }

  function showLevels() {
    buildLevelGrid();
    closeAllOverlays();
    open('overlayLevels');
  }

  function showMenu() {
    closeAllOverlays();
    open('overlayMenu');
    updateStars();
  }

  function showResult(title, line, detail, stars, hasNext) {
    els.resultTitle.textContent = title;
    var row = '';
    for (var i = 0; i < 3; i++) row += '<span class="' + (i < stars ? '' : 'off') + '">★</span>';
    els.resultStars.innerHTML = row;
    els.resultLine.textContent = line;
    els.resultDetail.textContent = detail;
    $('btnNextLevel').style.display = hasNext ? '' : 'none';
    closeAllOverlays();
    open('overlayResult');
  }

  function updateHUD(S) {
    if (!S) return;
    els.hudLevel.textContent = S.level ? S.level.name : 'Menu';
    var left = S.level ? Math.max(0, S.level.budget - S.spent) : 0;
    els.hudBudget.textContent = '$' + left + ' left';
    els.hudScore.textContent = '' + (TW.Save.get().totalScore || 0);
    $('sandboxExtra').style.display = (S.level && S.level.id === 'sandbox') ? '' : 'none';
  }

  function updateStars() {
    els.hudStars.textContent = 'Stars ' + TW.Save.totalStars() + '/18';
  }

  function updateWindBadge() {
    var w = TW.Physics.getWind();
    var arrow = w > 0.05 ? '→' : w < -0.05 ? '←' : '·';
    els.windBadge.textContent = 'Wind ' + arrow + ' ' + Math.abs(w).toFixed(1);
  }

  function setPlayButton(playing) {
    if (playing) {
      els.btnPlay.textContent = '⏸ Pause';
      els.btnPlay.classList.add('playing');
    } else {
      els.btnPlay.textContent = '▶ Play';
      els.btnPlay.classList.remove('playing');
    }
  }

  function markSelectedPart(partId) {
    var btns = els.partList.querySelectorAll('.part-btn');
    for (var i = 0; i < btns.length; i++) btns[i].classList.remove('selected');
    if (partId && partId !== 'erase') {
      var b = $('part-' + partId);
      if (b) b.classList.add('selected');
    }
    els.toolErase.classList.toggle('selected', partId === 'erase');
    var def = partId ? TW.Parts.byId(partId) : null;
    els.toolbarHint.textContent = def ? def.name + ': ' + def.desc + ' Click the yard to place it.'
      : partId === 'erase' ? 'Erase mode: click a placed part to remove it.'
      : 'Pick a part, then click the yard to place it. Q/E rotate, Space play, R reset.';
  }

  function toast(msg, ms) {
    els.toast.textContent = msg;
    els.toast.style.display = 'block';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.style.display = 'none'; }, ms || 2600);
  }

  function toggleMute() {
    var save = TW.Save.get();
    var m = TW.Audio.setMuted(!save.muted);
    TW.Save.setMuted(m);
    updateMuteLabel();
  }

  function updateMuteLabel() {
    els.btnMute.textContent = TW.Save.get().muted ? 'Sound: OFF' : 'Sound: ON';
  }

  return {
    init: init, open: open, close: close, closeAllOverlays: closeAllOverlays,
    showLevels: showLevels, showMenu: showMenu, showResult: showResult,
    updateHUD: updateHUD, updateStars: updateStars, updateWindBadge: updateWindBadge,
    setPlayButton: setPlayButton, markSelectedPart: markSelectedPart,
    toast: toast, toggleMute: toggleMute, updateMuteLabel: updateMuteLabel
  };
})();
