// input.js — mouse + keyboard: toolbar selection, ghost placement, links,
// erase, rotation, nudge, play/pause/reset shortcuts.
var TW = window.TW || (window.TW = {});

TW.Input = (function () {
  var canvas = null;
  var S = null;
  var mouse = { x: 640, y: 400, down: false };

  function init(canvasEl, state) {
    canvas = canvasEl;
    S = state;
    canvas.addEventListener('mousemove', function (ev) {
      var r = canvas.getBoundingClientRect();
      mouse.x = (ev.clientX - r.left) * (1280 / r.width);
      mouse.y = (ev.clientY - r.top) * (800 / r.height);
      TW.Game.onMouseMove(mouse.x, mouse.y);
    });
    canvas.addEventListener('mousedown', function (ev) {
      var r = canvas.getBoundingClientRect();
      var x = (ev.clientX - r.left) * (1280 / r.width);
      var y = (ev.clientY - r.top) * (800 / r.height);
      mouse.down = true;
      if (ev.button === 2) { TW.Game.eraseAt(x, y); return; }
      TW.Game.onCanvasClick(x, y);
    });
    canvas.addEventListener('mouseup', function () { mouse.down = false; });
    canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    canvas.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      TW.Game.rotateGhost(ev.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    window.addEventListener('keydown', function (ev) {
      if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
      var k = ev.key.toLowerCase();
      if (k === ' ') { ev.preventDefault(); TW.Game.togglePlay(); }
      else if (k === 'r') { TW.Game.resetLevel(); }
      else if (k === 'm') { TW.UI.toggleMute(); }
      else if (k === 'q') { TW.Game.rotateGhost(-1); }
      else if (k === 'e') { TW.Game.rotateGhost(1); }
      else if (k === 'escape') { TW.Game.togglePause(); }
      else if (k === 'arrowleft' || k === 'arrowright' || k === 'arrowup' || k === 'arrowdown') {
        ev.preventDefault();
        var d = ev.shiftKey ? 10 : 1;
        var dx = k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0;
        var dy = k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0;
        TW.Game.nudgeGhost(dx, dy);
      } else if (k >= '1' && k <= '9') {
        var idx = parseInt(k, 10) - 1;
        var def = TW.Parts.CATALOG[idx];
        if (def) TW.Game.selectPart(def.id);
      } else if (k === '0') { TW.Game.selectPart('erase'); }
    });
  }

  return { init: init, mouse: mouse };
})();
