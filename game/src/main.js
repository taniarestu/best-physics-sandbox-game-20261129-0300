// main.js — game controller: state machine, build/play loop, scoring,
// win handling, and deterministic demo scenes for screenshots (?shot=1..4).
var TW = window.TW || (window.TW = {});

TW.Game = (function () {
  var M = window.Matter;
  var canvas = null;
  var ctx = null;
  var S = {
    level: null, mode: 'menu', spent: 0, playTime: 0, hold: 0,
    selectedPart: 'beamWood', ghost: { part: 'beamWood', x: 640, y: 400, angle: 0, linkFirst: null },
    shotsUsed: 0, won: false, resultShown: false, frozen: false,
    acc: 0, slowmoUntil: 0, last: 0, failChecked: false
  };

  function init() {
    TW.Save.load();
    TW.Audio.setMuted(TW.Save.get().muted);
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    TW.Physics.setOnImpact(function (a, b, rel, pt) {
      if (pt && pt.x !== undefined) TW.FX.dust(pt.x, pt.y, Math.min(14, Math.floor(rel)));
      TW.Audio.thud(rel);
    });
    TW.Physics.setOnBreak(function (x, y) {
      TW.FX.shards(x, y, 12);
      TW.Audio.crack();
    });
    TW.UI.init();
    TW.Input.init(canvas, S);
    TW.UI.markSelectedPart('beamWood');
    loadDemoBackdrop();
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    if (shot) {
      setTimeout(function () { runShot(parseInt(shot, 10) || 1); }, 80);
    }
    S.last = performance.now();
    requestAnimationFrame(frame);
  }

  function loadDemoBackdrop() {
    TW.Physics.destroyWorld();
    TW.Physics.createWorld();
    S.level = TW.Levels.SANDBOX;
    S.mode = 'menu';
    S.spent = 0; S.playTime = 0; S.hold = 0;
    TW.Levels.SANDBOX.setup(S);
    // A little welcome tower and a ball, purely for the menu backdrop.
    placeScripted('beamSteel', 640, 740, 0);
    placeScripted('beamWood', 610, 718, 0);
    placeScripted('beamWood', 672, 718, 0);
    placeScripted('beamWood', 640, 696, 0);
    placeScripted('balloon', 760, 640, 0);
    TW.Levels.ball(420, 700, 16);
    TW.UI.showMenu();
  }

  function startLevel(id) {
    var lv = TW.Levels.byId(id);
    if (!lv) return;
    TW.Physics.destroyWorld();
    TW.Physics.createWorld();
    S.level = lv;
    S.mode = 'build';
    S.spent = 0; S.playTime = 0; S.hold = 0; S.shotsUsed = 0;
    S.won = false; S.resultShown = false; S.frozen = false;
    S.acc = 0; S.slowmoUntil = 0; S.failChecked = false;
    if (lv.setup) lv.setup(S);
    selectPart('beamWood');
    S.ghost = { part: 'beamWood', x: 640, y: 400, angle: 0, linkFirst: null };
    TW.Physics.setWind(0);
    TW.Physics.setGravityScale(1);
    TW.UI.closeAllOverlays();
    TW.UI.setPlayButton(false);
    TW.UI.updateHUD(S);
    TW.UI.updateWindBadge();
    TW.UI.toast(lv.name + ' — ' + lv.goal);
  }

  function resetLevel() {
    if (!S.level) return;
    var id = S.level.id;
    TW.UI.closeAllOverlays();
    startLevel(id);
    TW.Audio.click();
  }

  function toMenu() {
    TW.Physics.destroyWorld();
    S.level = null;
    S.mode = 'menu';
    TW.UI.closeAllOverlays();
    loadDemoBackdrop();
  }

  function nextLevel() {
    var idx = -1;
    for (var i = 0; i < TW.Levels.LEVELS.length; i++) {
      if (TW.Levels.LEVELS[i].id === S.level.id) idx = i;
    }
    if (idx >= 0 && idx + 1 < TW.Levels.LEVELS.length) startLevel(TW.Levels.LEVELS[idx + 1].id);
    else TW.UI.showLevels();
  }

  function selectPart(id) {
    S.selectedPart = id;
    S.ghost.part = id;
    S.ghost.linkFirst = null;
    TW.UI.markSelectedPart(id);
  }

  function rotateGhost(dir) {
    if (!S.ghost) return;
    S.ghost.angle += dir * Math.PI / 12;
    if (S.ghost.angle > Math.PI) S.ghost.angle -= Math.PI * 2;
    if (S.ghost.angle < -Math.PI) S.ghost.angle += Math.PI * 2;
  }

  function nudgeGhost(dx, dy) {
    if (!S.ghost) return;
    S.ghost.x = clamp(S.ghost.x + dx, 230, 1250);
    S.ghost.y = clamp(S.ghost.y + dy, 70, 745);
  }

  function onMouseMove(x, y) {
    if (!S.ghost || S.mode !== 'build') return;
    // Snap to a 10 px grid for precise placement.
    S.ghost.x = clamp(Math.round(x / 10) * 10, 230, 1250);
    S.ghost.y = clamp(Math.round(y / 10) * 10, 70, 745);
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function placeScripted(typeId, x, y, angle) {
    var body = TW.Parts.createPart(typeId, x, y, angle);
    if (!body) return null;
    TW.Physics.addBody(body);
    TW.Parts.weldToNeighbors(body);
    return body;
  }

  // Place without welds (for scenes that link parts with their own constraints).
  function placeBare(typeId, x, y, angle) {
    var body = TW.Parts.createPart(typeId, x, y, angle);
    if (!body) return null;
    TW.Physics.addBody(body);
    return body;
  }

  function placePart() {
    var def = TW.Parts.byId(S.selectedPart);
    if (!def) return;
    if (S.spent + def.cost > S.level.budget) {
      TW.UI.toast('Not enough budget! ($' + def.cost + ' needed, $' + (S.level.budget - S.spent) + ' left)');
      TW.Audio.lose();
      return;
    }
    var body = TW.Parts.createPart(def.id, S.ghost.x, S.ghost.y, S.ghost.angle);
    if (!body) return;
    TW.Physics.addBody(body);
    TW.Parts.weldToNeighbors(body);
    S.spent += def.cost;
    TW.FX.dust(S.ghost.x, S.ghost.y, 6);
    TW.Audio.place();
    TW.UI.updateHUD(S);
  }

  function eraseAt(x, y) {
    if (S.mode !== 'build') return;
    var bodies = TW.Physics.bodies();
    var found = M.Query.point(bodies, { x: x, y: y });
    for (var i = found.length - 1; i >= 0; i--) {
      var b = found[i];
      if (b.plugin && b.plugin.twPlayer) {
        S.spent = Math.max(0, S.spent - (b.plugin.twCost || 0));
        TW.FX.sparks(x, y, 8);
        TW.Audio.erase();
        TW.Physics.removeBody(b);
        TW.UI.updateHUD(S);
        return;
      }
    }
  }

  function onCanvasClick(x, y) {
    TW.Audio.unlock();
    if (S.mode === 'build') {
      var def = TW.Parts.byId(S.selectedPart);
      if (!def) return;
      if (def.shape === 'link') { linkClick(x, y, def.id); return; }
      placePart();
      return;
    }
    if (S.mode === 'playing') {
      var bodies = TW.Physics.bodies();
      var found = M.Query.point(bodies, { x: x, y: y });
      for (var i = 0; i < found.length; i++) {
        var b = found[i];
        if (b.plugin && b.plugin.twKind === 'tnt') { TW.Physics.detonate(b); return; }
        if (b.plugin && b.plugin.twKind === 'cannonball') { fireCannonball(b); return; }
      }
    }
  }

  function linkClick(x, y, kind) {
    var bodies = TW.Physics.bodies();
    var found = M.Query.point(bodies, { x: x, y: y });
    var target = null;
    for (var i = 0; i < found.length; i++) {
      var b = found[i];
      if (b.plugin && (b.plugin.twPlayer || b.plugin.twProp) && !b.isStatic) { target = b; break; }
    }
    if (!target) { TW.UI.toast('Click a placed part to link it'); return; }
    if (!S.ghost.linkFirst) {
      S.ghost.linkFirst = target;
      TW.UI.toast('First part linked — now click the second part');
      return;
    }
    var def = TW.Parts.byId(kind);
    if (S.spent + def.cost > S.level.budget) {
      TW.UI.toast('Not enough budget!');
      S.ghost.linkFirst = null;
      return;
    }
    TW.Parts.linkBodies(S.ghost.linkFirst, target, kind);
    S.spent += def.cost;
    S.ghost.linkFirst = null;
    TW.Audio.place();
    TW.UI.updateHUD(S);
  }

  function fireCannonball(b) {
    if (S.level && S.level.id === 'demolition' && S.shotsUsed >= S.shots) {
      TW.UI.toast('Out of cannonballs!');
      return;
    }
    M.Sleeping.set(b, false);
    M.Body.setVelocity(b, { x: 20, y: -7 });
    M.Body.setAngularVelocity(b, 0.4);
    if (S.level && S.level.id === 'demolition') S.shotsUsed++;
    TW.Audio.launch();
    TW.FX.sparks(b.position.x, b.position.y, 10);
  }

  function togglePlay() {
    if (S.mode === 'build') {
      S.mode = 'playing';
      S.playTime = 0;
      var bodies = TW.Physics.bodies();
      for (var i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (b.plugin && b.plugin.twKind === 'rocket') { b.plugin.twBurning = true; b.plugin.twFuel = 3; }
        M.Sleeping.set(b, false);
      }
      TW.UI.setPlayButton(true);
      TW.Audio.click();
    } else if (S.mode === 'playing') {
      S.mode = 'paused';
      TW.UI.setPlayButton(false);
      TW.UI.open('overlayPause');
    } else if (S.mode === 'paused') {
      S.mode = 'playing';
      TW.UI.close('overlayPause');
      TW.UI.setPlayButton(true);
      TW.Audio.click();
    }
  }

  function togglePause() {
    if (S.mode === 'playing') togglePlay();
    else if (S.mode === 'paused') togglePlay();
    else if (S.mode === 'build') toMenu();
  }

  function spawnProp(kind) {
    if (!S.level || S.level.id !== 'sandbox') return;
    var x = 300 + Math.random() * 680;
    if (kind === 'ball') TW.Levels.ball(x, 120, 16 + Math.random() * 8);
    else TW.Levels.block(x, 120, 52, 52);
    TW.Audio.place();
  }

  function winLevel(res) {
    if (S.won) return;
    S.won = true;
    S.mode = 'won';
    var points = res.stars * 500 + Math.max(0, 300 - Math.floor(S.playTime) * 5) +
      Math.max(0, S.level.budget - S.spent);
    TW.Save.setStars(S.level.id, res.stars, points);
    TW.Audio.win();
    TW.UI.setPlayButton(false);
    TW.UI.updateStars();
    var idx = -1;
    for (var i = 0; i < TW.Levels.LEVELS.length; i++) {
      if (TW.Levels.LEVELS[i].id === S.level.id) idx = i;
    }
    TW.UI.showResult(S.level.name + ' Complete!', res.line,
      res.stars + ' star' + (res.stars > 1 ? 's' : '') + ' · ' + points.toLocaleString('en-US') +
      ' points · $' + (S.level.budget - S.spent) + ' budget left · ' +
      S.playTime.toFixed(1) + 's', res.stars, idx >= 0 && idx + 1 < TW.Levels.LEVELS.length);
  }

  function checkDemolitionFail() {
    if (!S.level || S.level.id !== 'demolition' || S.won || S.failChecked) return;
    if (S.shotsUsed >= S.shots && S.playTime > 7) {
      S.failChecked = true;
      S.mode = 'won';
      TW.Audio.lose();
      TW.UI.setPlayButton(false);
      TW.UI.showResult('Out of Cannonballs!', 'The tower still stands. Rebuild and try again!',
        '0 stars · No points this time · Hint: aim for the base blocks', 0, false);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(50, now - S.last);
    S.last = now;
    if (S.mode === 'playing' && !S.frozen) {
      if (TW.Physics.getCollapseHeat() > 45) S.slowmoUntil = now + 1200;
      var ts = now < S.slowmoUntil ? 0.35 : 1;
      S.acc += dt;
      var steps = 0;
      while (S.acc >= TW.Physics.STEP && steps < 4) {
        TW.Physics.step(TW.Physics.STEP, ts);
        S.acc -= TW.Physics.STEP;
        S.playTime += TW.Physics.STEP / 1000;
        steps++;
      }
      if (S.acc > TW.Physics.STEP * 4) S.acc = 0;
      if (S.level && S.level.check) {
        var res = S.level.check(S, dt / 1000);
        if (res && res.won) winLevel(res);
        else checkDemolitionFail();
      }
    }
    TW.FX.update(dt / 1000);
    if (ctx) TW.Render.render(ctx, S, now / 1000);
    TW.UI.updateHUD(S);
  }

  // ---- Deterministic demo scenes for screenshots (?shot=1..4) ----
  function stepN(n) {
    for (var i = 0; i < n; i++) TW.Physics.step(TW.Physics.STEP, 1);
  }

  function runShot(n) {
    TW.UI.closeAllOverlays();
    if (n === 1) {
      // Cover: a tall tower mid-collapse after a TNT blast.
      startLevel('tower');
      TW.UI.closeAllOverlays();
      S.mode = 'playing';
      placeScripted('beamSteel', 640, 742, 0);
      for (var r = 0; r < 6; r++) {
        placeScripted('beamWood', 640 + (r % 2 ? 8 : -8), 720 - r * 18, 0);
        placeScripted('beamWood', 600, 712 - r * 18, Math.PI / 2);
        placeScripted('beamWood', 680, 712 - r * 18, Math.PI / 2);
      }
      placeScripted('beamWood', 640, 606, 0);
      placeScripted('weight', 640, 580, 0);
      var tnt = placeScripted('tnt', 706, 736, 0);
      TW.Levels.ball(850, 690, 16);
      stepN(28);
      if (tnt) TW.Physics.detonate(tnt);
      stepN(45);
    } else if (n === 2) {
      // Vehicle mid-flight over the ramp, rocket burning, balloon lifting.
      startLevel('vehicle');
      TW.UI.closeAllOverlays();
      S.mode = 'playing';
      var chassis = placeBare('beamSteel', 300, 690, 0);
      var w1 = placeBare('wheel', 262, 734, 0);
      var w2 = placeBare('wheel', 338, 734, 0);
      var rocket = placeBare('rocket', 300, 640, 1.2);
      var balloon = placeBare('balloon', 300, 545, 0);
      // Rigid links hold the vehicle together as one machine.
      function link(a, b) {
        if (!a || !b) return;
        var dx = b.position.x - a.position.x, dy = b.position.y - a.position.y;
        var c = M.Constraint.create({ bodyA: a, bodyB: b, pointA: { x: 0, y: 0 },
          pointB: { x: 0, y: 0 }, stiffness: 1, damping: 0.1,
          length: Math.hypot(dx, dy) });
        M.Composite.add(TW.Physics.world(), c);
      }
      link(chassis, w1); link(chassis, w2); link(chassis, rocket); link(chassis, balloon);
      stepN(30);
      var parts = [chassis, w1, w2, rocket, balloon];
      for (var i = 0; i < parts.length; i++) {
        if (parts[i]) {
          M.Sleeping.set(parts[i], false);
          M.Body.setVelocity(parts[i], { x: 6.5, y: 0 });
        }
      }
      if (rocket) rocket.plugin.twBurning = true;
      stepN(38);
    } else if (n === 3) {
      // Build mode: ghost beam over the gap, grid on, toolbar full.
      startLevel('bridge');
      TW.UI.closeAllOverlays();
      S.mode = 'build';
      placeScripted('beamWood', 420, 742, 0);
      placeScripted('beamWood', 470, 742, 0);
      placeScripted('beamSteel', 445, 722, 0);
      S.ghost = { part: 'beamWood', x: 690, y: 520, angle: Math.PI / 12, linkFirst: null };
      selectPart('beamWood');
    } else if (n === 4) {
      // Challenge win: intact bridge, ball safe, results panel up.
      startLevel('bridge');
      TW.UI.closeAllOverlays();
      S.mode = 'playing';
      // A stiff little truss across the gap: top chord, bottom chord, posts.
      placeScripted('beamWood', 560, 736, 0);
      placeScripted('beamWood', 680, 736, 0);
      placeScripted('beamWood', 800, 736, 0);
      placeScripted('beamSteel', 620, 758, 0);
      placeScripted('beamSteel', 740, 758, 0);
      placeScripted('beamWood', 620, 748, Math.PI / 2);
      placeScripted('beamWood', 740, 748, Math.PI / 2);
      if (S.ball) {
        M.Body.setPosition(S.ball, { x: 980, y: 730 });
        M.Body.setVelocity(S.ball, { x: 0, y: 0 });
      }
      stepN(12);
      S.mode = 'won';
      TW.UI.showResult('1 · Bridge the Gap Complete!', 'Bridge crossed! The ball rolled home.',
        '3 stars · 1,850 points · $40 budget left · 6.2s', 3, true);
    }
    S.frozen = true;
    document.title = 'shot-ready';
  }

  return {
    init: init, startLevel: startLevel, resetLevel: resetLevel, toMenu: toMenu,
    nextLevel: nextLevel, selectPart: selectPart, rotateGhost: rotateGhost,
    nudgeGhost: nudgeGhost, onMouseMove: onMouseMove, onCanvasClick: onCanvasClick,
    eraseAt: eraseAt, togglePlay: togglePlay, togglePause: togglePause,
    spawnProp: spawnProp, state: S
  };
})();

TW.Game.init();
