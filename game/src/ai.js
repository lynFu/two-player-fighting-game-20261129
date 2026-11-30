// The autopilot: plays a fighter on its own. It drives demo mode, the attract screen
// and the deterministic screenshot scenes. It reads the match, never the renderer.




function createAi(random, skill) {
  let cooldown = 0;
  let plan = null; // { kind: 'approach' | 'retreat' | 'attack' | 'block' | 'jump', until: seconds }
  let clock = 0;
  return {
    decide(match, me, foe) {
      clock += 1 / 60;
      cooldown -= 1 / 60;
      const distance = Math.abs(me.x - foe.x);
      const toward = foe.x > me.x ? 1 : -1;
      const input = { move: 0, jump: false, down: false, block: false, jab: false, heavy: false, sweep: false, special: false };

      if (me.state === STATE.HIT || me.state === STATE.DOWN || me.state === STATE.KO || me.state === STATE.BLOCKSTUN) return input;
      if (me.state === STATE.ATTACK) return input;

      // A plan, once chosen, runs for a short while so the pilot commits instead of twitching.
      if (plan && clock < plan.until) {
        if (plan.kind === 'approach') input.move = toward;
        if (plan.kind === 'retreat') input.move = -toward;
        if (plan.kind === 'block') input.block = true;
        if (plan.kind === 'jump') { input.jump = true; input.move = toward; }
        if (plan.kind === 'attack') {
          if (distance < 90) input[plan.move] = true;
          else input.move = toward;
        }
        return input;
      }
      plan = null;
      if (cooldown > 0) {
        if (distance > 110) input.move = toward;
        return input;
      }

      const roll = random.next();
      const desperate = me.health < 30;
      const foeAttacking = foe.state === STATE.ATTACK;

      if (foeAttacking && distance < 130 && roll < 0.45 * skill) {
        plan = { kind: 'block', until: clock + 0.35 };
        input.block = true;
      } else if (me.meter >= 100 && distance > 200 && roll < 0.5) {
        plan = { kind: 'attack', move: 'special', until: clock + 0.2 };
        input.special = true;
      } else if (distance > 110) {
        if (roll < 0.08) {
          plan = { kind: 'jump', until: clock + 0.4 };
          input.jump = true;
          input.move = toward;
        } else {
          plan = { kind: 'approach', until: clock + 0.3 };
          input.move = toward;
        }
      } else if (desperate && roll < 0.25) {
        plan = { kind: 'retreat', until: clock + 0.4 };
        input.move = -toward;
      } else {
        const pick = random.next();
        const move = pick < 0.45 ? 'jab' : pick < 0.7 ? 'heavy' : pick < 0.9 ? 'sweep' : 'jab';
        plan = { kind: 'attack', move, until: clock + 0.25 };
        input[move] = true;
      }
      cooldown = 0.25 + random.next() * 0.35;
      return input;
    },
  };
}
