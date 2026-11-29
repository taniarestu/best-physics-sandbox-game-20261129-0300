// physics.js — Matter.js world: fixed timestep, wind, balloons, rockets,
// TNT blasts, breakable joints, impact feedback, cleanup of lost bodies.
var TW = window.TW || (window.TW = {});

TW.Physics = (function () {
  var M = window.Matter;
  var engine = null;
  var world = null;
  var joints = [];        // {constraint, a, b, strength}
  var tnts = [];          // bodies with TNT fuse data
  var rockets = [];       // bodies with rocket thrust data
  var balloons = [];      // bodies with lift data
  var onImpact = null;    // callback(bodyA, bodyB, speed)
  var onBreak = null;     // callback(x, y)
  var wind = 0;           // -1 .. 1
  var gravityScale = 1;
  var shake = 0;
  var slowmoUntil = 0;
  var collapseHeat = 0;
  var STEP = 1000 / 60;

  function createWorld() {
    engine = M.Engine.create({ enableSleeping: true });
    engine.positionIterations = 8;
    engine.velocityIterations = 6;
    world = engine.world;
    engine.gravity.y = 1;
    joints = []; tnts = []; rockets = []; balloons = [];
    wind = 0; gravityScale = 1; shake = 0; collapseHeat = 0; slowmoUntil = 0;
    M.Events.on(engine, 'collisionStart', handleCollision);
    return engine;
  }

  function destroyWorld() {
    if (engine) { M.Events.off(engine, 'collisionStart', handleCollision); M.Engine.clear(engine); M.World.clear(world, false); }
    engine = null; world = null;
  }

  function handleCollision(ev) {
    var pairs = ev.pairs;
    for (var i = 0; i < pairs.length; i++) {
      var p = pairs[i];
      var speed = Math.hypot(p.collision.depth * 60, 0);
      var rel = Math.hypot(
        (p.bodyA.velocity.x - p.bodyB.velocity.x),
        (p.bodyA.velocity.y - p.bodyB.velocity.y));
      if (rel > 3.5) {
        if (onImpact) onImpact(p.bodyA, p.bodyB, rel, p.collision.supports[0] || { x: 0, y: 0 });
        if (rel > 6) { shake = Math.min(14, shake + rel * 0.5); collapseHeat += rel; }
        // Hard hits snap weak joints and shatter glass.
        if (rel > 7) {
          breakJointsNear(p.bodyA, rel);
          breakJointsNear(p.bodyB, rel);
        }
        if (rel > 8.5) {
          shatterIfGlass(p.bodyA, rel); shatterIfGlass(p.bodyB, rel);
          fuseIfTnt(p.bodyA, rel); fuseIfTnt(p.bodyB, rel);
        }
      }
    }
  }

  function breakJointsNear(body, rel) {
    if (!body || !body.plugin || !body.plugin.twJoints) return;
    var list = body.plugin.twJoints;
    for (var i = list.length - 1; i >= 0; i--) {
      var j = list[i];
      if (rel > j.strength * 10) {
        removeJoint(j);
        if (onBreak) onBreak(body.position.x, body.position.y);
      }
    }
  }

  function shatterIfGlass(body, rel) {
    if (body && body.plugin && body.plugin.twKind === 'glass' && rel > 8.5) {
      if (onBreak) onBreak(body.position.x, body.position.y);
      removeBody(body);
    }
  }

  function fuseIfTnt(body, rel) {
    if (body && body.plugin && body.plugin.twKind === 'tnt' && rel > 8.5) detonate(body);
  }

  function addJoint(a, b, pointA, pointB, strength) {
    var c = M.Constraint.create({
      bodyA: a, bodyB: b, pointA: pointA, pointB: pointB,
      stiffness: 0.9, damping: 0.08, length: 0
    });
    var j = { constraint: c, a: a, b: b, strength: strength || 1.0 };
    joints.push(j);
    (a.plugin.twJoints = a.plugin.twJoints || []).push(j);
    (b.plugin.twJoints = b.plugin.twJoints || []).push(j);
    M.Composite.add(world, c);
    return j;
  }

  function removeJoint(j) {
    var idx = joints.indexOf(j);
    if (idx >= 0) joints.splice(idx, 1);
    [j.a, j.b].forEach(function (b) {
      if (b && b.plugin && b.plugin.twJoints) {
        var k = b.plugin.twJoints.indexOf(j);
        if (k >= 0) b.plugin.twJoints.splice(k, 1);
      }
    });
    M.Composite.remove(world, j.constraint);
  }

  function removeBody(body) {
    if (!body) return;
    if (body.plugin && body.plugin.twJoints) {
      var copy = body.plugin.twJoints.slice();
      for (var i = 0; i < copy.length; i++) removeJoint(copy[i]);
    }
    tnts = tnts.filter(function (b) { return b !== body; });
    rockets = rockets.filter(function (b) { return b !== body; });
    balloons = balloons.filter(function (b) { return b !== body; });
    M.Composite.remove(world, body);
  }

  function detonate(body) {
    if (!body || body.plugin.twGone) return;
    body.plugin.twGone = true;
    var x = body.position.x, y = body.position.y;
    var all = M.Composite.allBodies(world);
    for (var i = 0; i < all.length; i++) {
      var b = all[i];
      if (b.isStatic || b === body) continue;
      var dx = b.position.x - x, dy = b.position.y - y;
      var d = Math.hypot(dx, dy) || 1;
      if (d < 260) {
        var f = (1 - d / 260) * 0.09 * b.mass;
        M.Body.applyForce(b, b.position, { x: (dx / d) * f, y: (dy / d) * f - f * 0.25 });
        M.Sleeping.set(b, false);
      }
    }
    shake = 18;
    collapseHeat += 30;
    if (TW.FX) TW.FX.explosion(x, y);
    if (TW.Audio) TW.Audio.boom();
    removeBody(body);
  }

  function addBody(body) { M.Composite.add(world, body); return body; }
  function addStatic(body) { M.Composite.add(world, body); return body; }

  function step(dtMs, timeScale) {
    if (!engine) return;
    engine.gravity.y = 1 * gravityScale;
    var all = M.Composite.allBodies(world);
    for (var i = 0; i < all.length; i++) {
      var b = all[i];
      if (b.isStatic) continue;
      // Wind: a gentle push, scaled by body mass.
      if (wind !== 0) {
        M.Body.applyForce(b, b.position, { x: wind * 0.00009 * b.mass, y: 0 });
      }
      // Balloon lift: a strong fixed pull, so one balloon lifts a light load
      // and two lift the heavy cargo crate. Upward speed is capped.
      if (b.plugin && b.plugin.twKind === 'balloon') {
        M.Body.applyForce(b, b.position, { x: 0, y: -0.02 });
        if (b.velocity.y < -6) M.Body.setVelocity(b, { x: b.velocity.x, y: -6 });
        M.Body.setAngularVelocity(b, b.angularVelocity * 0.98);
      }
      // Rocket thrust along its nose while fuel lasts.
      if (b.plugin && b.plugin.twKind === 'rocket' && b.plugin.twFuel > 0 && b.plugin.twBurning) {
        b.plugin.twFuel -= dtMs / 1000;
        var a = b.angle - Math.PI / 2;
        M.Body.applyForce(b, b.position, { x: Math.cos(a) * 0.004 * b.mass, y: Math.sin(a) * 0.004 * b.mass });
        if (TW.FX) TW.FX.rocketFlame(b.position.x - Math.cos(a) * 34, b.position.y - Math.sin(a) * 34);
        M.Sleeping.set(b, false);
      }
      // Speed cap keeps the sim fair when chaotic.
      var sp = Math.hypot(b.velocity.x, b.velocity.y);
      if (sp > 32) M.Body.setVelocity(b, { x: b.velocity.x * 32 / sp, y: b.velocity.y * 32 / sp });
    }
    M.Engine.update(engine, dtMs * (timeScale || 1));
    // Post-update speed clamp: the solver can inject huge velocities on
    // over-stressed joints; clamp after the update so nothing tunnels
    // through the 40 px ground in a single step.
    var after = M.Composite.allBodies(world);
    for (var k = 0; k < after.length; k++) {
      var ab = after[k];
      if (ab.isStatic) continue;
      var asp = Math.hypot(ab.velocity.x, ab.velocity.y);
      if (asp > 32) M.Body.setVelocity(ab, { x: ab.velocity.x * 32 / asp, y: ab.velocity.y * 32 / asp });
    }
    // Cleanup: bodies that fell out of the yard are gone for good.
    var bodies = M.Composite.allBodies(world);
    for (var j = bodies.length - 1; j >= 0; j--) {
      var bb = bodies[j];
      if (!bb.isStatic && (bb.position.y > 980 || bb.position.x < -160 || bb.position.x > 1440)) {
        removeBody(bb);
      }
    }
    if (shake > 0) shake *= 0.86;
    if (shake < 0.3) shake = 0;
    collapseHeat *= 0.94;
  }

  function quake() {
    var all = M.Composite.allBodies(world);
    for (var i = 0; i < all.length; i++) {
      var b = all[i];
      if (b.isStatic) continue;
      M.Sleeping.set(b, false);
      M.Body.applyForce(b, b.position, { x: (Math.random() - 0.5) * 0.03 * b.mass, y: -Math.random() * 0.02 * b.mass });
    }
    shake = 16;
    collapseHeat += 25;
  }

  return {
    STEP: STEP,
    createWorld: createWorld,
    destroyWorld: destroyWorld,
    addBody: addBody,
    addStatic: addStatic,
    addJoint: addJoint,
    removeJoint: removeJoint,
    removeBody: removeBody,
    detonate: detonate,
    step: step,
    quake: quake,
    bodies: function () { return world ? M.Composite.allBodies(world) : []; },
    constraints: function () { return joints; },
    registerTnt: function (b) { tnts.push(b); },
    registerRocket: function (b) { rockets.push(b); },
    registerBalloon: function (b) { balloons.push(b); },
    setWind: function (w) { wind = Math.max(-1, Math.min(1, w)); },
    getWind: function () { return wind; },
    setGravityScale: function (s) { gravityScale = s; },
    getGravityScale: function () { return gravityScale; },
    getShake: function () { return shake; },
    addShake: function (n) { shake = Math.min(18, shake + n); },
    getCollapseHeat: function () { return collapseHeat; },
    setOnImpact: function (fn) { onImpact = fn; },
    setOnBreak: function (fn) { onBreak = fn; },
    engine: function () { return engine; },
    world: function () { return world; }
  };
})();
