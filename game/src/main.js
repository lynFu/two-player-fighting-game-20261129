// Boot and the one loop: input is read every frame, the match advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between four screens:
// title, character select, fight and paused.
//
// ?demo=1 starts an autopilot match at once, for the attract mode and for play-testing.
// ?shot=select|fight|special|ko (with &seed=N) stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.
// ?test=1 runs a headless self-test instead: it presses real keys, plays an autopilot
// match to its end and writes the result into the page for the test runner to read.











const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const demo = params.get('demo') === '1';
const testMode = params.get('test') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const audio = createAudio();
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

/** The shared per-frame view the renderer paints. */
const view = {
  match: null,
  screen: SCREEN.TITLE,
  picks: { a: 'cinder', b: 'gale' },
  time: 0,
  paused: false,
};

function runShot(name) {
  const scene = stageShot(name, random);
  view.screen = scene.screen;
  view.match = scene.match;
  view.picks = scene.picks;
  let painted = 0;
  function paint() {
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Headless self-test: real key presses, then an autopilot match played to its end. */
function runTest() {
  const results = [];
  const input = createInput();
  const aiA = createAi(createRandom(12345), 1);
  const aiB = createAi(createRandom(67890), 1);
  const match = createMatch(fighterById('cinder'), fighterById('gale'), createRandom(999));

  // 1. A real key press reaches the fighter: F is Player 1's jab.
  match.phase = PHASE.FIGHT;
  input.pressKey('KeyF');
  const keys = input.read();
  stepMatch(match, keys);
  results.push(`key-jab:${match.a.state === 'attack' && match.a.move === 'jab' ? 'pass' : 'FAIL state=' + match.a.state}`);

  // 2. An autopilot match plays to its end: rounds end with a winner.
  let roundsWithWinner = 0;
  let steps = 0;
  const maxSteps = 60 * 400;
  while (match.phase !== PHASE.MATCH_END && steps < maxSteps) {
    const before = match.phase;
    const events = stepMatch(match, {
      a: aiA.decide(match, match.a, match.b),
      b: aiB.decide(match, match.b, match.a),
    });
    if (before === PHASE.FIGHT && match.phase === PHASE.ROUND_END && match.winner && match.winner !== 'draw') {
      roundsWithWinner += 1;
    }
    if (events.includes('hit') && !results.includes('hit-seen:pass')) results.push('hit-seen:pass');
    steps += 1;
    if (steps === 1) results.push(`first-step-phase:${match.phase}`);
  }
  results.push(`rounds-with-winner:${roundsWithWinner}`);
  results.push(`match-ended:${match.phase === PHASE.MATCH_END ? 'pass' : 'FAIL phase=' + match.phase}`);
  results.push(`match-winner:${match.matchWinner ? match.matchWinner.def.name : 'none'}`);
  results.push(`final-health:${match.a.health}/${match.b.health}`);
  results.push(`steps:${steps}`);

  const passed = results.every((r) => !r.includes('FAIL'));
  const text = `TEST ${passed ? 'PASS' : 'FAIL'} | ${results.join(' | ')}`;
  document.title = text;
  const el = document.createElement('div');
  el.id = 'test-result';
  el.textContent = text;
  document.body.appendChild(el);
  window.__testDone = true;
  window.__testResult = { passed, results };
}

function runGame() {
  const input = createInput();
  let screen = SCREEN.TITLE;
  let demoMode = demo;
  let aiA = null;
  let aiB = null;
  let accumulator = 0;
  let last = performance.now();

  function startMatch() {
    view.match = createMatch(fighterById(view.picks.a), fighterById(view.picks.b), createRandom(seed));
    screen = SCREEN.FIGHT;
    view.screen = SCREEN.FIGHT;
    aiA = demoMode ? createAi(createRandom(seed + 1), 0.9) : null;
    aiB = demoMode ? createAi(createRandom(seed + 2), 0.9) : null;
    announce(`Round 1. ${view.match.a.def.name} versus ${view.match.b.def.name}.`);
  }

  function startDemo() {
    demoMode = true;
    view.picks = { a: 'cinder', b: 'gale' };
    startMatch();
    announce('Demo match: the game plays itself. Press Enter to take over.');
  }

  function toTitle() {
    screen = SCREEN.TITLE;
    view.screen = SCREEN.TITLE;
    view.match = null;
    demoMode = false;
    announce('Cinder and Gale. Press Enter or click to choose fighters.');
  }

  function toSelect() {
    screen = SCREEN.SELECT;
    view.screen = SCREEN.SELECT;
    view.picks = { a: 'cinder', b: 'gale' };
    announce('Choose your fighter.');
  }

  function playEvents(events) {
    for (const e of events) {
      if (e === 'jab') audio.jab();
      else if (e === 'heavy') audio.heavy();
      else if (e === 'sweep') audio.sweep();
      else if (e === 'block') audio.block();
      else if (e === 'jump') audio.jump();
      else if (e === 'special') audio.special();
      else if (e === 'ko') audio.ko();
      else if (e === 'bell') audio.bell();
      else if (e === 'round') audio.bell();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions.has(ACTION.MUTE)) {
      const on = audio.toggleMusic();
      announce(on ? 'Music on.' : 'Music off.');
    }
    if (click) {
      audio.unlock();
      if (screen === SCREEN.TITLE) toSelect();
      else if (screen === SCREEN.SELECT) {
        // Clicking a portrait picks that fighter for Player 1 and the other for Player 2.
        const rect = canvas.getBoundingClientRect();
        const cx = (click.x - rect.left) * (canvas.width / rect.width);
        if (cx < 480) { view.picks.a = 'cinder'; view.picks.b = 'gale'; }
        else { view.picks.a = 'gale'; view.picks.b = 'cinder'; }
        audio.select();
      } else if (screen === SCREEN.FIGHT && view.match && view.match.phase === PHASE.MATCH_END) startMatch();
    }
    if (actions.has(ACTION.CONFIRM)) {
      audio.unlock();
      if (screen === SCREEN.TITLE) toSelect();
      else if (screen === SCREEN.SELECT) startMatch();
      else if (screen === SCREEN.PAUSED) {
        screen = SCREEN.FIGHT;
        view.screen = SCREEN.FIGHT;
      } else if (screen === SCREEN.FIGHT && view.match && view.match.phase === PHASE.MATCH_END) startMatch();
      else if (screen === SCREEN.FIGHT && demoMode) {
        demoMode = false;
        aiA = null;
        aiB = null;
        announce('You took over Player 1.');
      }
    }
    if (actions.has(ACTION.PAUSE)) {
      if (screen === SCREEN.FIGHT) {
        screen = SCREEN.PAUSED;
        view.screen = SCREEN.PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN.PAUSED) {
        screen = SCREEN.FIGHT;
        view.screen = SCREEN.FIGHT;
        announce('Playing.');
      }
    }
    if (actions.has(ACTION.BACK) && screen !== SCREEN.TITLE) toTitle();
  }

  // D starts a demo from the title screen; the select screen uses A/D and arrows to pick.
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyD' && screen === SCREEN.TITLE) startDemo();
    if (screen === SCREEN.SELECT) {
      if (e.code === 'KeyA') view.picks.a = 'cinder';
      if (e.code === 'KeyD') view.picks.a = 'gale';
      if (e.code === 'ArrowLeft') view.picks.b = 'cinder';
      if (e.code === 'ArrowRight') view.picks.b = 'gale';
      if (e.code === 'KeyF') audio.select();
      if (e.code === 'Comma') audio.select();
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += dt;
    view.time += dt;
    handleActions();
    view.screen = screen;
    if (screen === SCREEN.FIGHT && view.match) {
      while (accumulator >= STEP) {
        const keys = input.read();
        const events = stepMatch(view.match, {
          a: aiA ? aiA.decide(view.match, view.match.a, view.match.b) : keys.a,
          b: aiB ? aiB.decide(view.match, view.match.b, view.match.a) : keys.b,
        });
        playEvents(events);
        accumulator -= STEP;
        if (view.match.phase === PHASE.MATCH_END && demoMode) {
          // The demo loops: a fresh match once the winner has had a bow.
          if (view.match.phaseTime > 3) startMatch();
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(view);
  }

  // For play-testing from the console: the live match and screen.
  window.__game = {
    get match() { return view.match; },
    get screen() { return screen; },
    get picks() { return view.picks; },
  };

  if (demoMode) startDemo();
  announce('Cinder and Gale. Press Enter or click to choose fighters. D runs a demo match.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else if (testMode) runTest();
else runGame();
