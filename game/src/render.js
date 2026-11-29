// render.js — canvas drawing: sunset sky, textured materials, particles,
// wind streaks, ghost preview, goal markers, screen shake.
var TW = window.TW || (window.TW = {});

TW.FX = (function () {
  var particles = [];
  var clouds = [];
  for (var i = 0; i < 6; i++) {
    clouds.push({ x: Math.random() * 1280, y: 50 + Math.random() * 130, s: 0.6 + Math.random() * 0.9, v: 4 + Math.random() * 8 });
  }

  function spawn(x, y, opts) {
    for (var i = 0; i < (opts.n || 8); i++) {
      particles.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * (opts.spread || 4),
        vy: -Math.random() * (opts.up || 3) - 0.5,
        life: 0.5 + Math.random() * 0.7, max: 1.2,
        size: 2 + Math.random() * (opts.size || 4),
        color: opts.color || '#c9a06a', grav: opts.grav !== undefined ? opts.grav : 0.12,
        kind: opts.kind || 'dust'
      });
    }
    if (particles.length > 500) particles.splice(0, particles.length - 500);
  }

  return {
    dust: function (x, y, n) { spawn(x, y, { n: n || 8, color: '#c9a06a', spread: 3.5, up: 2, size: 5 }); },
    sparks: function (x, y, n) { spawn(x, y, { n: n || 10, color: '#ffd23c', spread: 6, up: 4, size: 3, kind: 'spark' }); },
    shards: function (x, y, n) { spawn(x, y, { n: n || 12, color: '#aee6ff', spread: 5, up: 3.5, size: 4, kind: 'shard' }); },
    explosion: function (x, y) {
      spawn(x, y, { n: 26, color: '#ff7a2a', spread: 9, up: 6, size: 7, kind: 'flame' });
      spawn(x, y, { n: 16, color: '#5a5a66', spread: 5, up: 4, size: 9, kind: 'smoke' });
      spawn(x, y, { n: 10, color: '#ffd23c', spread: 11, up: 7, size: 3, kind: 'spark' });
    },
    rocketFlame: function (x, y) {
      particles.push({ x: x + (Math.random() - 0.5) * 8, y: y, vx: (Math.random() - 0.5) * 1.5,
        vy: 2 + Math.random() * 2, life: 0.35, max: 0.35, size: 5 + Math.random() * 4,
        color: Math.random() > 0.5 ? '#ff9a3c' : '#ffd23c', grav: -0.02, kind: 'flame' });
    },
    update: function (dt) {
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.vy += p.grav; p.x += p.vx; p.y += p.vy;
        p.vx *= 0.985; p.vy *= 0.985;
      }
      for (var j = 0; j < clouds.length; j++) {
        clouds[j].x += clouds[j].v * dt;
        if (clouds[j].x > 1400) clouds[j].x = -180;
      }
    },
    drawParticles: function (ctx) {
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        var a = Math.max(0, p.life / p.max);
        ctx.globalAlpha = a * 0.9;
        ctx.fillStyle = p.color;
        if (p.kind === 'shard') {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 6);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6); ctx.restore();
        } else {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
    clouds: clouds
  };
})();

