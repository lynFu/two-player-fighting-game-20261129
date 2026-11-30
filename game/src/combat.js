// The fight itself: two fighters, their states, hit resolution, rounds and the timer.
// No drawing here — render.js paints whatever this module's state says.




const PHASE = {
  INTRO: 'intro',
  FIGHT: 'fight',
  ROUND_END: 'roundEnd',
  MATCH_END: 'matchEnd',
};

const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  ATTACK: 'attack',
  HIT: 'hit',
  BLOCKSTUN: 'blockstun',
  DOWN: 'down',
  KO: 'ko',
  WIN: 'win',
};

/** A fresh fighter standing on the floor, facing `facing` (1 = right, -1 = left). */
function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: 0, // height above the floor
    vx: 0,
    vy: 0,
    facing,
    health: FIGHTER.maxHealth,
    meter: 0,
    roundsWon: 0,
    state: STATE.IDLE,
    stateTime: 0,
    move: null, // the MOVES key of the attack in progress
    moveTime: 0,
    hasHit: false,
    blocking: false,
    crouching: false,
    airborne: false,
    onGround: true,
    walkPhase: 0,
    flash: 0, // white flash timer after taking a hit
  };
}

function createMatch(defA, defB, random) {
  return {
    random,
    phase: PHASE.INTRO,
    phaseTime: 0,
    round: 1,
    timer: ROUND_TIME,
    timerAcc: 0,
    a: createFighter(defA, 300, 1),
    b: createFighter(defB, 660, -1),
    projectiles: [],
    sparks: [],
    hitstop: 0,
    winner: null, // the fighter who won the round, or 'draw'
    matchWinner: null,
    events: [], // one-frame event tags the loop reads: 'hit', 'block', 'ko', 'round', 'bell'
  };
}

function moveStats(fighter, key) {
  const base = MOVES[key];
  return {
    ...base,
    damage: Math.round(base.damage * fighter.def.damageMul),
    recovery: base.recovery * fighter.def.recoveryMul,
    startup: key === 'jab' || key === 'airjab' ? base.startup : base.startup / fighter.def.speedMul,
  };
}

function startAttack(fighter, key) {
  const stats = moveStats(fighter, key);
  fighter.state = STATE.ATTACK;
  fighter.stateTime = 0;
  fighter.move = key;
  fighter.moveTime = 0;
  fighter.hasHit = false;
  fighter.vx = 0;
  if (key === 'special') fighter.meter = 0;
  return stats;
}

function attackActive(fighter, stats) {
  return fighter.moveTime >= stats.startup && fighter.moveTime < stats.startup + stats.active;
}

function attackDone(fighter, stats) {
  return fighter.moveTime >= stats.startup + stats.active + stats.recovery;
}

/** The hurtbox: where this fighter can be hit, in world coordinates. */
function hurtbox(f) {
  const half = FIGHTER.width / 2;
  const top = f.state === STATE.DOWN ? 46 : f.crouching || f.state === STATE.CROUCH ? 78 : FIGHTER.height;
  return { x: f.x - half, y: -top, w: FIGHTER.width, h: top };
}

/** The hitbox of an attack in progress, or null when the attack cannot hit now. */
function hitbox(f) {
  if (f.state !== STATE.ATTACK || !f.move) return null;
  const stats = moveStats(f, f.move);
  if (!attackActive(f, stats)) return null;
  const origin = f.x + (f.facing * FIGHTER.width) / 2;
  return {
    x: f.facing > 0 ? origin : origin - stats.reach,
    y: stats.y,
    w: stats.reach,
    h: stats.height,
  };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function addSpark(match, x, y, kind) {
  for (let i = 0; i < 10; i += 1) {
    const angle = match.random.next() * Math.PI * 2;
    const speed = 120 + match.random.next() * 320;
    match.sparks.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
      life: 0.22 + match.random.next() * 0.18, maxLife: 0.4, kind,
      size: 2 + match.random.next() * 4,
    });
  }
  match.sparks.push({ x, y, vx: 0, vy: 0, life: 0.12, maxLife: 0.12, kind: 'flash', size: 14 });
}

