// parts.js — the build catalog: every part a player can place, with its
// shape, cost, physics material and drawing style.
var TW = window.TW || (window.TW = {});

TW.Parts = (function () {
  var M = window.Matter;

  var CATALOG = [
    { id: 'beamWood',   name: 'Wood Beam',   cost: 10, w: 120, h: 16, color: '#b5773a', shape: 'rect',
      density: 0.0012, friction: 0.7, restitution: 0.05, desc: 'Light, cheap, snaps if bent hard' },
    { id: 'beamSteel',  name: 'Steel Beam',  cost: 25, w: 120, h: 14, color: '#8fa3b5', shape: 'rect',
      density: 0.0026, friction: 0.5, restitution: 0.05, desc: 'Heavy and strong, holds real weight' },
    { id: 'wheel',      name: 'Wheel',       cost: 20, w: 52, h: 52, color: '#2b2b33', shape: 'circle',
      density: 0.001, friction: 0.9, restitution: 0.15, desc: 'Rolls! The heart of any vehicle' },
    { id: 'balloon',    name: 'Balloon',     cost: 30, w: 60, h: 60, color: '#ff5a7a', shape: 'circle',
      density: 0.0002, friction: 0.2, restitution: 0.3, desc: 'Lifts whatever hangs below it' },
    { id: 'rocket',     name: 'Rocket',      cost: 35, w: 30, h: 64, color: '#e8e8f0', shape: 'rect',
      density: 0.001, friction: 0.4, restitution: 0.1, desc: '3 seconds of thrust when playing' },
    { id: 'weight',     name: 'Weight',      cost: 15, w: 44, h: 44, color: '#4a4a58', shape: 'rect',
      density: 0.006, friction: 0.8, restitution: 0.02, desc: 'Anchor, counterweight, wrecking mass' },
    { id: 'cannonball', name: 'Cannonball',  cost: 15, w: 34, h: 34, color: '#1c1c22', shape: 'circle',
      density: 0.004, friction: 0.4, restitution: 0.2, desc: 'Click while playing to fire it' },
    { id: 'glass',      name: 'Glass Pane',  cost: 12, w: 84, h: 84, color: '#aee6ff', shape: 'rect',
      density: 0.0008, friction: 0.2, restitution: 0.1, desc: 'Fragile: shatters on a hard hit' },
    { id: 'tnt',        name: 'TNT',         cost: 20, w: 38, h: 38, color: '#d42a1e', shape: 'rect',
      density: 0.001, friction: 0.6, restitution: 0.05, desc: 'Click while playing to blow it up' },
    { id: 'rope',       name: 'Rope',        cost: 8, w: 0, h: 0, color: '#d9b380', shape: 'link',
      density: 0, friction: 0, restitution: 0, desc: 'Click two parts to tie them loosely' },
    { id: 'spring',     name: 'Spring',      cost: 12, w: 0, h: 0, color: '#ffd23c', shape: 'link',
      density: 0, friction: 0, restitution: 0, desc: 'Click two parts to join them bouncy' }
  ];

  function byId(id) {
    for (var i = 0; i < CATALOG.length; i++) if (CATALOG[i].id === id) return CATALOG[i];
    return null;
  }

  function createPart(typeId, x, y, angle) {
    var def = byId(typeId);
    if (!def || def.shape === 'link') return null;
    var opts = {
      density: def.density, friction: def.friction, restitution: def.restitution,
      angle: angle || 0, chamfer: { radius: 3 }
    };
    var body;
    if (def.shape === 'circle') {
      body = M.Bodies.circle(x, y, def.w / 2, opts);
    } else {
      body = M.Bodies.rectangle(x, y, def.w, def.h, opts);
    }
    body.plugin = body.plugin || {};
    body.plugin.twKind = typeId;
    body.plugin.twCost = def.cost;
    body.plugin.twPlayer = true;
    body.plugin.twBorn = Date.now();
    if (typeId === 'rocket') { body.plugin.twFuel = 3; body.plugin.twBurning = false; TW.Physics.registerRocket(body); }
    if (typeId === 'balloon') { TW.Physics.registerBalloon(body); }
    if (typeId === 'tnt') { TW.Physics.registerTnt(body); }
    return body;
  }

  // Weld a fresh part to every player/static body it touches or nearly touches.
  function weldToNeighbors(body) {
    var all = TW.Physics.bodies();
    var made = 0;
    for (var i = 0; i < all.length; i++) {
      var other = all[i];
      if (other === body || other.isSensor) continue;
      if (!other.plugin || (!other.plugin.twPlayer && !other.plugin.twStatic)) continue;
      var dx = Math.abs(other.position.x - body.position.x);
      var dy = Math.abs(other.position.y - body.position.y);
      var reach = (Math.max(other.circleRadius || 0, (other.bounds.max.x - other.bounds.min.x) / 2) +
                   Math.max(body.circleRadius || 0, (body.bounds.max.x - body.bounds.min.x) / 2)) * 0.72;
      if (Math.hypot(dx, dy) < reach + 26) {
        var mx = (other.position.x + body.position.x) / 2;
        var my = (other.position.y + body.position.y) / 2;
        TW.Physics.addJoint(other, body,
          { x: mx - other.position.x, y: my - other.position.y },
          { x: mx - body.position.x, y: my - body.position.y }, 1.0);
        made++;
        if (made >= 3) break;
      }
    }
    return made;
  }

  function linkBodies(a, b, kind) {
    if (!a || !b || a === b) return null;
    var c = M.Constraint.create({
      bodyA: a, bodyB: b,
      pointA: { x: 0, y: 0 }, pointB: { x: 0, y: 0 },
      stiffness: kind === 'spring' ? 0.12 : 0.9,
      damping: kind === 'spring' ? 0.05 : 0.02,
      length: kind === 'spring' ? Math.max(20, Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y) * 0.6) : 0
    });
    M.Composite.add(TW.Physics.world(), c);
    var j = { constraint: c, a: a, b: b, strength: kind === 'spring' ? 0.7 : 1.2, linkKind: kind };
    (a.plugin.twJoints = a.plugin.twJoints || []).push(j);
    (b.plugin.twJoints = b.plugin.twJoints || []).push(j);
    return j;
  }

  return {
    CATALOG: CATALOG,
    byId: byId,
    createPart: createPart,
    weldToNeighbors: weldToNeighbors,
    linkBodies: linkBodies
  };
})();
