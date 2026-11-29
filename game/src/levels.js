// levels.js — the six challenges and the free-play sandbox: terrain, goals,
// budgets, win checks and star rules.
var TW = window.TW || (window.TW = {});

TW.Levels = (function () {
  var M = window.Matter;
  var GROUND_Y = 760;
  var W = 1280, H = 800;

  function staticBox(x, y, w, h, opts) {
    var b = M.Bodies.rectangle(x, y, w, h, Object.assign({ isStatic: true, friction: 0.9 }, opts || {}));
    b.plugin = b.plugin || {};
    b.plugin.twStatic = true;
    b.plugin.twKind = 'terrain';
    TW.Physics.addStatic(b);
    return b;
  }

  function groundFull() { staticBox(W / 2, GROUND_Y + 20, W, 40); }
  function groundLeft(right) { staticBox(right / 2, GROUND_Y + 20, right, 40); }
  function groundRight(left) { staticBox((W + left) / 2, GROUND_Y + 20, W - left, 40); }

  function ball(x, y, r, opts) {
    var b = M.Bodies.circle(x, y, r || 16, Object.assign({ density: 0.002, friction: 0.5, restitution: 0.35 }, opts || {}));
    b.plugin = b.plugin || {};
    b.plugin.twKind = 'ball';
    b.plugin.twProp = true;
    TW.Physics.addBody(b);
    return b;
  }

  function block(x, y, w, h, opts) {
    var b = M.Bodies.rectangle(x, y, w, h, Object.assign({ density: 0.0012, friction: 0.7, restitution: 0.05 }, opts || {}));
    b.plugin = b.plugin || {};
    b.plugin.twKind = 'block';
    b.plugin.twProp = true;
    b.plugin.twHome = { x: x, y: y };
    TW.Physics.addBody(b);
    return b;
  }

  var LEVELS = [
    {
      id: 'bridge', name: '1 · Bridge the Gap', short: 'Bridge',
      desc: 'A ball waits on the left cliff. Build a bridge across the gorge so the ball can roll to the far side.',
      goal: 'Get the ball past x = 900',
      budget: 120,
      setup: function (S) {
        groundLeft(520); groundRight(860);
        S.ball = ball(300, GROUND_Y - 20, 16);
        S.target = { x: 900, y: GROUND_Y - 40, r: 60 };
        S.marker = { kind: 'target', x: 1050, y: GROUND_Y, w: 220, label: 'SAFE GROUND' };
      },
      check: function (S) {
        if (S.ball && S.ball.position.x > 900 && S.ball.position.y < GROUND_Y - 4) {
          var used = S.spent / 120;
          return { won: true, line: 'Bridge crossed! The ball rolled home.',
                   stars: used <= 0.6 ? 3 : used <= 0.85 ? 2 : 1 };
        }
        return null;
      }
    },
    {
      id: 'tower', name: '2 · Sky Tower', short: 'Tower',
      desc: 'Build the tallest tower you can and hold any part above the gold line for 5 seconds.',
      goal: 'Hold a part above the line for 5s',
      budget: 150,
      setup: function (S) {
        groundFull();
        S.heightLine = 300;
        S.holdNeeded = 5;
        S.hold = 0;
        staticBox(640, GROUND_Y - 10, 200, 20); // starter plinth
      },
      check: function (S, dt) {
        var high = false;
        var bodies = TW.Physics.bodies();
        for (var i = 0; i < bodies.length; i++) {
          var b = bodies[i];
          if (b.plugin && b.plugin.twPlayer && b.position.y < 300 && !b.isStatic) { high = true; break; }
        }
        if (high) { S.hold += dt; } else { S.hold = 0; }
        if (S.hold >= 5) {
          var t = S.playTime;
          return { won: true, line: 'Tower stood tall for 5.0 seconds!',
                   stars: t <= 12 ? 3 : t <= 25 ? 2 : 1 };
        }
        return null;
      }
    },
    {
      id: 'catapult', name: '3 · Catapult Strike', short: 'Catapult',
      desc: 'Build a catapult and launch the ball into the red target. One ball, one glorious arc.',
      goal: 'Land the ball in the target',
      budget: 100,
      setup: function (S) {
        groundFull();
        S.ball = ball(180, GROUND_Y - 20, 16);
        S.target = { x: 1060, y: GROUND_Y - 30, r: 46 };
        S.marker = { kind: 'target', x: 1060, y: GROUND_Y, w: 110, label: 'TARGET' };
      },
      check: function (S) {
        if (S.ball) {
          var d = Math.hypot(S.ball.position.x - 1060, S.ball.position.y - (GROUND_Y - 30));
          if (d < 52) {
            var used = S.spent / 100;
            return { won: true, line: 'Direct hit! The target is smashed.',
                     stars: used <= 0.6 ? 3 : used <= 0.9 ? 2 : 1 };
          }
        }
        return null;
      }
    },
    {
      id: 'vehicle', name: '4 · Yard Racer', short: 'Vehicle',
      desc: 'Build a car from beams and wheels, strap on a rocket if you dare, and race it past the finish line.',
      goal: 'Cross the finish line at x = 1150',
      budget: 140,
      setup: function (S) {
        groundFull();
        S.finishX = 1150;
        // A little launch ramp to reward bold builders.
        var ramp = M.Bodies.trapezoid(660, GROUND_Y - 14, 130, 28, 0.35, { isStatic: true, friction: 0.6 });
        ramp.plugin = ramp.plugin || {}; ramp.plugin.twStatic = true; ramp.plugin.twKind = 'terrain';
        TW.Physics.addStatic(ramp);
      },
      check: function (S) {
        var bodies = TW.Physics.bodies();
        for (var i = 0; i < bodies.length; i++) {
          var b = bodies[i];
          if (b.plugin && b.plugin.twPlayer && b.position.x > 1150) {
            var t = S.playTime;
            return { won: true, line: 'Finish line crossed! What a machine.',
                     stars: t <= 8 ? 3 : t <= 18 ? 2 : 1 };
          }
        }
        return null;
      }
    },
    {
      id: 'balloon', name: '5 · Balloon Cargo', short: 'Balloon Cargo',
      desc: 'A heavy crate must reach the sky. Tie on enough balloons (and mind the wind) to lift it above the line.',
      goal: 'Lift the crate above the line for 3s',
      budget: 120,
      setup: function (S) {
        groundFull();
        S.cargo = block(640, GROUND_Y - 34, 68, 68, { density: 0.004 });
        S.cargo.plugin.twKind = 'cargo';
        S.heightLine = 280;
        S.holdNeeded = 3;
        S.hold = 0;
      },
      check: function (S, dt) {
        if (S.cargo && S.cargo.position.y < 280) { S.hold += dt; } else { S.hold = 0; }
        if (S.hold >= 3) {
          var used = S.spent / 120;
          return { won: true, line: 'Cargo delivered to the clouds!',
                   stars: used <= 0.6 ? 3 : used <= 0.85 ? 2 : 1 };
        }
        return null;
      }
    },
    {
      id: 'demolition', name: '6 · Demolition Crew', short: 'Demolition',
      desc: 'A block tower guards the yard. You have 3 cannonballs: click one while playing to fire it at the tower.',
      goal: 'Topple at least 8 of 12 blocks',
      budget: 60,
      setup: function (S) {
        groundFull();
        S.towerBlocks = [];
        for (var r = 0; r < 4; r++) {
          for (var c = 0; c < 3; c++) {
            S.towerBlocks.push(block(880 + c * 62, GROUND_Y - 26 - r * 52, 58, 48));
          }
        }
        S.shots = 3;
        S.shotsUsed = 0;
        // Three ready cannonballs on a rack.
        for (var i = 0; i < 3; i++) {
          var cb = ball(150 + i * 60, GROUND_Y - 18, 17, { density: 0.004 });
          cb.plugin.twKind = 'cannonball';
          cb.plugin.twPlayer = false;
          cb.plugin.twAmmo = true;
        }
      },
      check: function (S) {
        var down = 0;
        for (var i = 0; i < S.towerBlocks.length; i++) {
          var b = S.towerBlocks[i];
          if (!b || b.plugin.twGone) { down++; continue; }
          if (b.position.y > 640 || Math.abs(b.position.x - b.plugin.twHome.x) > 130 ||
              Math.abs(b.angle) > 0.9) down++;
        }
        if (down >= 8) {
          return { won: true, line: 'Tower down! ' + down + ' of 12 blocks toppled.',
                   stars: S.shotsUsed <= 1 ? 3 : S.shotsUsed <= 2 ? 2 : 1 };
        }
        return null;
      }
    }
  ];

  var SANDBOX = {
    id: 'sandbox', name: 'Free Play Sandbox', short: 'Sandbox',
    desc: 'An open yard, a fat budget, and no rules. Spawn balls and crates, stir up wind, shake the ground, or switch to moon gravity.',
    goal: 'Build anything. Break everything.',
    budget: 999,
    setup: function (S) { groundFull(); },
    check: function () { return null; }
  };

  function byId(id) {
    if (id === 'sandbox') return SANDBOX;
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i];
    return null;
  }

  return {
    LEVELS: LEVELS,
    SANDBOX: SANDBOX,
    byId: byId,
    GROUND_Y: GROUND_Y,
    W: W, H: H,
    staticBox: staticBox,
    ball: ball,
    block: block
  };
})();