function applyHit(match, attacker, defender, stats, isProjectile) {
  const blocked = defender.blocking && defender.onGround && defender.facing === -attacker.facing
    && defender.state !== STATE.HIT && defender.state !== STATE.DOWN && defender.state !== STATE.KO;
  const hitX = defender.x - defender.facing * 20;
  const hitY = -88;
  if (blocked) {
    defender.health = Math.max(0, defender.health - 1);
    defender.state = STATE.BLOCKSTUN;
    defender.stateTime = 0;
    defender.stunTime = stats.blockstun;
    defender.vx = attacker.facing * 120;
    addSpark(match, hitX, hitY, 'block');
    match.events.push('block');
    match.hitstop = Math.max(match.hitstop, 0.03);
    return;
  }
  defender.health = Math.max(0, defender.health - stats.damage);
  defender.flash = 0.12;
  defender.vx = attacker.facing * stats.knockback;
  if (stats.low || stats.damage >= 12) {
    defender.state = STATE.DOWN;
    defender.stateTime = 0;
    defender.vy = 240;
    defender.airborne = true;
    defender.onGround = false;
  } else {
    defender.state = STATE.HIT;
    defender.stateTime = 0;
    defender.stunTime = stats.hitstun;
  }
  defender.move = null;
  attacker.meter = Math.min(100, attacker.meter + stats.meter);
  defender.meter = Math.min(100, defender.meter + stats.meter * 0.5);
  addSpark(match, hitX, hitY, isProjectile ? 'special' : stats.damage >= 12 ? 'heavy' : 'light');
  match.events.push('hit');
  match.hitstop = Math.max(match.hitstop, stats.damage >= 12 ? HITSTOP.heavy : HITSTOP.light);
  if (defender.health <= 0) endRound(match, attacker);
}

function endRound(match, winner) {
  if (match.phase !== PHASE.FIGHT) return;
  match.phase = PHASE.ROUND_END;
  match.phaseTime = 0;
  match.winner = winner;
  winner.roundsWon += 1;
  winner.state = STATE.WIN;
  winner.stateTime = 0;
  const loser = winner === match.a ? match.b : match.a;
  if (loser.health <= 0) {
    loser.state = STATE.KO;
    loser.stateTime = 0;
    match.events.push('ko');
  }
  if (winner.roundsWon >= ROUNDS_TO_WIN) {
    match.matchWinner = winner;
  }
}

function endRoundByTimer(match) {
  const a = match.a;
  const b = match.b;
  if (a.health === b.health) {
    match.phase = PHASE.ROUND_END;
    match.phaseTime = 0;
    match.winner = 'draw';
    match.events.push('timeout');
    return;
  }
  endRound(match, a.health > b.health ? a : b);
  match.events.push('timeout');
}

function nextRound(match) {
  match.round += 1;
  match.timer = ROUND_TIME;
  match.timerAcc = 0;
  match.projectiles = [];
  match.sparks = [];
  const a = match.a;
  const b = match.b;
  const defA = a.def;
  const defB = b.def;
  const winsA = a.roundsWon;
  const winsB = b.roundsWon;
  match.a = createFighter(defA, 300, 1);
  match.b = createFighter(defB, 660, -1);
  match.a.roundsWon = winsA;
  match.b.roundsWon = winsB;
  match.winner = null;
  match.phase = PHASE.INTRO;
  match.phaseTime = 0;
  match.events.push('round');
}

