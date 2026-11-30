// The two fighters: original characters, their look, their reach and their flavour.
// Cinder is the heavy brawler (slower, harder hits, longer heavy reach); Gale is the
// quick striker (faster walk, longer jab, quicker recovery). The numbers live in config.js;
// this file only says who they are and how they differ.



const FIGHTERS = {
  cinder: {
    id: 'cinder',
    name: 'CINDER',
    title: 'The Ember Brawler',
    colors: COLORS.cinder,
    walkSpeed: 210,
    // Multipliers on the shared move table: Cinder hits harder, recovers slower.
    damageMul: 1.15,
    recoveryMul: 1.12,
    speedMul: 0.92,
    // Silhouette: broad shoulders, horned helm, heavy gauntlets.
    build: 'bulky',
    blurb: 'A retired forge-keeper who fights like a furnace door: slow to open, impossible to stop.',
  },
  gale: {
    id: 'gale',
    name: 'GALE',
    title: 'The Storm Dancer',
    colors: COLORS.gale,
    walkSpeed: 255,
    damageMul: 0.92,
    recoveryMul: 0.88,
    speedMul: 1.1,
    // Silhouette: slim, long scarf, tall crest.
    build: 'slim',
    blurb: 'A cliff-top messenger who learned to fight from the wind: never where the punch lands.',
  },
};

function fighterById(id) {
  return FIGHTERS[id] || FIGHTERS.cinder;
}

/** The two default combatants, in the order the select screen shows them. */
const ROSTER = [FIGHTERS.cinder, FIGHTERS.gale];
