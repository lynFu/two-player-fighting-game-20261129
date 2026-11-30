// The screenshot scenes behind ?shot=select|fight|special|ko.
// Each one builds a genuine match state with the game's own constructors and lets the
// real renderer paint it, so the frame is what a real game looks like at that moment.
// Nothing here edits pixels after the fact.





/** Place a burst of hit sparks at the contact point between the two fighters. */
function stageSparks(match, x, y, kind) {
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 + 0.3;
    const speed = 160 + (i % 4) * 70;
    match.sparks.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
      life: 0.3, maxLife: 0.4, kind, size: 3 + (i % 3) * 2,
    });
  }
  match.sparks.push({ x, y, vx: 0, vy: 0, life: 0.12, maxLife: 0.12, kind: 'flash', size: 14 });
}

/** A mid-fight frame: Cinder's heavy punch is landing on Gale, sparks flying. */
function stageFight(random) {
  const match = createMatch(FIGHTERS.cinder, FIGHTERS.gale, random);
  match.phase = PHASE.FIGHT;
  match.phaseTime = 0;
  match.timer = 47;
  match.a.x = 400;
  match.b.x = 525;
  match.a.health = 82;
  match.b.health = 71;
  match.a.meter = 64;
  match.b.meter = 38;
  match.a.roundsWon = 1;
  match.b.roundsWon = 0;
  match.round = 2;
  match.a.state = STATE.ATTACK;
  match.a.move = 'heavy';
  match.a.moveTime = 0.21; // just inside the active window: the fist is out
  match.a.stateTime = 0.21;
  match.b.state = STATE.HIT;
  match.b.stateTime = 0.05;
  match.b.flash = 0; // a still frame reads better without the full-body hit flash
  stageSparks(match, 478, -92, 'heavy');
  return match;
}

/** A special-move frame: Gale's storm bolt is crossing the arena at a blocking Cinder. */
function stageSpecial(random) {
  const match = createMatch(FIGHTERS.gale, FIGHTERS.cinder, random);
  match.phase = PHASE.FIGHT;
  match.phaseTime = 0;
  match.timer = 33;
  match.a.x = 300;
  match.b.x = 660;
  match.a.health = 58;
  match.b.health = 64;
  match.a.meter = 0;
  match.b.meter = 82;
  match.a.roundsWon = 0;
  match.b.roundsWon = 1;
  match.round = 2;
  match.a.state = STATE.ATTACK;
  match.a.move = 'special';
  match.a.moveTime = 0.3;
  match.a.stateTime = 0.3;
  match.b.state = STATE.BLOCK;
  match.b.blocking = true;
  match.projectiles.push({ x: 470, y: -80, vx: 520, owner: match.a, life: 1.2, radius: 16 });
  return match;
}

/** The K.O. frame: Cinder wins the round, Gale down on the floor. */
function stageKo(random) {
  const match = createMatch(FIGHTERS.cinder, FIGHTERS.gale, random);
  match.phase = PHASE.ROUND_END;
  match.phaseTime = 0.4;
  match.timer = 21;
  match.a.x = 420;
  match.b.x = 540;
  match.a.health = 46;
  match.b.health = 0;
  match.a.meter = 30;
  match.b.meter = 55;
  match.a.roundsWon = 1;
  match.b.roundsWon = 0;
  match.round = 2;
  match.winner = match.a;
  match.a.state = STATE.WIN;
  match.a.stateTime = 0.4;
  match.b.state = STATE.KO;
  match.b.stateTime = 0.4;
  return match;
}

/**
 * Set up the named scene and return what the renderer needs: the screen, the match
 * (null on the select screen) and the two picks the select screen shows.
 */
function stageShot(name, random) {
  if (name === 'select') {
    return { screen: SCREEN.SELECT, match: null, picks: { a: 'cinder', b: 'gale' } };
  }
  if (name === 'special') {
    return { screen: SCREEN.FIGHT, match: stageSpecial(random), picks: { a: 'gale', b: 'cinder' } };
  }
  if (name === 'ko') {
    return { screen: SCREEN.FIGHT, match: stageKo(random), picks: { a: 'cinder', b: 'gale' } };
  }
  return { screen: SCREEN.FIGHT, match: stageFight(random), picks: { a: 'cinder', b: 'gale' } };
}