/** One fighter's input for this step. All fields optional; missing means "do nothing". */
function stepFighter(match, f, other, input) {
  f.stateTime += STEP;
  f.moveTime += STEP;
  if (f.flash > 0) f.flash -= STEP;

  // Facing always tracks the opponent while standing on the ground.
  if (f.onGround && f.state !== STATE.HIT && f.state !== STATE.DOWN && f.state !== STATE.KO) {
    f.facing = other.x >= f.x ? 1 : -1;
  }

  switch (f.state) {
    case STATE.KO:
    case STATE.WIN:
      f.vx = 0;
      break;
    case STATE.HIT:
    case STATE.BLOCKSTUN: {
      const stun = f.stunTime || 0.25;
      f.x += f.vx * STEP;
      f.vx *= 0.86;
      if (f.stateTime >= stun) {
        f.state = STATE.IDLE;
        f.stateTime = 0;
        f.vx = 0;
      }
      break;
    }
    case STATE.DOWN: {
      if (f.airborne) {
        f.vy -= 1500 * STEP;
        f.y += f.vy * STEP;
        if (f.y <= 0) {
          f.y = 0;
          f.vy = 0;
          f.airborne = false;
          f.onGround = true;
        }
      }
      f.x += f.vx * STEP;
      f.vx *= 0.9;
      if (f.onGround && f.stateTime >= 0.55) {
        f.state = STATE.IDLE;
        f.stateTime = 0;
        f.vx = 0;
      }
      break;
    }
    case STATE.ATTACK: {
      const stats = moveStats(f, f.move);
      if (f.move === 'special' && f.moveTime >= stats.startup && !f.hasHit) {
        f.hasHit = true;
        match.projectiles.push({
          x: f.x + f.facing * 50, y: -80, vx: f.facing * PROJECTILE.speed,
          owner: f, life: PROJECTILE.life, radius: PROJECTILE.radius,
        });
        match.events.push('special');
      }
      if (attackDone(f, stats)) {
        f.state = STATE.IDLE;
        f.stateTime = 0;
        f.move = null;
      }
      break;
    }
    default: {
      // Idle, walk, jump, crouch, block: free to act.
      f.blocking = false;
      f.crouching = false;
      if (input.block && f.onGround) {
        f.state = STATE.BLOCK;
        f.blocking = true;
        f.vx = 0;
      } else if (input.down && f.onGround) {
        f.state = STATE.CROUCH;
        f.crouching = true;
        f.vx = 0;
      } else if (input.jump && f.onGround) {
        f.vy = 560;
        f.airborne = true;
        f.onGround = false;
        f.state = STATE.JUMP;
        f.stateTime = 0;
        match.events.push('jump');
      } else if (input.move !== 0 && f.onGround) {
        f.state = STATE.WALK;
        f.walkPhase += STEP * 10;
        f.vx = input.move * f.def.walkSpeed;
        f.x += f.vx * STEP;
      } else if (f.onGround) {
        f.state = STATE.IDLE;
        f.vx = 0;
      }
      if (input.jab) {
        startAttack(f, f.airborne ? 'airjab' : 'jab');
        match.events.push(input.jab === 'jab' ? 'jab' : 'airjab');
      } else if (input.heavy && f.onGround) {
        startAttack(f, 'heavy');
        match.events.push('heavy');
      } else if (input.sweep && f.onGround) {
        startAttack(f, 'sweep');
        match.events.push('sweep');
      } else if (input.special && f.onGround && f.meter >= 100) {
        startAttack(f, 'special');
      }
      break;
    }
  }

  // Air physics for a jumping fighter.
  if (f.airborne && f.state !== STATE.DOWN) {
    f.vy -= 1500 * STEP;
    f.y += f.vy * STEP;
    if (input.move !== 0) f.x += input.move * f.def.walkSpeed * 0.7 * STEP;
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      f.airborne = false;
      f.onGround = true;
      if (f.state === STATE.JUMP || f.state === STATE.ATTACK) {
        f.state = STATE.IDLE;
        f.stateTime = 0;
        f.move = null;
      }
    }
  }

  // Keep both fighters inside the arena and apart.
  f.x = Math.max(ARENA.left + 34, Math.min(ARENA.right - 34, f.x));
}

