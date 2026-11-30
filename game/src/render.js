// Everything the player sees: the dusk cliffside stage, the two fighters drawn with code,
// health and meter bars, hit sparks, and every screen (title, select, fight, round, winner).
// It only reads match state — it never changes it.





const SCREEN = {
  TITLE: 'title',
  SELECT: 'select',
  FIGHT: 'fight',
  PAUSED: 'paused',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStage(ctx, time) {
  // Dusk sky, low sun, two ridges and the stone floor of the cliffside dojo.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(0.82, COLORS.skyLow);
  sky.addColorStop(1, '#2a1a20');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(700, 250, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,179,71,0.25)';
  ctx.beginPath();
  ctx.arc(700, 250, 70, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, 380);
  ctx.lineTo(180, 220);
  ctx.lineTo(360, 360);
  ctx.lineTo(540, 240);
  ctx.lineTo(760, 380);
  ctx.lineTo(960, 300);
  ctx.lineTo(960, 460);
  ctx.lineTo(0, 460);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = COLORS.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.lineTo(240, 320);
  ctx.lineTo(480, 410);
  ctx.lineTo(720, 330);
  ctx.lineTo(960, 420);
  ctx.lineTo(960, 470);
  ctx.lineTo(0, 470);
  ctx.closePath();
  ctx.fill();

  // Stone pillars and paper lanterns frame the fighting ground.
  for (const px of [36, 892]) {
    ctx.fillStyle = COLORS.pillar;
    ctx.fillRect(px, 180, 32, FLOOR_Y - 180);
    ctx.fillStyle = '#5a4034';
    ctx.fillRect(px - 6, 168, 44, 16);
    ctx.fillRect(px - 6, FLOOR_Y - 12, 44, 12);
    ctx.fillStyle = '#ff9a3d';
    const sway = Math.sin(time * 1.4 + px) * 3;
    ctx.beginPath();
    ctx.ellipse(px + 16 + sway, 210, 12, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.ellipse(px + 16 + sway, 210, 5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = COLORS.floor;
  ctx.fillRect(0, FLOOR_Y, VIEW.width, VIEW.height - FLOOR_Y);
  ctx.fillStyle = COLORS.floorLine;
  ctx.fillRect(0, FLOOR_Y, VIEW.width, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 9; i += 1) ctx.fillRect(60 + i * 100, FLOOR_Y + 22, 52, 3);
  // The centre line of the duelling ground.
  ctx.fillStyle = 'rgba(255,210,63,0.5)';
  ctx.fillRect(VIEW.width / 2 - 2, FLOOR_Y + 6, 4, 10);
}

/** A fighter drawn from code: silhouette, stance, attack poses and the hit flash. */
function drawFighter(ctx, f, time) {
  const c = f.def.colors;
  const x = f.x;
  const ground = FLOOR_Y - f.y;
  const dir = f.facing;
  const crouch = f.state === STATE.CROUCH || f.state === STATE.BLOCK || f.move === 'sweep';
  const hScale = crouch ? 0.72 : 1;
  const bob = f.state === STATE.IDLE ? Math.sin(time * 3 + f.x) * 2 : 0;
  const walkSwing = f.state === STATE.WALK ? Math.sin(f.walkPhase) * 6 : 0;
  const lean = f.state === STATE.ATTACK && f.move === 'heavy' ? 10 * dir
    : f.state === STATE.ATTACK && f.move === 'jab' ? 6 * dir
    : f.state === STATE.HIT ? -8 * dir : 0;
  const down = f.state === STATE.DOWN || f.state === STATE.KO;

  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(dir * 1.3, 1.3);
  if (down) {
    // Lying flat on the floor, head toward the winner.
    ctx.rotate(-Math.PI / 2 * 0.9);
    ctx.translate(0, -8);
  }

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = f.flash > 0;
  const body = flash ? '#ffffff' : c.main;
  const dark = flash ? '#ffffff' : c.dark;
  const skin = flash ? '#ffffff' : c.skin;

  const hipY = -58 * hScale + bob;
  const shoulderY = -96 * hScale + bob;
  const headY = -112 * hScale + bob;

  // Legs.
  ctx.fillStyle = dark;
  const legSpread = f.def.build === 'bulky' ? 15 : 11;
  const frontLeg = f.state === STATE.WALK ? walkSwing : 8;
  ctx.fillRect(-legSpread - 5 + frontLeg * 0.4, hipY, 11, -hipY - 2);
  ctx.fillRect(legSpread - 6 - frontLeg * 0.4, hipY, 11, -hipY - 2);
  // Feet.
  ctx.fillStyle = flash ? '#ffffff' : '#2b1d16';
  ctx.fillRect(-legSpread - 7 + frontLeg * 0.4, -8, 18, 8);
  ctx.fillRect(legSpread - 8 - frontLeg * 0.4, -8, 18, 8);

  // Torso.
  ctx.fillStyle = body;
  if (f.def.build === 'bulky') {
    roundRect(ctx, -24, shoulderY, 48, hipY - shoulderY + 6, 10);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-14, shoulderY);
    ctx.lineTo(14, shoulderY);
    ctx.lineTo(10, hipY + 6);
    ctx.lineTo(-10, hipY + 6);
    ctx.closePath();
    ctx.fill();
  }
  // Belt and chest mark.
  ctx.fillStyle = c.accent;
  ctx.fillRect(-24, hipY - 2, 48, 5);
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(0, shoulderY + 18, 7, 0, Math.PI * 2);
  ctx.fill();

  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(4, headY, 13, 0, Math.PI * 2);
  ctx.fill();
  // Helm / crest: Cinder wears horns, Gale a tall crest.
  ctx.fillStyle = c.main;
  if (f.def.build === 'bulky') {
    ctx.beginPath();
    ctx.moveTo(-6, headY - 8);
    ctx.lineTo(-16, headY - 22);
    ctx.lineTo(-2, headY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, headY - 10);
    ctx.lineTo(20, headY - 22);
    ctx.lineTo(14, headY - 8);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-8, headY - 8);
    ctx.quadraticCurveTo(4, headY - 34, 18, headY - 12);
    ctx.lineTo(12, headY - 4);
    ctx.closePath();
    ctx.fill();
  }
  // Eye.
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(10, headY - 3, 4, 3);

  // Scarf trailing behind Gale; Cinder's shoulder cape instead.
  if (f.def.build === 'slim') {
    ctx.fillStyle = c.light;
    const wave = Math.sin(time * 5 + f.x) * 5;
    ctx.beginPath();
    ctx.moveTo(-10, shoulderY + 4);
    ctx.quadraticCurveTo(-34, shoulderY + 8 + wave, -46, shoulderY + 18 + wave);
    ctx.lineTo(-40, shoulderY + 26 + wave);
    ctx.quadraticCurveTo(-26, shoulderY + 16, -8, shoulderY + 12);
    ctx.closePath();
    ctx.fill();
  }

  // Arms: the pose depends on the state, so a block, a jab and a heavy read at a glance.
  const armY = shoulderY + 10;
  ctx.lineCap = 'round';
  function arm(angle, len, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(4, armY);
    const ex = 4 + Math.cos(angle) * len;
    const ey = armY + Math.sin(angle) * len;
    ctx.lineTo(ex, ey);
    ctx.stroke();
    return { x: ex, y: ey };
  }
  if (f.state === STATE.BLOCK || f.state === STATE.BLOCKSTUN) {
    arm(-1.1, 34, skin, 9);
    arm(-0.5, 30, skin, 9);
    ctx.fillStyle = c.accent;
    ctx.fillRect(26, armY - 26, 5, 34);
  } else if (f.state === STATE.ATTACK && f.move === 'jab') {
    const ext = Math.min(1, f.moveTime / MOVES.jab.startup) * 34;
    arm(0, 26 + ext, skin, 9);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(4 + 26 + ext, armY, 8, 0, Math.PI * 2);
    ctx.fill();
    arm(-0.9, 22, skin, 8);
  } else if (f.state === STATE.ATTACK && f.move === 'heavy') {
    const ext = Math.min(1, f.moveTime / MOVES.heavy.startup) * 44;
    arm(-0.15, 30 + ext, skin, 11);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(4 + 30 + ext, armY - 4, 11, 0, Math.PI * 2);
    ctx.fill();
    arm(0.9, 20, skin, 8);
  } else if (f.state === STATE.ATTACK && f.move === 'sweep') {
    arm(-0.7, 26, skin, 9);
    arm(0.6, 22, skin, 8);
    // The sweeping leg extends low and forward.
    ctx.fillStyle = dark;
    ctx.fillRect(6, -14, 44, 9);
  } else if (f.state === STATE.ATTACK && f.move === 'special') {
    const glow = Math.min(1, f.moveTime / MOVES.special.startup);
    arm(0, 30, skin, 9);
    ctx.fillStyle = c.accent;
    ctx.globalAlpha = 0.4 + glow * 0.6;
    ctx.beginPath();
    ctx.arc(44, armY, 8 + glow * 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    arm(0.9, 20, skin, 8);
  } else if (f.state === STATE.ATTACK) {
    arm(-0.2, 40, skin, 9);
    arm(0.8, 20, skin, 8);
  } else if (f.state === STATE.HIT) {
    arm(-2.2, 26, skin, 9);
    arm(-1.6, 24, skin, 8);
  } else {
    // Guard: fists up, ready.
    const guardBob = Math.sin(time * 3 + f.x) * 2;
    arm(-0.9, 24, skin, 9);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(4 + Math.cos(-0.9) * 24, armY + Math.sin(-0.9) * 24 + guardBob, 7, 0, Math.PI * 2);
    ctx.fill();
    arm(-0.4, 22, skin, 9);
  }
  ctx.restore();

  // Blocking guard shimmer, drawn in world space.
  if (f.state === STATE.BLOCK) {
    ctx.strokeStyle = 'rgba(155,232,255,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + dir * 30, FLOOR_Y - f.y - 70, 34, -1.2, 1.2);
    ctx.stroke();
  }
}

function drawProjectile(ctx, p) {
  const c = p.owner.def.colors;
  const grad = ctx.createRadialGradient(p.x, FLOOR_Y + p.y, 2, p.x, FLOOR_Y + p.y, p.radius + 10);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.4, c.accent);
  grad.addColorStop(1, 'rgba(232,84,47,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, FLOOR_Y + p.y, p.radius + 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.main;
  ctx.beginPath();
  ctx.arc(p.x, FLOOR_Y + p.y, p.radius * 0.7, 0, Math.PI * 2);
  ctx.fill();
}

function drawSparks(ctx, sparks) {
  for (const s of sparks) {
    const alpha = Math.max(0, s.life / s.maxLife);
    const y = FLOOR_Y + s.y;
    if (s.kind === 'flash') {
      ctx.fillStyle = `rgba(255,240,150,${alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, y, s.size * (1 + (1 - alpha)), 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.fillStyle = s.kind === 'block' ? `rgba(155,232,255,${alpha})`
      : s.kind === 'heavy' ? `rgba(255,120,40,${alpha})`
      : s.kind === 'special' ? `rgba(255,210,63,${alpha})`
      : `rgba(255,224,102,${alpha})`;
    ctx.fillRect(s.x - s.size / 2, y - s.size / 2, s.size, s.size);
  }
}

function drawHealthBar(ctx, x, y, w, fighter, flip) {
  ctx.fillStyle = COLORS.healthBack;
  roundRect(ctx, x, y, w, 22, 5);
  ctx.fill();
  const frac = Math.max(0, fighter.health / 100);
  const barW = (w - 6) * frac;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, frac > 0.3 ? COLORS.health : COLORS.healthLow);
  grad.addColorStop(1, frac > 0.3 ? '#a8e063' : '#ff8a7a');
  ctx.fillStyle = grad;
  if (flip) {
    roundRect(ctx, x + 3 + (w - 6 - barW), y + 3, barW, 16, 4);
  } else {
    roundRect(ctx, x + 3, y + 3, barW, 16, 4);
  }
  ctx.fill();
  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < fighter.roundsWon ? COLORS.meter : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(flip ? x + w - 14 - i * 20 : x + 14 + i * 20, y + 34, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Meter bar.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, x, y + 44, w, 8, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.meter;
  roundRect(ctx, x + 2, y + 46, (w - 4) * (fighter.meter / 100), 4, 2);
  ctx.fill();
}

function drawHud(ctx, match) {
  const a = match.a;
  const b = match.b;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(a.def.name, 40, 34);
  ctx.textAlign = 'right';
  ctx.fillText(b.def.name, VIEW.width - 40, 34);
  drawHealthBar(ctx, 40, 42, 360, a, false);
  drawHealthBar(ctx, VIEW.width - 400, 42, 360, b, true);
  // Timer.
  ctx.fillStyle = '#1a1a22';
  ctx.beginPath();
  ctx.arc(VIEW.width / 2, 56, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.meter;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(match.timer))), VIEW.width / 2, 65);
  // Meter labels.
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.meter;
  ctx.fillText(a.meter >= 100 ? 'SPECIAL READY — T' : 'METER', 40, 106);
  ctx.textAlign = 'right';
  ctx.fillText(b.meter >= 100 ? "SPECIAL READY — '" : 'METER', VIEW.width - 40, 106);
}

function drawBanner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,10,18,0.55)';
  ctx.fillRect(0, 170, VIEW.width, 150);
  ctx.fillStyle = color || '#ffd23f';
  ctx.font = 'bold 72px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(text, VIEW.width / 2, 250);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(sub, VIEW.width / 2, 292);
  }
  ctx.restore();
}

function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(10,10,18,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('CINDER & GALE', VIEW.width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('A two-player duel on the cliffside — first to two rounds', VIEW.width / 2, 190);
  const pulse = 0.6 + Math.sin(time * 3) * 0.4;
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Press ENTER or click to choose fighters', VIEW.width / 2, 300);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '18px sans-serif';
  ctx.fillText('Player 1: A/D move · W jump · S block · F jab · G heavy · H sweep · T special', VIEW.width / 2, 380);
  ctx.fillText("Player 2: ←/→ move · ↑ jump · ↓ block · , jab · . heavy · / sweep · ' special", VIEW.width / 2, 408);
  ctx.fillText('M toggles music · Esc pauses · D runs a demo match', VIEW.width / 2, 436);
}

function drawSelect(ctx, picks) {
  ctx.fillStyle = 'rgba(10,10,18,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('CHOOSE YOUR FIGHTER', VIEW.width / 2, 80);
  for (let i = 0; i < ROSTER.length; i += 1) {
    const def = ROSTER[i];
    const cx = 280 + i * 400;
    const pickedBy = [];
    if (picks.a === def.id) pickedBy.push('P1');
    if (picks.b === def.id) pickedBy.push('P2');
    ctx.fillStyle = pickedBy.length ? def.colors.main : 'rgba(255,255,255,0.08)';
    roundRect(ctx, cx - 150, 120, 300, 300, 14);
    ctx.fill();
    ctx.strokeStyle = pickedBy.length ? '#ffd23f' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = pickedBy.length ? 5 : 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(def.name, cx, 180);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(def.title, cx, 212);
    // A portrait bust drawn the same way the fight draws the fighter, on a dark disc
    // so it reads against the card's own colour.
    ctx.save();
    ctx.translate(cx, 330);
    ctx.scale(1.5, 1.5);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(0, -22, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.colors.main;
    roundRect(ctx, -34, -18, 68, 46, 12);
    ctx.fill();
    ctx.fillStyle = def.colors.dark;
    ctx.fillRect(-34, -18, 68, 6);
    ctx.fillStyle = def.colors.skin;
    ctx.beginPath();
    ctx.arc(0, -40, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.colors.main;
    if (def.build === 'bulky') {
      ctx.beginPath();
      ctx.moveTo(-14, -54);
      ctx.lineTo(-28, -74);
      ctx.lineTo(-6, -56);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(14, -56);
      ctx.lineTo(28, -74);
      ctx.lineTo(18, -52);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-16, -54);
      ctx.quadraticCurveTo(0, -82, 22, -58);
      ctx.lineTo(14, -48);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(10, -44, 5, 4);
    ctx.restore();
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '15px sans-serif';
    const words = def.blurb.split(' ');
    let line = '';
    let ly = 372;
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 34) {
        ctx.fillText(line.trim(), cx, ly);
        line = w;
        ly += 20;
      } else line += ' ' + w;
    }
    ctx.fillText(line.trim(), cx, ly);
    if (pickedBy.length) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(pickedBy.join(' + ') + ' READY', cx, 150);
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px sans-serif';
  ctx.fillText('P1: A/D to pick, F to lock in · P2: ←/→ to pick, , to lock in · Enter starts the fight', VIEW.width / 2, 470);
}

function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function draw(state) {
    const { match, screen, picks, time, paused } = state;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawStage(ctx, time);
    if (match) {
      for (const p of match.projectiles) drawProjectile(ctx, p);
      // The fighter further back draws first so the nearer one overlaps.
      const order = match.a.y > match.b.y ? [match.b, match.a] : [match.a, match.b];
      for (const f of order) drawFighter(ctx, f, time);
      drawSparks(ctx, match.sparks);
      drawHud(ctx, match);
      const label = phaseLabel(match);
      if (match.phase === PHASE.INTRO) drawBanner(ctx, label, match.phaseTime < 0.8 ? `${match.a.def.name}  vs  ${match.b.def.name}` : '', '#ffffff');
      else if (match.phase === PHASE.ROUND_END) drawBanner(ctx, label, match.winner === 'draw' ? 'No one takes the round' : `${match.winner.def.name} takes round ${match.round}`, '#ff5a3c');
      else if (match.phase === PHASE.MATCH_END) {
        drawBanner(ctx, `${match.matchWinner.def.name} WINS!`, 'Press Enter for a rematch', '#ffd23f');
      }
    }
    if (screen === SCREEN.TITLE) drawTitle(ctx, time);
    else if (screen === SCREEN.SELECT) drawSelect(ctx, picks);
    else if (screen === SCREEN.PAUSED) {
      ctx.fillStyle = 'rgba(10,10,18,0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawBanner(ctx, 'PAUSED', 'Esc to resume · Enter to quit to title', '#ffffff');
    }
    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  return { draw };
}
