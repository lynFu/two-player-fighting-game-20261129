// Keyboard and mouse input. Player 1 uses A/D/W/S + F/G/H/T, Player 2 the arrow keys
// plus comma/period/slash/apostrophe. Mouse clicks are reported as button presses so the
// menus work with a pointer too. Edge-triggered actions (attacks, jump) fire once per press.

const ACTION = {
  CONFIRM: 'confirm',
  BACK: 'back',
  PAUSE: 'pause',
  MUTE: 'mute',
};

const P1_KEYS = {
  KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: 'block',
  KeyF: 'jab', KeyG: 'heavy', KeyH: 'sweep', KeyT: 'special',
};
const P2_KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'block',
  Comma: 'jab', Period: 'heavy', Slash: 'sweep', Quote: 'special',
};

function createInput() {
  const held = { p1: new Set(), p2: new Set() };
  const pressed = { p1: new Set(), p2: new Set() };
  const actions = new Set();
  let click = null;

  function keyDown(e) {
    if (e.repeat) return;
    const p1 = P1_KEYS[e.code];
    const p2 = P2_KEYS[e.code];
    if (p1) {
      held.p1.add(p1);
      pressed.p1.add(p1);
      if (p1 === 'block') held.p1.add('down');
    }
    if (p2) {
      held.p2.add(p2);
      pressed.p2.add(p2);
      if (p2 === 'block') held.p2.add('down');
    }
    if (e.code === 'Enter' || e.code === 'Space') actions.add(ACTION.CONFIRM);
    if (e.code === 'Escape') actions.add(ACTION.PAUSE);
    if (e.code === 'KeyM') actions.add(ACTION.MUTE);
    if (e.code === 'Backspace') actions.add(ACTION.BACK);
    // S / ArrowDown double as crouch: holding block already covers the low guard.
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  }

  function keyUp(e) {
    const p1 = P1_KEYS[e.code];
    const p2 = P2_KEYS[e.code];
    if (p1) {
      held.p1.delete(p1);
      if (p1 === 'block') held.p1.delete('down');
    }
    if (p2) {
      held.p2.delete(p2);
      if (p2 === 'block') held.p2.delete('down');
    }
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('mousedown', (e) => { click = { x: e.clientX, y: e.clientY }; });

  function heldInput(set) {
    const move = (set.has('right') ? 1 : 0) - (set.has('left') ? 1 : 0);
    return {
      move,
      jump: set.has('jump'),
      down: set.has('down'),
      block: set.has('block'),
    };
  }

  function pressedInput(set) {
    return {
      jab: set.has('jab'),
      heavy: set.has('heavy'),
      sweep: set.has('sweep'),
      special: set.has('special'),
    };
  }

  return {
    /** The per-step input for both fighters: held movement plus this step's fresh presses. */
    read() {
      const out = {
        a: { ...heldInput(held.p1), ...pressedInput(pressed.p1) },
        b: { ...heldInput(held.p2), ...pressedInput(pressed.p2) },
      };
      pressed.p1.clear();
      pressed.p2.clear();
      return out;
    },
    takeActions() {
      const out = new Set(actions);
      actions.clear();
      return out;
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    /** Test hook: pretend a key was pressed, through the same handlers the browser uses. */
    pressKey(code) {
      keyDown({ code, repeat: false, preventDefault() {} });
      keyUp({ code, preventDefault() {} });
    },
    destroy() {
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
    },
  };
}