function resolveHits(match) {
  const pairs = [[match.a, match.b], [match.b, match.a]];
  for (const [attacker, defender] of pairs) {
    if (attacker.state !== STATE.ATTACK || attacker.hasHit || attacker.move === 'special') continue;
    const box = hitbox(attacker);
    if (!box) continue;
    if (boxesOverlap(box, hurtbox(defender))) {
      attacker.hasHit = true;
      applyHit(match, attacker, defender, moveStats(attacker, attacker.move), false);
    }
  }
  // Projectiles travel and hit the fighter who did not throw them.
  for (const p of match.projectiles) {
    p.x += p.vx * STEP;
    p.life -= STEP;
    const target = p.owner === match.a ? match.b : match.a;
    const hb = hurtbox(target);
    if (p.life > 0 && target.state !== STATE.KO
      && p.x > hb.x - p.radius && p.x < hb.x + hb.w + p.radius
      && p.y > hb.y - p.radius && p.y < hb.y + hb.h + p.radius) {
      p.life = 0;
      applyHit(match, p.owner, target, { ...MOVES.special, damage: Math.round(MOVES.special.damage * p.owner.def.damageMul) }, true);
    }
  }
  match.projectiles = match.projectiles.filter((p) => p.life > 0 && p.x > ARENA.left - 80 && p.x < ARENA.right + 80);
}

function stepSparks(match) {
  for (const s of match.sparks) {
    s.life -= STEP;
    s.x += s.vx * STEP;
    s.y += s.vy * STEP;
    s.vy -= 300 * STEP;
  }
  match.sparks = match.sparks.filter((s) => s.life > 0);
}

/** Advance the match one fixed step. `inputs` is { a: {...}, b: {...} }. */
function stepMatch(match, inputs) {
  match.events = [];
  if (match.hitstop > 0) {
    match.hitstop -= STEP;
    return match.events;
  }
  stepSparks(match);

  if (match.phase === PHASE.INTRO) {
    match.phaseTime += STEP;
    if (match.phaseTime >= 1.6) {
      match.phase = PHASE.FIGHT;
      match.phaseTime = 0;
      match.events.push('bell');
    }
    return match.events;
  }
  if (match.phase === PHASE.ROUND_END) {
    match.phaseTime += STEP;
    if (match.phaseTime >= 2.4) {
      if (match.matchWinner) {
        match.phase = PHASE.MATCH_END;
        match.phaseTime = 0;
        match.events.push('matchEnd');
      } else {
        nextRound(match);
      }
    }
    return match.events;
  }
  if (match.phase === PHASE.MATCH_END) {
    match.phaseTime += STEP;
    return match.events;
  }

  // FIGHT phase.
  match.timerAcc += STEP;
  if (match.timerAcc >= 1) {
    match.timerAcc -= 1;
    match.timer -= 1;
    if (match.timer <= 0) {
      endRoundByTimer(match);
      return match.events;
    }
  }
  stepFighter(match, match.a, match.b, inputs.a || {});
  stepFighter(match, match.b, match.a, inputs.b || {});
  // Push the fighters apart when their bodies overlap.
  const gap = 56;
  if (Math.abs(match.a.x - match.b.x) < gap) {
    const mid = (match.a.x + match.b.x) / 2;
    const dir = match.a.x < match.b.x ? -1 : 1;
    match.a.x = Math.max(ARENA.left + 34, mid + dir * gap / 2);
    match.b.x = Math.min(ARENA.right - 34, mid - dir * gap / 2);
  }
  resolveHits(match);
  return match.events;
}

/** A short label for the current phase, for the HUD and the screens. */
function phaseLabel(match) {
  if (match.phase === PHASE.INTRO) return match.phaseTime < 0.8 ? `ROUND ${match.round}` : 'FIGHT!';
  if (match.phase === PHASE.ROUND_END) {
    if (match.winner === 'draw') return 'DRAW';
    const ko = match.a.health <= 0 || match.b.health <= 0;
    return ko ? 'K.O.!' : 'TIME UP';
  }
  if (match.phase === PHASE.MATCH_END) return `${match.matchWinner.def.name} WINS!`;
  return '';
}