TW.Render = (function () {
  var W = 1280, H = 800, GROUND_Y = 760;

  function sky(ctx, t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2b1055');
    g.addColorStop(0.42, '#7a2d6e');
    g.addColorStop(0.68, '#ff7a3c');
    g.addColorStop(0.85, '#ffb347');
    g.addColorStop(1, '#3a1c2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Sun.
    var sg = ctx.createRadialGradient(1020, 210, 10, 1020, 210, 120);
    sg.addColorStop(0, 'rgba(255,240,180,0.95)');
    sg.addColorStop(0.35, 'rgba(255,190,90,0.55)');
    sg.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(1020, 210, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(1020, 210, 46, 0, Math.PI * 2); ctx.fill();
    // Clouds.
    ctx.fillStyle = 'rgba(255,220,200,0.20)';
    var clouds = TW.FX.clouds;
    for (var i = 0; i < clouds.length; i++) {
      var c = clouds[i];
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 90 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 50 * c.s, c.y + 8, 60 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills + crane silhouette.
    ctx.fillStyle = 'rgba(60,20,70,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.quadraticCurveTo(300, 540, 620, 610);
    ctx.quadraticCurveTo(950, 660, 1280, 580);
    ctx.lineTo(1280, 760); ctx.lineTo(0, 760); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,14,50,0.8)';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(1120, 620); ctx.lineTo(1120, 420); ctx.lineTo(1240, 420); ctx.moveTo(1120, 450); ctx.lineTo(1180, 450); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,14,50,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(1180, 450); ctx.lineTo(1180, 540); ctx.stroke();
  }

  function ground(ctx) {
    ctx.fillStyle = '#5d3a1e';
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = '#7d5230';
    ctx.fillRect(0, GROUND_Y, W, 10);
    ctx.fillStyle = '#8fae5a';
    ctx.fillRect(0, GROUND_Y, W, 5);
    // Dirt speckles.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (var x = 20; x < W; x += 46) {
      ctx.fillRect(x, GROUND_Y + 16 + ((x * 7) % 14), 12, 4);
    }
  }

  function drawBody(ctx, b) {
    var kind = (b.plugin && b.plugin.twKind) || 'block';
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    var minX = b.bounds.min.x, maxX = b.bounds.max.x, minY = b.bounds.min.y, maxY = b.bounds.max.y;
    var w = maxX - minX, h = maxY - minY;
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    if (kind === 'beamWood') { woodBeam(ctx, w, h); }
    else if (kind === 'beamSteel') { steelBeam(ctx, w, h); }
    else if (kind === 'wheel') { wheel(ctx, b.circleRadius || 26); }
    else if (kind === 'balloon') { balloon(ctx, b.circleRadius || 30); }
    else if (kind === 'rocket') { rocket(ctx, w, h); }
    else if (kind === 'weight') { weight(ctx, w, h); }
    else if (kind === 'cannonball') { cannonball(ctx, b.circleRadius || 17); }
    else if (kind === 'ball') { ballBody(ctx, b.circleRadius || 16); }
    else if (kind === 'glass') { glassPane(ctx, w, h); }
    else if (kind === 'tnt') { tntBox(ctx, w, h); }
    else if (kind === 'cargo') { cargoBox(ctx, w, h); }
    else if (kind === 'terrain') { terrain(ctx, w, h); }
    else { blockBody(ctx, w, h, kind); }
    ctx.restore();
    // Joint dots.
    if (b.plugin && b.plugin.twJoints) {
      ctx.fillStyle = '#ffd23c';
      for (var i = 0; i < b.plugin.twJoints.length; i++) {
        var j = b.plugin.twJoints[i];
        var px = j.a === b ? b.position.x + j.constraint.pointA.x : b.position.x + j.constraint.pointB.x;
        var py = j.a === b ? b.position.y + j.constraint.pointA.y : b.position.y + j.constraint.pointB.y;
        ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function woodBeam(ctx, w, h) {
    ctx.fillStyle = '#b5773a'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#8a5a28';
    ctx.fillRect(-w / 2, -h / 2, w, 3); ctx.fillRect(-w / 2, h / 2 - 3, w, 3);
    ctx.strokeStyle = 'rgba(90,55,20,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, -h / 4); ctx.lineTo(w / 2 - 6, -h / 4);
    ctx.moveTo(-w / 2 + 10, h / 4); ctx.lineTo(w / 2 - 10, h / 4);
    ctx.stroke();
    ctx.fillStyle = '#5d3a1e';
    ctx.beginPath(); ctx.arc(-w / 2 + 8, 0, 2.5, 0, Math.PI * 2); ctx.arc(w / 2 - 8, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  function steelBeam(ctx, w, h) {
    var g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#c3d2de'); g.addColorStop(0.5, '#8fa3b5'); g.addColorStop(1, '#6b7f92');
    ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#dfe9f2'; ctx.fillRect(-w / 2, -h / 2, w, 2.5);
    ctx.fillStyle = '#3d4a57';
    ctx.beginPath();
    ctx.arc(-w / 2 + 9, 0, 3, 0, Math.PI * 2); ctx.arc(w / 2 - 9, 0, 3, 0, Math.PI * 2);
    ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
  }

  function wheel(ctx, r) {
    ctx.fillStyle = '#22222a';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3a44';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#16161c'; ctx.lineWidth = 3;
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
      ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); ctx.stroke();
    }
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1503';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.09, 0, Math.PI * 2); ctx.fill();
  }

  function balloon(ctx, r) {
    var g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ff8ba0'); g.addColorStop(0.6, '#ff5a7a'); g.addColorStop(1, '#c22a4a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.4, r * 0.28, r * 0.45, -0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.8); ctx.lineTo(-r * 0.2, r * 1.25);
    ctx.moveTo(r * 0.5, r * 0.8); ctx.lineTo(r * 0.2, r * 1.25); ctx.stroke();
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(-r * 0.2, r * 1.2, r * 0.4, r * 0.22);
  }

  function rocket(ctx, w, h) {
    ctx.fillStyle = '#e8e8f0';
    ctx.beginPath();
    ctx.moveTo(-w / 2, h / 2); ctx.lineTo(-w / 2, -h / 4);
    ctx.quadraticCurveTo(0, -h / 2 - 12, w / 2, -h / 4);
    ctx.lineTo(w / 2, h / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d42a1e';
    ctx.fillRect(-w / 2, h / 2 - 10, w, 10);
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath(); ctx.moveTo(-w / 2, h / 2); ctx.lineTo(-w / 2 - 10, h / 2 + 12); ctx.lineTo(-w / 2, h / 2 + 4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 + 10, h / 2 + 12); ctx.lineTo(w / 2, h / 2 + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5fb7ff';
    ctx.beginPath(); ctx.arc(0, -h / 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a4a6a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -h / 6, 7, 0, Math.PI * 2); ctx.stroke();
  }

  function weight(ctx, w, h) {
    var g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#6a6a78'); g.addColorStop(1, '#33333e');
    ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = '#1c1c22'; ctx.lineWidth = 2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('25t', 0, 1);
  }

  function cannonball(ctx, r) {
    var g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#4a4a58'); g.addColorStop(1, '#101014');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.4, r * 0.25, 0, Math.PI * 2); ctx.fill();
  }

  function ballBody(ctx, r) {
    var g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ff8b5a'); g.addColorStop(1, '#c22a1e');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.4, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }

  function glassPane(ctx, w, h) {
    ctx.fillStyle = 'rgba(174,230,255,0.45)';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = 'rgba(220,245,255,0.95)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-w / 2 + 8, h / 2 - 8); ctx.lineTo(w / 2 - 8, -h / 2 + 8); ctx.stroke();
  }

  function tntBox(ctx, w, h) {
    ctx.fillStyle = '#d42a1e'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#8f150c'; ctx.fillRect(-w / 2, -h / 2, w, 6); ctx.fillRect(-w / 2, h / 2 - 6, w, 6);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TNT', 0, 1);
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.quadraticCurveTo(6, -h / 2 - 10, 12, -h / 2 - 8); ctx.stroke();
  }

  function cargoBox(ctx, w, h) {
    ctx.fillStyle = '#c98a3a'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = '#7a5220'; ctx.lineWidth = 3; ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, h / 2);
    ctx.moveTo(w / 2, -h / 2); ctx.lineTo(-w / 2, h / 2); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Verdana'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CARGO', 0, 1);
  }

  function terrain(ctx, w, h) {
    ctx.fillStyle = '#4a2e16'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-w / 2, -h / 2, w, 6);
  }

  function blockBody(ctx, w, h) {
    ctx.fillStyle = '#9a7a4a'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2; ctx.strokeRect(-w / 2, -h / 2, w, h);
  }

  function drawLinks(ctx) {
    var joints = TW.Physics.constraints();
    for (var i = 0; i < joints.length; i++) {
      var j = joints[i];
      if (j.linkKind) {
        ctx.strokeStyle = j.linkKind === 'spring' ? '#ffd23c' : '#d9b380';
        ctx.lineWidth = j.linkKind === 'spring' ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(j.a.position.x, j.a.position.y);
        ctx.lineTo(j.b.position.x, j.b.position.y);
        ctx.stroke();
      }
    }
  }

  function drawMarkers(ctx, S) {
    if (!S || !S.level) return;
    var L = S.level;
    if (S.target) {
      ctx.save();
      ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(S.target.x, S.target.y, S.target.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,59,48,0.18)';
      ctx.beginPath(); ctx.arc(S.target.x, S.target.y, S.target.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center';
      ctx.fillText('TARGET', S.target.x, S.target.y - S.target.r - 8);
      ctx.restore();
    }
    if (S.marker) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,210,60,0.9)';
      ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'center';
      ctx.fillText(S.marker.label, S.marker.x, S.marker.y - 14);
      ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(S.marker.x - S.marker.w / 2, S.marker.y - 6);
      ctx.lineTo(S.marker.x + S.marker.w / 2, S.marker.y - 6); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (S.finishX) {
      ctx.save();
      ctx.fillStyle = '#fff';
      for (var y = 0; y < 8; y++) {
        for (var x = 0; x < 2; x++) {
          if ((x + y) % 2 === 0) ctx.fillRect(S.finishX + x * 12, GROUND_Y - 96 + y * 12, 12, 12);
        }
      }
      ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'center';
      ctx.fillText('FINISH', S.finishX + 12, GROUND_Y - 104);
      ctx.restore();
    }
    if (S.heightLine) {
      ctx.save();
      ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.moveTo(210, S.heightLine); ctx.lineTo(1270, S.heightLine); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'left';
      ctx.fillText('HEIGHT LINE — hold a part above it', 220, S.heightLine - 10);
      if (S.hold > 0) {
        ctx.fillStyle = '#fff';
        ctx.fillText('Holding… ' + S.hold.toFixed(1) + 's / ' + S.holdNeeded + 's', 220, S.heightLine + 24);
      }
      ctx.restore();
    }
    if (S.level.id === 'demolition') {
      ctx.save();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'left';
      ctx.fillText('Cannonballs left: ' + (S.shots - S.shotsUsed), 220, 84);
      ctx.restore();
    }
  }

  function drawGrid(ctx, S) {
    if (!S || S.mode !== 'build') return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1;
    for (var x = 210; x <= 1270; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 60); ctx.lineTo(x, GROUND_Y); ctx.stroke();
    }
    for (var y = 60; y <= GROUND_Y; y += 20) {
      ctx.beginPath(); ctx.moveTo(210, y); ctx.lineTo(1270, y); ctx.stroke();
    }
    ctx.restore();
  }

  function drawGhost(ctx, S) {
    var g = S.ghost;
    if (!g || S.mode !== 'build' || !g.part) return;
    var def = TW.Parts.byId(g.part);
    if (!def || def.shape === 'link') {
      ctx.save();
      ctx.fillStyle = 'rgba(255,210,60,0.9)';
      ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'center';
      ctx.fillText(g.linkFirst ? 'Now click the SECOND part to link' : 'Click the FIRST part to link', g.x, g.y - 14);
      ctx.beginPath(); ctx.arc(g.x, g.y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    ctx.globalAlpha = 0.55;
    var fake = { position: { x: 0, y: 0 }, angle: 0, bounds: { min: { x: -def.w / 2, y: -def.h / 2 }, max: { x: def.w / 2, y: def.h / 2 } },
      circleRadius: def.w / 2, plugin: { twKind: g.part } };
    drawBody(ctx, fake);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.strokeRect(-def.w / 2 - 4, -def.h / 2 - 4, def.w + 8, def.h + 8);
    ctx.setLineDash([]);
    ctx.restore();
    // Snap lines.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,60,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(g.x, 60); ctx.lineTo(g.x, GROUND_Y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(210, g.y); ctx.lineTo(1270, g.y); ctx.stroke();
    ctx.restore();
  }

  function drawWind(ctx, S) {
    var w = TW.Physics.getWind();
    if (!w) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(190,230,255,0.55)'; ctx.lineWidth = 2;
    var dir = w > 0 ? 1 : -1;
    for (var i = 0; i < 5; i++) {
      var y = 90 + i * 110 + ((Date.now() / 28 + i * 260) % 260);
      var x0 = dir > 0 ? 220 + ((Date.now() / 9 + i * 180) % 900) : 1180 - ((Date.now() / 9 + i * 180) % 900);
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + dir * 46, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0 + dir * 46, y); ctx.lineTo(x0 + dir * 34, y - 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0 + dir * 46, y); ctx.lineTo(x0 + dir * 34, y + 6); ctx.stroke();
    }
    ctx.restore();
  }

  function drawGoalBanner(ctx, S) {
    if (!S || !S.level || S.mode === 'menu') return;
    ctx.save();
    ctx.fillStyle = 'rgba(20,8,32,0.75)';
    ctx.fillRect(216, 58, 820, 30);
    ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    var goal = S.level.goal || '';
    var mode = S.mode === 'build' ? 'BUILD' : S.mode === 'playing' ? 'PLAYING' : S.mode.toUpperCase();
    ctx.fillText(mode + '  ·  ' + goal, 226, 74);
    ctx.restore();
  }

  function render(ctx, S, t) {
    ctx.save();
    var sh = TW.Physics.getShake();
    if (sh > 0.3) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    sky(ctx, t);
    drawGrid(ctx, S);
    ground(ctx);
    drawMarkers(ctx, S);
    drawLinks(ctx);
    var bodies = TW.Physics.bodies();
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (b.position.y < 40) continue;
      drawBody(ctx, b);
    }
    TW.FX.drawParticles(ctx);
    drawGhost(ctx, S);
    drawWind(ctx, S);
    drawGoalBanner(ctx, S);
    ctx.restore();
  }

  return { render: render, drawBody: drawBody };
})();
