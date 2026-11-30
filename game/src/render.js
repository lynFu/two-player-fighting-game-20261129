// Everything the player sees, painted with PixiJS (vendored under game/vendor/):
// a layered dusk-cliff stage with parallax, two richly drawn fighters, particle
// sparks and dust, a ghosted health HUD, and every screen (title, select, fight,
// round banners, winner, pause). It only reads match state — it never changes it.
// The static stage layers are baked once onto offscreen canvases and uploaded as
// textures, so the per-frame work stays small and the frame is deterministic.

const SCREEN = {
  TITLE: 'title',
  SELECT: 'select',
  FIGHT: 'fight',
  PAUSED: 'paused',
};

const FONT = 'Arial, Helvetica, sans-serif';

function hex(css) {
  return parseInt(css.slice(1), 16);
}

function bakeCanvas(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  return PIXI.Texture.from(c);
}

/**
 * Snap a baked texture's colours (and optionally alpha) to a coarse grid.
 * Smooth gradients become gentle bands, which keeps the screenshot PNGs small
 * enough for the hand-in cap while reading as a deliberate dusk-poster look.
 */
function quantize(x, w, h, step, alphaStep) {
  const img = x.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.round(d[i] / step) * step;
    d[i + 1] = Math.round(d[i + 1] / step) * step;
    d[i + 2] = Math.round(d[i + 2] / step) * step;
    if (alphaStep) d[i + 3] = Math.round(d[i + 3] / alphaStep) * alphaStep;
  }
  x.putImageData(img, 0, 0);
}

/** The soft radial glow used for the sun, lanterns, projectiles and sparks. */
function makeGlowTexture() {
  return bakeCanvas(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    quantize(x, 128, 128, 8, 16);
  });
}

/** Dusk sky: vertical gradient, stars, the low sun and its halo, horizon haze. */
function makeSkyTexture() {
  return bakeCanvas(VIEW.width, VIEW.height, (x, w, h) => {
    const sky = x.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(0.45, COLORS.skyMid);
    sky.addColorStop(0.78, COLORS.skyLow);
    sky.addColorStop(1, '#2a1a20');
    x.fillStyle = sky;
    x.fillRect(0, 0, w, h);
    // Stars, fading out toward the horizon glow.
    const rnd = createRandom(20261129);
    for (let i = 0; i < 110; i += 1) {
      const sx = rnd.next() * w;
      const sy = rnd.next() * 240;
      const a = 0.75 * (1 - sy / 280) * (0.4 + rnd.next() * 0.6);
      if (a <= 0.05) continue;
      x.fillStyle = `rgba(255,244,214,${a.toFixed(3)})`;
      const r = rnd.next() < 0.12 ? 1.8 : 1;
      x.fillRect(sx, sy, r, r);
    }
    // The low sun and its halo.
    const halo = x.createRadialGradient(700, 252, 8, 700, 252, 190);
    halo.addColorStop(0, 'rgba(255,179,71,0.55)');
    halo.addColorStop(0.35, 'rgba(255,140,80,0.22)');
    halo.addColorStop(1, 'rgba(255,120,80,0)');
    x.fillStyle = halo;
    x.fillRect(0, 0, w, h);
    const sun = x.createRadialGradient(688, 240, 4, 700, 252, 52);
    sun.addColorStop(0, '#ffe9b0');
    sun.addColorStop(0.55, COLORS.sun);
    sun.addColorStop(1, '#ff8a4d');
    x.fillStyle = sun;
    x.beginPath();
    x.arc(700, 252, 48, 0, Math.PI * 2);
    x.fill();
    // Haze bands so the ridges sit in atmosphere.
    x.fillStyle = 'rgba(255,150,100,0.07)';
    x.fillRect(0, 300, w, 60);
    x.fillStyle = 'rgba(30,20,50,0.12)';
    x.fillRect(0, 400, w, 60);
    quantize(x, w, h, 8);
  });
}

/** A ridge silhouette texture, wider than the view so it can drift for parallax. */
function makeRidgeTexture(seed, top, bottom, jag, baseY, pagoda) {
  const W = 1120;
  return bakeCanvas(W, VIEW.height, (x, w, h) => {
    const rnd = createRandom(seed);
    const pts = [];
    let y = baseY;
    for (let px = -20; px <= w + 20; px += 40) {
      y += (rnd.next() - 0.5) * jag;
      y = Math.max(baseY - jag * 1.6, Math.min(baseY + jag * 0.7, y));
      pts.push([px, y]);
    }
    const grad = x.createLinearGradient(0, baseY - jag * 2, 0, h);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    x.fillStyle = grad;
    x.beginPath();
    x.moveTo(-20, h);
    for (const [px, py] of pts) x.lineTo(px, py);
    x.lineTo(w + 20, h);
    x.closePath();
    x.fill();
    // Warm rim light along the ridge line, from the setting sun.
    x.strokeStyle = 'rgba(255,160,90,0.28)';
    x.lineWidth = 2;
    x.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? x.moveTo(px, py) : x.lineTo(px, py)));
    x.stroke();
    if (pagoda) {
      // A tiny distant watchtower on the highest reach of the far ridge.
      const tx = 838;
      const ty = baseY - jag * 1.55;
      x.fillStyle = bottom;
      x.fillRect(tx - 3, ty - 34, 6, 34);
      for (let tier = 0; tier < 3; tier += 1) {
        const tw = 34 - tier * 8;
        const tty = ty - 30 + tier * 11;
        x.beginPath();
        x.moveTo(tx - tw / 2 - 4, tty + 5);
        x.lineTo(tx, tty - 4);
        x.lineTo(tx + tw / 2 + 4, tty + 5);
        x.closePath();
        x.fill();
        x.fillRect(tx - tw / 2, tty + 5, tw, 3);
      }
    }
    // Pine silhouettes clinging to the near ridge.
    if (seed === 777) {
      x.fillStyle = bottom;
      for (const [tx, ty, s] of [[150, 386, 1], [330, 402, 0.7], [905, 392, 0.85], [1010, 408, 0.6]]) {
        x.fillRect(tx - 1.5, ty - 14 * s, 3, 14 * s);
        for (let tier = 0; tier < 3; tier += 1) {
          const tw = (30 - tier * 8) * s;
          const tty = ty - 12 * s + tier * 6 * s;
          x.beginPath();
          x.moveTo(tx - tw / 2, tty);
          x.lineTo(tx, tty - 9 * s);
          x.lineTo(tx + tw / 2, tty);
          x.closePath();
          x.fill();
        }
      }
    }
  });
}

/** The stone fighting platform: slabs, seams, cracks and the duelling emblem. */
function makeFloorTexture() {
  return bakeCanvas(VIEW.width, VIEW.height, (x, w, h) => {
    const g = x.createLinearGradient(0, FLOOR_Y, 0, h);
    g.addColorStop(0, '#54382c');
    g.addColorStop(0.25, COLORS.floor);
    g.addColorStop(1, '#1d110c');
    x.fillStyle = g;
    x.fillRect(0, FLOOR_Y, w, h - FLOOR_Y);
    // Sunlit top edge.
    x.fillStyle = '#7a5240';
    x.fillRect(0, FLOOR_Y, w, 3);
    x.fillStyle = 'rgba(255,170,90,0.20)';
    x.fillRect(0, FLOOR_Y + 3, w, 3);
    // Stone slabs: perspective seams running away from the viewer.
    x.strokeStyle = 'rgba(0,0,0,0.35)';
    x.lineWidth = 2;
    for (let i = 0; i <= 10; i += 1) {
      const sx = i * 96;
      x.beginPath();
      x.moveTo(sx, FLOOR_Y + 4);
      x.lineTo(sx - 26 + i * 5, h);
      x.stroke();
    }
    for (const sy of [FLOOR_Y + 26, FLOOR_Y + 52]) {
      x.beginPath();
      x.moveTo(0, sy);
      x.lineTo(w, sy);
      x.stroke();
    }
    x.strokeStyle = 'rgba(255,220,180,0.06)';
    x.lineWidth = 1;
    for (let i = 0; i <= 10; i += 1) {
      x.beginPath();
      x.moveTo(i * 96 + 3, FLOOR_Y + 5);
      x.lineTo(i * 96 - 23 + i * 5, h);
      x.stroke();
    }
    // The duelling emblem: a worn gold ring at the centre of the ground.
    x.strokeStyle = 'rgba(255,210,63,0.4)';
    x.lineWidth = 3;
    x.beginPath();
    x.ellipse(w / 2, FLOOR_Y + 34, 120, 16, 0, 0, Math.PI * 2);
    x.stroke();
    x.strokeStyle = 'rgba(255,210,63,0.22)';
    x.beginPath();
    x.ellipse(w / 2, FLOOR_Y + 34, 84, 10, 0, 0, Math.PI * 2);
    x.stroke();
    // Cracks and scorch marks.
    const rnd = createRandom(4242);
    x.strokeStyle = 'rgba(0,0,0,0.4)';
    x.lineWidth = 1.4;
    for (let i = 0; i < 7; i += 1) {
      let cx = rnd.next() * w;
      let cy = FLOOR_Y + 10 + rnd.next() * 60;
      x.beginPath();
      x.moveTo(cx, cy);
      for (let s = 0; s < 3; s += 1) {
        cx += (rnd.next() - 0.5) * 44;
        cy += rnd.next() * 9;
        x.lineTo(cx, cy);
      }
      x.stroke();
    }
    quantize(x, w, h, 8);
  });
}

/** Stone pillars and hanging paper lanterns framing the fighting ground. */
function makePillarTexture() {
  return bakeCanvas(VIEW.width, VIEW.height, (x) => {
    for (const px of [30, 896]) {
      // Pillar shaft with a stone gradient and carved bands.
      const g = x.createLinearGradient(px, 0, px + 34, 0);
      g.addColorStop(0, '#5d4238');
      g.addColorStop(0.5, COLORS.pillar);
      g.addColorStop(1, '#2e1e1a');
      x.fillStyle = g;
      x.fillRect(px, 176, 34, FLOOR_Y - 176);
      x.fillStyle = 'rgba(0,0,0,0.3)';
      x.fillRect(px, 236, 34, 5);
      x.fillRect(px, 330, 34, 5);
      x.fillStyle = '#6a4a3a';
      x.fillRect(px - 7, 162, 48, 16);
      x.fillRect(px - 7, FLOOR_Y - 10, 48, 12);
      x.fillStyle = 'rgba(255,190,120,0.25)';
      x.fillRect(px - 7, 162, 48, 3);
      // The hanging lantern: chain, cap, glowing paper body, tassel.
      const lx = px + 17;
      x.strokeStyle = 'rgba(20,12,8,0.8)';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(lx, 178);
      x.lineTo(lx, 196);
      x.stroke();
      x.fillStyle = '#3a241a';
      x.fillRect(lx - 9, 196, 18, 5);
      const lg = x.createRadialGradient(lx, 216, 2, lx, 216, 20);
      lg.addColorStop(0, '#ffe9a8');
      lg.addColorStop(0.55, '#ffb35c');
      lg.addColorStop(1, '#e06a2a');
      x.fillStyle = lg;
      x.beginPath();
      x.ellipse(lx, 216, 13, 17, 0, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = 'rgba(120,50,16,0.55)';
      x.lineWidth = 1;
      for (const off of [-8, 0, 8]) {
        x.beginPath();
        x.ellipse(lx, 216, Math.abs(off) + 3, 17, 0, 0, Math.PI * 2);
        x.stroke();
      }
      x.fillStyle = '#3a241a';
      x.fillRect(lx - 9, 231, 18, 4);
      x.strokeStyle = '#c33d1e';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(lx, 235);
      x.lineTo(lx, 246);
      x.stroke();
    }
  });
}

/** A soft cloud blob, tinted and drifted across the dusk sky. */
function makeCloudTexture() {
  return bakeCanvas(320, 130, (x) => {
    for (const [cx, cy, r] of [[90, 80, 42], [150, 66, 56], [220, 78, 44], [120, 88, 40], [190, 90, 38]]) {
      const g = x.createRadialGradient(cx, cy, 2, cx, cy, r);
      g.addColorStop(0, 'rgba(255,255,255,0.5)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 320, 130);
    }
    quantize(x, 320, 130, 8, 16);
  });
}

/** Darkened edges so the fight sits in a pool of dusk light. */
function makeVignetteTexture() {
  return bakeCanvas(VIEW.width, VIEW.height, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.98);
    g.addColorStop(0, 'rgba(8,5,14,0)');
    g.addColorStop(1, 'rgba(8,5,14,0.5)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    const top = x.createLinearGradient(0, 0, 0, 90);
    top.addColorStop(0, 'rgba(8,5,14,0.35)');
    top.addColorStop(1, 'rgba(8,5,14,0)');
    x.fillStyle = top;
    x.fillRect(0, 0, w, 90);
    quantize(x, w, h, 8, 10);
  });
}

/** Horizontal gradient strip used for the health and meter bars. */
function makeBarTexture(stops) {
  return bakeCanvas(256, 24, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    for (const [at, col] of stops) g.addColorStop(at, col);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,0.35)';
    x.fillRect(0, 0, w, 5);
  });
}

/** PixiJS builds a vertical gradient fill from a colour array: the gold text look. */
function goldTextGradient() {
  return ['#fff3b0', '#ffd23f', '#d97e16'];
}

// ---- small shape helpers over PIXI.Graphics (fills only, so no style leaks) ----

function poly(g, pts, fill, alpha) {
  g.beginFill(fill, alpha === undefined ? 1 : alpha);
  g.drawPolygon(pts);
  g.endFill();
}

function circ(g, x, y, r, fill, alpha) {
  g.beginFill(fill, alpha === undefined ? 1 : alpha);
  g.drawCircle(x, y, r);
  g.endFill();
}

function ell(g, x, y, hw, hh, fill, alpha) {
  g.beginFill(fill, alpha === undefined ? 1 : alpha);
  g.drawEllipse(x, y, hw, hh);
  g.endFill();
}

/** A tapered limb segment with round ends, from (x1, y1) to (x2, y2). */
function limb(g, x1, y1, x2, y2, w1, w2, fill, alpha) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * 0.5;
  const ny = (dx / len) * 0.5;
  poly(g, [
    x1 + nx * w1, y1 + ny * w1,
    x2 + nx * w2, y2 + ny * w2,
    x2 - nx * w2, y2 - ny * w2,
    x1 - nx * w1, y1 - ny * w1,
  ], fill, alpha);
  circ(g, x1, y1, w1 / 2, fill, alpha);
  circ(g, x2, y2, w2 / 2, fill, alpha);
}

/** A boot at ankle point (ax, ay), toe pointing +x. */
function boot(g, ax, ay, P) {
  poly(g, [ax - 5, ay - 7, ax + 9, ay - 7, ax + 12, ay, ax - 4, ay], P.boot);
  poly(g, [ax - 5, ay - 7, ax + 9, ay - 7, ax + 9, ay - 4, ax - 5, ay - 4], P.accent, 0.55);
}

/**
 * One fighter, drawn in local space: facing +x, ground at y = 0, up is negative.
 * The renderer flips and scales the container; this only paints the figure.
 */
function drawFigure(g, f, time) {
  const c = f.def.colors;
  const flash = f.flash > 0;
  const P = {
    main: flash ? 0xffffff : hex(c.main),
    dark: flash ? 0xffffff : hex(c.dark),
    light: flash ? 0xffffff : hex(c.light),
    skin: flash ? 0xffffff : hex(c.skin),
    accent: flash ? 0xffffff : hex(c.accent),
    boot: flash ? 0xffffff : 0x2b1d16,
    metal: flash ? 0xffffff : 0x9aa3ad,
    metalDark: flash ? 0xffffff : 0x596069,
    bone: flash ? 0xffffff : 0xe9dcbc,
    cape: flash ? 0xffffff : 0x7a2413,
    flame: flash ? 0xffffff : 0xff7a2a,
    flameCore: flash ? 0xffffff : 0xffd23f,
    ink: flash ? 0xffffff : 0x2a1a12,
  };
  const bulky = f.def.build === 'bulky';
  const down = f.state === STATE.DOWN || f.state === STATE.KO;

  if (down) {
    // Lying flat on the stone, head toward the winner, dust settled around.
    ell(g, 2, -1, 44, 5, 0xcbb59a, 0.10);
    ell(g, 26, -1, 22, 3.5, 0xcbb59a, 0.08);
    limb(g, -2, -8, -30, -6, 10, 8, P.dark);
    poly(g, [-42, -10, -28, -11, -27, -3, -41, -2], P.boot);
    limb(g, 2, -14, -24, -13, 10, 8, P.dark);
    poly(g, [-36, -17, -22, -18, -21, -10, -35, -9], P.boot);
    poly(g, [-14, -21, 26, -19, 30, -5, -10, -3], P.main);
    poly(g, [-14, -21, -2, -20, -4, -4, -10, -3], P.dark, 0.45);
    poly(g, [17, -19.5, 24, -19, 25, -5, 18, -4.5], P.accent);
    limb(g, 18, -13, 29, -8, 9, 8, P.main);
    limb(g, 29, -8, 41, -3, 8, 7, P.skin);
    circ(g, 42, -3, 6, bulky ? P.metal : P.skin);
    limb(g, -4, -15, -15, -5, 9, 7, P.dark);
    circ(g, -16, -4, 5.5, P.skin);
    // Head, resting on the stone.
    circ(g, 38, -11, 12, P.skin);
    if (bulky) {
      poly(g, [30, -19, 36, -31, 39, -18], P.bone);
      poly(g, [24, -15, 44, -17, 45, -11, 25, -10], P.metal);
    } else {
      poly(g, [27, -14, 34, -24, 48, -20, 50, -13, 38, -15], P.dark);
      poly(g, [26, -13, 49, -14, 49, -10, 26, -10], P.accent);
    }
    // X eye: out cold.
    poly(g, [41, -15, 43, -14, 47, -8, 45, -7], P.ink);
    poly(g, [45, -15, 47, -14, 43, -8, 41, -9], P.ink);
    return;
  }

  const crouch = f.state === STATE.CROUCH || f.state === STATE.BLOCK || f.move === 'sweep';
  const hS = crouch ? 0.74 : 1;
  const bob = f.state === STATE.IDLE ? Math.sin(time * 3 + f.x) * 1.6
    : f.state === STATE.WIN ? Math.abs(Math.sin(time * 5)) * 3 : 0;
  const hipY = -56 * hS + bob;
  const shY = -94 * hS + bob;
  const headY = -111 * hS + bob;
  const armY = shY + 10;
  const airborne = f.y > 2;
  const stats = f.state === STATE.ATTACK && f.move ? moveStats(f, f.move) : null;
  const ext = stats ? Math.min(1, f.moveTime / stats.startup) : 0;
  const lean = f.state === STATE.ATTACK && f.move === 'heavy' ? 7 * ext
    : f.state === STATE.ATTACK && f.move === 'jab' ? 4 * ext
    : f.state === STATE.ATTACK && f.move === 'sweep' ? 5
    : f.state === STATE.HIT ? -6 : 0;
  const wave = Math.sin(time * 4.2 + f.x * 0.05);

  // Cape (Cinder) or scarf (Gale) behind everything.
  if (bulky) {
    const w = Math.sin(time * 3.2 + f.x * 0.04) * 4;
    poly(g, [-6, shY, -30 + w * 0.4, shY + 30, -26 + w, hipY + 15, -4, hipY - 2], P.cape);
    poly(g, [-6, shY, -22 + w * 0.4, shY + 26, -19 + w, hipY + 10, -4, hipY - 2], P.dark, 0.35);
  } else {
    limb(g, -6, shY + 4, -24, shY + 10 + wave * 0.8, 9, 8, P.light);
    limb(g, -24, shY + 10 + wave * 0.8, -42, shY + 15 + wave * 1.4, 8, 5, P.light);
    poly(g, [-42, shY + 15 + wave * 1.4, -52, shY + 20 + wave * 1.4, -40, shY + 22 + wave * 1.4], P.light);
  }

  // Back arm (in shadow colours, so the front arm reads in front).
  const S = { x: 6 + lean, y: shY + 9 };
  function arm(elbow, fist, fistR, front) {
    limb(g, S.x - 3, S.y, elbow.x, elbow.y, 11, 9, front ? P.main : P.dark);
    limb(g, elbow.x, elbow.y, fist.x, fist.y, 9, 7.5, P.skin);
    if (bulky) {
      circ(g, fist.x, fist.y, fistR + 2.5, P.metal);
      circ(g, fist.x + 1, fist.y - 1, fistR, P.metalDark);
      circ(g, fist.x + 3, fist.y - 3, 2, P.accent);
    } else {
      circ(g, fist.x, fist.y, fistR, P.skin);
      poly(g, [fist.x - fistR, fist.y - 2.5, fist.x + fistR, fist.y - 2.5, fist.x + fistR, fist.y + 0.5, fist.x - fistR, fist.y + 0.5], P.accent, 0.9);
    }
  }
  let frontArm;
  let backArm;
  if (f.state === STATE.BLOCK || f.state === STATE.BLOCKSTUN) {
    frontArm = [{ x: 20 + lean, y: shY + 22 }, { x: 28 + lean, y: shY + 2 }, 7];
    backArm = [{ x: 16 + lean, y: shY + 30 }, { x: 26 + lean, y: shY + 20 }, 6.5];
  } else if (f.state === STATE.ATTACK && (f.move === 'jab' || f.move === 'airjab')) {
    frontArm = [{ x: 24 + ext * 14 + lean, y: armY + 2 }, { x: 36 + ext * 30 + lean, y: armY - 2 }, 7.5];
    backArm = [{ x: 2, y: shY + 26 }, { x: 12, y: shY + 11 }, 6.5];
  } else if (f.state === STATE.ATTACK && f.move === 'heavy') {
    frontArm = [{ x: 26 + ext * 16 + lean, y: armY + 4 }, { x: 40 + ext * 38 + lean, y: armY - 4 }, 10];
    backArm = [{ x: 0, y: shY + 24 }, { x: 10, y: shY + 12 }, 6.5];
  } else if (f.state === STATE.ATTACK && f.move === 'sweep') {
    frontArm = [{ x: -2 + lean, y: shY + 18 }, { x: -12 + lean, y: shY + 2 }, 7];
    backArm = [{ x: -8, y: shY + 24 }, { x: -16, y: shY + 12 }, 6.5];
  } else if (f.state === STATE.ATTACK && f.move === 'special') {
    frontArm = [{ x: 24 + lean, y: armY + 2 }, { x: 38 + lean, y: armY }, 7];
    backArm = [{ x: 20 + lean, y: armY + 10 }, { x: 34 + lean, y: armY + 6 }, 6.5];
  } else if (f.state === STATE.ATTACK) {
    frontArm = [{ x: 24 + lean, y: armY + 6 }, { x: 40 + lean, y: armY }, 7.5];
    backArm = [{ x: 2, y: shY + 26 }, { x: 12, y: shY + 11 }, 6.5];
  } else if (f.state === STATE.HIT) {
    frontArm = [{ x: -4, y: shY + 4 }, { x: -14, y: shY - 14 }, 7];
    backArm = [{ x: -8, y: shY + 18 }, { x: -16, y: shY }, 6.5];
  } else if (f.state === STATE.WIN) {
    frontArm = [{ x: 18, y: shY + 16 }, { x: 16, y: shY - 24 }, 8];
    backArm = [{ x: 0, y: shY + 26 }, { x: 2, y: hipY + 2 }, 6.5];
  } else {
    const guardBob = f.state === STATE.IDLE ? Math.sin(time * 3 + f.x) * 1.5 : 0;
    frontArm = [{ x: 24 + lean, y: shY + 24 }, { x: 19 + lean, y: shY + 3 + guardBob }, 7];
    backArm = [{ x: 2, y: shY + 26 }, { x: 12, y: shY + 11 + guardBob }, 6.5];
  }
  arm(backArm[0], backArm[1], backArm[2], false);

  // Legs: stance, walk swing, tucked in the air, extended for the sweep.
  let frontKnee; let frontAnkle; let backKnee; let backAnkle;
  if (f.state === STATE.ATTACK && f.move === 'sweep') {
    frontKnee = { x: 30, y: -16 }; frontAnkle = { x: 50, y: -7 };
    backKnee = { x: -12, y: -24 }; backAnkle = { x: -18, y: -5 };
  } else if (airborne) {
    frontKnee = { x: 14, y: -34 }; frontAnkle = { x: 10, y: -15 };
    backKnee = { x: -8, y: -30 }; backAnkle = { x: -14, y: -13 };
  } else if (f.state === STATE.WALK) {
    const sw = Math.sin(f.walkPhase) * 7;
    frontKnee = { x: 12 + sw * 0.5, y: -29 }; frontAnkle = { x: 18 + sw, y: -5 };
    backKnee = { x: -10 - sw * 0.4, y: -27 }; backAnkle = { x: -16 - sw * 0.5, y: -5 };
  } else {
    frontKnee = { x: 13, y: -29 }; frontAnkle = { x: 19, y: -5 };
    backKnee = { x: -11, y: -27 }; backAnkle = { x: -17, y: -5 };
  }
  limb(g, -5, hipY, backKnee.x, backKnee.y, 12, 10, P.dark);
  limb(g, backKnee.x, backKnee.y, backAnkle.x, backAnkle.y + 5, 10, 8, P.dark);
  boot(g, backAnkle.x, backAnkle.y + 5, P);
  limb(g, 5, hipY, frontKnee.x, frontKnee.y, 12, 10, P.dark);
  limb(g, frontKnee.x, frontKnee.y, frontAnkle.x, frontAnkle.y + 5, 10, 8, P.dark);
  boot(g, frontAnkle.x, frontAnkle.y + 5, P);
  if (!bulky) {
    // Gale's ankle wraps.
    poly(g, [frontAnkle.x - 5, frontAnkle.y - 3, frontAnkle.x + 6, frontAnkle.y - 3, frontAnkle.x + 6, frontAnkle.y, frontAnkle.x - 5, frontAnkle.y], P.accent, 0.8);
    poly(g, [backAnkle.x - 5, backAnkle.y - 3, backAnkle.x + 6, backAnkle.y - 3, backAnkle.x + 6, backAnkle.y, backAnkle.x - 5, backAnkle.y], P.accent, 0.8);
  }

  // Torso: silhouette, shaded back, lit front edge, belt, emblem, collar.
  const half = bulky ? 23 : 15;
  poly(g, [-half + lean, shY + 2, half + lean, shY + 2, half - 6 + lean, hipY + 6, -(half - 6) + lean, hipY + 6], P.main);
  poly(g, [-half + lean, shY + 2, -4 + lean, shY + 2, -6 + lean, hipY + 6, -(half - 6) + lean, hipY + 6], P.dark, 0.45);
  poly(g, [half - 4 + lean, shY + 4, half + lean, shY + 2, half - 6 + lean, hipY + 6, half - 9 + lean, hipY + 4], P.light, 0.5);
  poly(g, [-(half + 1) + lean, hipY - 1, half + 1 + lean, hipY - 1, half - 1 + lean, hipY + 5, -(half - 1) + lean, hipY + 5], P.accent);
  circ(g, lean, hipY + 2, 3, P.metal);
  circ(g, 5 + lean, shY + 20, 6.5, P.accent);
  circ(g, 5 + lean, shY + 20, 3, P.dark);
  poly(g, [-8 + lean, shY + 2, lean, shY + 11, 8 + lean, shY + 2, 4 + lean, shY - 2, -4 + lean, shY - 2], P.dark);
  if (bulky) {
    // Cinder's iron pauldron on the front shoulder, with an ember rivet.
    circ(g, 16 + lean, shY + 8, 11, P.metal);
    circ(g, 16 + lean, shY + 8, 7, P.metalDark);
    circ(g, 18 + lean, shY + 5, 2, P.accent);
  } else {
    // Gale's sash across the chest.
    poly(g, [-11 + lean, shY + 6, -4 + lean, shY + 2, 13 + lean, hipY - 2, 7 + lean, hipY + 3], P.light, 0.85);
  }

  // Head: face, brow, eye, mouth, then helm and horns or crest and headband.
  const hx = 3 + lean + (f.state === STATE.HIT ? -3 : 0);
  circ(g, hx - 9, headY + 1, 3.5, P.skin);
  circ(g, hx, headY, 13, P.skin);
  ell(g, hx + 2, headY + 7, 9, 5, P.dark, 0.16);
  if (bulky) {
    poly(g, [hx - 12, headY - 4, hx - 10, headY - 12, hx + 2, headY - 15, hx + 13, headY - 11, hx + 13, headY - 5, hx + 2, headY - 9, hx - 10, headY - 8], P.metal);
    poly(g, [hx + 8, headY - 11, hx + 21, headY - 25, hx + 15, headY - 8], P.bone);
    poly(g, [hx - 7, headY - 11, hx - 15, headY - 23, hx - 3, headY - 9], P.bone);
    const flick = 1 + 0.18 * Math.sin(time * 11 + f.x);
    circ(g, hx + 1, headY - 19, 5 * flick, P.flame);
    circ(g, hx + 1, headY - 21, 2.6 * flick, P.flameCore);
  } else {
    poly(g, [hx - 12, headY - 2, hx - 10, headY - 13, hx, headY - 21, hx + 13, headY - 23, hx + 21, headY - 13, hx + 13, headY - 7, hx + 4, headY - 11, hx - 6, headY - 9], P.dark);
    poly(g, [hx - 12, headY - 6, hx + 13, headY - 8, hx + 13, headY - 4, hx - 12, headY - 2], P.accent);
    limb(g, hx - 11, headY - 3, hx - 15, headY + 9 + wave, 3.5, 2.5, P.accent);
    limb(g, hx - 10, headY + 2, hx - 12, headY + 15, 4.5, 3.5, P.dark);
  }
  poly(g, [hx + 4, headY - 7, hx + 12, headY - 6, hx + 12, headY - 4.5, hx + 4, headY - 5.5], P.ink);
  circ(g, hx + 9, headY - 1, 1.8, P.ink);
  if (f.state === STATE.WIN) {
    ell(g, hx + 9, headY + 6, 3.5, 2.5, P.ink);
  } else {
    poly(g, [hx + 7, headY + 6.5, hx + 12, headY + 6.5, hx + 12, headY + 8, hx + 7, headY + 8], P.ink, 0.8);
  }

  // Front arm, then the attack dressing: streaks behind the fist, the special orb.
  arm(frontArm[0], frontArm[1], frontArm[2], true);
  if (f.state === STATE.ATTACK && (f.move === 'jab' || f.move === 'airjab' || f.move === 'heavy')) {
    const fist = frontArm[1];
    const big = f.move === 'heavy';
    for (let i = 0; i < 3; i += 1) {
      const yo = -4 + i * 4;
      const len = (big ? 30 : 20) + ext * (big ? 26 : 16);
      poly(g, [fist.x - 8, fist.y + yo - 1.2, fist.x - 8 - len, fist.y + yo, fist.x - 8, fist.y + yo + 1.2], P.light, 0.30);
    }
    if (big) circ(g, fist.x, fist.y, 15, P.accent, 0.18);
  }
  if (f.state === STATE.ATTACK && f.move === 'special') {
    const glow = Math.min(1, f.moveTime / stats.startup);
    const ox = 48 + lean;
    const oy = armY + 2;
    circ(g, ox, oy, 10 + glow * 13, P.accent, 0.32);
    circ(g, ox, oy, 6 + glow * 7, P.light, 0.8);
    circ(g, ox, oy, 3, 0xffffff, 0.95);
    for (let k = 0; k < 3; k += 1) {
      const a = time * 9 + k * 2.1;
      circ(g, ox + Math.cos(a) * (15 + glow * 6), oy + Math.sin(a) * (15 + glow * 6), 1.8, P.accent, 0.8);
    }
  }
}

// ---- the renderer ----

function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function textObj(text, style, x, y, ax, ay) {
  const t = new PIXI.Text(text, new PIXI.TextStyle(style));
  t.position.set(x, y);
  t.anchor.set(ax || 0, ay || 0);
  return t;
}

function createRenderer(canvas) {
  const opts = {
    view: canvas, width: VIEW.width, height: VIEW.height,
    antialias: true, backgroundColor: 0x14101c, resolution: 1, autoStart: false,
  };
  let app;
  try {
    app = new PIXI.Application(opts);
  } catch (err) {
    app = new PIXI.Application({ ...opts, forceCanvas: true });
  }
  const stage = app.stage;

  const glowTex = makeGlowTexture();
  const hpTexGood = makeBarTexture([[0, '#8fe388'], [0.45, COLORS.health], [1, '#2f9e57']]);
  const hpTexLow = makeBarTexture([[0, '#ff9d7a'], [0.45, COLORS.healthLow], [1, '#a8232a']]);
  const meterTex = makeBarTexture([[0, '#ffe98a'], [0.5, COLORS.meter], [1, '#d98a16']]);

  // --- stage layers inside the world container (which takes the hit shake) ---
  const world = new PIXI.Container();
  stage.addChild(world);
  const skyS = new PIXI.Sprite(makeSkyTexture());
  world.addChild(skyS);
  const cloudTex = makeCloudTexture();
  const clouds = [];
  for (const [base, speed, y, s, a] of [[-120, 5, 46, 1.15, 0.16], [430, 8, 104, 0.8, 0.12], [180, 3.5, 18, 1.45, 0.09]]) {
    const sp = new PIXI.Sprite(cloudTex);
    sp.tint = 0xe8907a;
    sp.alpha = a;
    sp.position.set(base, y);
    sp.scale.set(s, s);
    sp.userData = { base, speed };
    clouds.push(sp);
    world.addChild(sp);
  }
  const farS = new PIXI.Sprite(makeRidgeTexture(555, '#3a3462', '#262040', 60, 372, true));
  farS.position.x = -80;
  world.addChild(farS);
  const midS = new PIXI.Sprite(makeRidgeTexture(777, '#28223f', '#171326', 42, 428, false));
  midS.position.x = -80;
  world.addChild(midS);
  world.addChild(new PIXI.Sprite(makeFloorTexture()));
  world.addChild(new PIXI.Sprite(makePillarTexture()));
  const lanternGlows = [];
  for (const lx of [47, 913]) {
    const glow = new PIXI.Sprite(glowTex);
    glow.anchor.set(0.5);
    glow.position.set(lx, 216);
    glow.tint = 0xffa040;
    glow.blendMode = PIXI.BLEND_MODES.ADD;
    glow.scale.set(1.15);
    lanternGlows.push(glow);
    world.addChild(glow);
  }
  const emberG = new PIXI.Graphics();
  emberG.blendMode = PIXI.BLEND_MODES.ADD;
  world.addChild(emberG);
  const shadowG = new PIXI.Graphics();
  world.addChild(shadowG);
  const dustG = new PIXI.Graphics();
  world.addChild(dustG);
  const projG = new PIXI.Graphics();
  projG.blendMode = PIXI.BLEND_MODES.ADD;
  world.addChild(projG);
  const shieldG = new PIXI.Graphics();
  shieldG.blendMode = PIXI.BLEND_MODES.ADD;
  world.addChild(shieldG);
  const fightersC = new PIXI.Container();
  world.addChild(fightersC);
  const figA = new PIXI.Graphics();
  const figB = new PIXI.Graphics();
  const contA = new PIXI.Container();
  const contB = new PIXI.Container();
  contA.addChild(figA);
  contB.addChild(figB);
  fightersC.addChild(contA, contB);
  const sparkG = new PIXI.Graphics();
  sparkG.blendMode = PIXI.BLEND_MODES.ADD;
  world.addChild(sparkG);
  const fgEmberG = new PIXI.Graphics();
  fgEmberG.blendMode = PIXI.BLEND_MODES.ADD;
  world.addChild(fgEmberG);

  // Decorative fighters idling on the title screen.
  const titlePoseA = createFighter(FIGHTERS.cinder, 300, 1);
  const titlePoseB = createFighter(FIGHTERS.gale, 660, -1);
  const titleFigA = new PIXI.Graphics();
  const titleFigB = new PIXI.Graphics();
  const titleContA = new PIXI.Container();
  const titleContB = new PIXI.Container();
  titleContA.addChild(titleFigA);
  titleContB.addChild(titleFigB);
  titleContA.position.set(300, FLOOR_Y);
  titleContA.scale.set(1.3, 1.3);
  titleContB.position.set(660, FLOOR_Y);
  titleContB.scale.set(-1.3, 1.3);
  world.addChild(titleContA, titleContB);

  const vigS = new PIXI.Sprite(makeVignetteTexture());
  stage.addChild(vigS);

  // --- HUD ---
  const hudC = new PIXI.Container();
  stage.addChild(hudC);
  const hudG = new PIXI.Graphics();
  hudC.addChild(hudG);
  const ghostA = new PIXI.Sprite(PIXI.Texture.WHITE);
  const ghostB = new PIXI.Sprite(PIXI.Texture.WHITE);
  ghostA.tint = 0xf5e7c8;
  ghostB.tint = 0xf5e7c8;
  ghostB.anchor.set(1, 0);
  const hpA = new PIXI.Sprite(hpTexGood);
  const hpB = new PIXI.Sprite(hpTexGood);
  hpB.anchor.set(1, 0);
  const meterSprA = new PIXI.Sprite(meterTex);
  const meterSprB = new PIXI.Sprite(meterTex);
  meterSprB.anchor.set(1, 0);
  hudC.addChild(ghostA, ghostB, hpA, hpB, meterSprA, meterSprB);
  const nameTA = textObj('', { fontFamily: FONT, fontSize: 19, fontWeight: 'bold', fill: 0xffffff, stroke: 0x14100c, strokeThickness: 3 }, 40, 8);
  const nameTB = textObj('', { fontFamily: FONT, fontSize: 19, fontWeight: 'bold', fill: 0xffffff, stroke: 0x14100c, strokeThickness: 3 }, 920, 8, 1, 0);
  const timerText = textObj('', { fontFamily: FONT, fontSize: 27, fontWeight: 'bold', fill: 0xffffff }, 480, 53, 0.5, 0.5);
  const roundText = textObj('', { fontFamily: FONT, fontSize: 11.5, fontWeight: 'bold', fill: 0xffe9b0 }, 480, 94, 0.5, 0);
  const meterLabelA = textObj('METER', { fontFamily: FONT, fontSize: 11, fontWeight: 'bold', fill: hex(COLORS.meter) }, 40, 92);
  const meterLabelB = textObj('METER', { fontFamily: FONT, fontSize: 11, fontWeight: 'bold', fill: hex(COLORS.meter) }, 920, 92, 1, 0);
  hudC.addChild(nameTA, nameTB, timerText, roundText, meterLabelA, meterLabelB);

  // --- banner ---
  const bandG = new PIXI.Graphics();
  stage.addChild(bandG);
  const bannerC = new PIXI.Container();
  bannerC.position.set(480, 238);
  stage.addChild(bannerC);
  const bannerText = textObj('', { fontFamily: FONT, fontSize: 74, fontWeight: 'bold', fill: goldTextGradient(), stroke: 0x1a0f08, strokeThickness: 7 }, 0, 0, 0.5, 0.5);
  const bannerSub = textObj('', { fontFamily: FONT, fontSize: 21, fontWeight: 'bold', fill: 0xffffff, stroke: 0x14100c, strokeThickness: 3 }, 0, 56, 0.5, 0.5);
  bannerC.addChild(bannerText, bannerSub);

  // --- title screen ---
  const titleC = new PIXI.Container();
  stage.addChild(titleC);
  {
    const dim = new PIXI.Graphics();
    dim.beginFill(0x0a0a12, 0.40);
    dim.drawRect(0, 0, VIEW.width, VIEW.height);
    dim.endFill();
    titleC.addChild(dim);
    titleC.addChild(textObj('CINDER & GALE', { fontFamily: FONT, fontSize: 62, fontWeight: 'bold', fill: goldTextGradient(), stroke: 0x140b06, strokeThickness: 8 }, 480, 124, 0.5, 0.5));
    titleC.addChild(textObj('A TWO-PLAYER DUEL ON THE CLIFFSIDE', { fontFamily: FONT, fontSize: 16.5, fontWeight: 'bold', fill: 0xffe9b0, letterSpacing: 3 }, 480, 168, 0.5, 0.5));
    titleC.addChild(textObj('Player 1: A/D move · W jump · S block · F jab · G heavy · H sweep · T special', { fontFamily: FONT, fontSize: 16, fill: 0xcfe8ff }, 480, 382, 0.5, 0.5));
    titleC.addChild(textObj("Player 2: ←/→ move · ↑ jump · ↓ block · , jab · . heavy · / sweep · ' special", { fontFamily: FONT, fontSize: 16, fill: 0xcfe8ff }, 480, 406, 0.5, 0.5));
    titleC.addChild(textObj('M toggles music · Esc pauses · D runs a demo match', { fontFamily: FONT, fontSize: 16, fill: 0xcfe8ff }, 480, 430, 0.5, 0.5));
  }
  const titlePrompt = textObj('Press ENTER or click to choose fighters', { fontFamily: FONT, fontSize: 24, fontWeight: 'bold', fill: 0xffffff }, 480, 292, 0.5, 0.5);
  titleC.addChild(titlePrompt);

  // --- select screen ---
  const selectC = new PIXI.Container();
  stage.addChild(selectC);
  const cards = [];
  {
    const dim = new PIXI.Graphics();
    dim.beginFill(0x0a0a12, 0.55);
    dim.drawRect(0, 0, VIEW.width, VIEW.height);
    dim.endFill();
    selectC.addChild(dim);
    selectC.addChild(textObj('CHOOSE YOUR FIGHTER', { fontFamily: FONT, fontSize: 32, fontWeight: 'bold', fill: 0xffffff, stroke: 0x14100c, strokeThickness: 4 }, 480, 60, 0.5, 0.5));
    selectC.addChild(textObj('P1: A/D to pick, F to lock in · P2: ←/→ to pick, , to lock in · Enter starts the fight', { fontFamily: FONT, fontSize: 16, fill: 0xffffff }, 480, 462, 0.5, 0.5));
    ROSTER.forEach((def, i) => {
      const cx = 280 + i * 400;
      const cardG = new PIXI.Graphics();
      selectC.addChild(cardG);
      const figG = new PIXI.Graphics();
      const figC = new PIXI.Container();
      figC.addChild(figG);
      figC.position.set(cx, 352);
      figC.scale.set(i === 0 ? 1.02 : -1.02, 1.02);
      selectC.addChild(figC);
      const nameT = textObj(def.name, { fontFamily: FONT, fontSize: 28, fontWeight: 'bold', fill: 0xffffff }, cx, 130, 0.5, 0.5);
      const titleT = textObj(def.title, { fontFamily: FONT, fontSize: 15, fill: 0xffe9b0 }, cx, 158, 0.5, 0.5);
      const readyT = textObj('', { fontFamily: FONT, fontSize: 17, fontWeight: 'bold', fill: hex(COLORS.meter) }, cx, 190, 0.5, 0.5);
      const blurbT = textObj(def.blurb, { fontFamily: FONT, fontSize: 13.5, fill: 0xdfe9ff, align: 'center', wordWrap: true, wordWrapWidth: 268, lineHeight: 17 }, cx, 368, 0.5, 0);
      selectC.addChild(nameT, titleT, readyT, blurbT);
      cards.push({
        def, cx, cardG, figG, readyT,
        pose: { def, state: STATE.IDLE, move: null, moveTime: 0, walkPhase: 0, flash: 0, x: cx, y: 0 },
      });
    });
  }

  // --- pause screen ---
  const pauseC = new PIXI.Container();
  stage.addChild(pauseC);
  {
    const dim = new PIXI.Graphics();
    dim.beginFill(0x0a0a12, 0.62);
    dim.drawRect(0, 0, VIEW.width, VIEW.height);
    dim.endFill();
    pauseC.addChild(dim);
    pauseC.addChild(textObj('PAUSED', { fontFamily: FONT, fontSize: 52, fontWeight: 'bold', fill: 0xffffff }, 480, 238, 0.5, 0.5));
    pauseC.addChild(textObj('Esc to resume · Enter to quit to title', { fontFamily: FONT, fontSize: 19, fill: 0xffffff }, 480, 284, 0.5, 0.5));
  }

  const dimS = new PIXI.Sprite(PIXI.Texture.WHITE);
  dimS.tint = 0x000000;
  dimS.width = VIEW.width;
  dimS.height = VIEW.height;
  dimS.alpha = 0;
  stage.addChild(dimS);
  const flashS = new PIXI.Sprite(PIXI.Texture.WHITE);
  flashS.width = VIEW.width;
  flashS.height = VIEW.height;
  flashS.alpha = 0;
  stage.addChild(flashS);

  // Renderer-side state: draining ghost health, dust bursts, frame timing.
  const ghosts = new Map();
  const prevPose = new Map();
  const dust = [];
  let lastTime = 0;
  let picksSig = '';

  function ghostFor(f, dt) {
    let rec = ghosts.get(f);
    if (!rec) {
      rec = { v: Math.min(100, f.health + (100 - f.health) * 0.4) };
      ghosts.set(f, rec);
    }
    if (rec.v > f.health) rec.v = Math.max(f.health, rec.v - dt * 24);
    else rec.v = f.health;
    return rec.v;
  }

  function spawnDust(x, n, spread) {
    for (let i = 0; i < n; i += 1) {
      const a = hash01(dust.length * 7 + i * 13 + x);
      dust.push({
        x: x + (a - 0.5) * spread,
        y: FLOOR_Y - 2 - a * 4,
        vx: (a - 0.5) * 130,
        vy: -14 - hash01(i * 31 + x) * 42,
        life: 0.55, maxLife: 0.55,
        size: 4 + a * 7,
      });
    }
    if (dust.length > 220) dust.splice(0, dust.length - 220);
  }

  function drawEmbers(g, time, count, big) {
    g.clear();
    for (let i = 0; i < count; i += 1) {
      const h1 = hash01(i * 3 + (big ? 900 : 0));
      const h2 = hash01(i * 7 + 5);
      const h3 = hash01(i * 11 + 9);
      const x = ((h1 * 1040 + time * (5 + h2 * 13)) % 1000) - 20;
      const y = 512 - ((h3 * 500 + time * (8 + h2 * 15)) % 500);
      const flick = 0.5 + 0.5 * Math.sin(time * 2.2 + i * 1.7);
      const r = (big ? 2.6 : 1.1) + h2 * (big ? 2.2 : 1.5);
      circ(g, x, y, r, i % 5 === 4 ? 0xffd23f : 0xff9040, (big ? 0.13 : 0.5) * (0.35 + 0.65 * flick));
    }
  }

  function draw(state) {
    const { match, screen, picks, time, paused } = state;
    const dt = Math.max(0, Math.min(0.05, time - lastTime));
    lastTime = time;

    // Camera: hitstop shake, gentle parallax drift.
    let sx = 0;
    let sy = 0;
    if (match && match.hitstop > 0) {
      const amp = 7 * Math.min(1, match.hitstop / 0.12);
      sx = Math.sin(time * 260) * amp;
      sy = Math.cos(time * 310) * amp * 0.6;
    }
    world.position.set(sx, sy);
    farS.position.x = -80 + Math.sin(time * 0.045) * 4;
    midS.position.x = -80 + Math.sin(time * 0.07 + 1) * 3;
    for (const cl of clouds) {
      cl.position.x = ((cl.userData.base + time * cl.userData.speed + 1240) % 1240) - 160;
    }
    lanternGlows.forEach((glow, i) => {
      glow.alpha = 0.42 + 0.16 * Math.sin(time * 6.3 + i * 2.1) + 0.07 * Math.sin(time * 17 + i);
      const s = 1.12 + 0.06 * Math.sin(time * 7 + i * 1.3);
      glow.scale.set(s);
    });
    drawEmbers(emberG, time, 26, false);

    const onTitle = screen === SCREEN.TITLE && !match;
    titleContA.visible = onTitle;
    titleContB.visible = onTitle;
    if (onTitle) {
      titleFigA.clear();
      drawFigure(titleFigA, titlePoseA, time);
      titleFigB.clear();
      drawFigure(titleFigB, titlePoseB, time);
    }

    shadowG.clear();
    dustG.clear();
    projG.clear();
    shieldG.clear();
    sparkG.clear();
    contA.visible = false;
    contB.visible = false;

    if (match) {
      // Shadows shrink and fade as a fighter leaves the ground.
      for (const f of [match.a, match.b]) {
        const lift = Math.min(1, f.y / 300);
        ell(shadowG, f.x, FLOOR_Y + 3, 42 * (1 - lift * 0.35), 6.5 * (1 - lift * 0.3), 0x000000, 0.36 * (1 - lift * 0.45));
      }
      // Dust bursts on landings and knockdowns, from pose changes.
      for (const f of [match.a, match.b]) {
        const prev = prevPose.get(f);
        if (prev) {
          if (prev.y > 4 && f.y === 0) spawnDust(f.x, 7, 46);
          if (prev.state !== STATE.DOWN && f.state === STATE.DOWN) spawnDust(f.x, 11, 70);
        }
        prevPose.set(f, { y: f.y, state: f.state });
      }
      for (let i = dust.length - 1; i >= 0; i -= 1) {
        const d = dust[i];
        d.life -= dt;
        if (d.life <= 0) { dust.splice(i, 1); continue; }
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 60 * dt;
        d.vx *= 0.94;
        const a = d.life / d.maxLife;
        circ(dustG, d.x, d.y, d.size * (1.6 - a * 0.6), 0xcbb59a, 0.20 * a);
      }
      // Projectiles: trailing ghosts, a hot core and orbiting sparks.
      for (const p of match.projectiles) {
        const pc = p.owner.def.colors;
        const accent = hex(pc.accent);
        const main = hex(pc.main);
        const cy = FLOOR_Y + p.y;
        const dirSign = Math.sign(p.vx) || 1;
        for (let k = 6; k >= 1; k -= 1) {
          circ(projG, p.x - dirSign * k * 13, cy, p.radius * (1 - k * 0.09), accent, 0.15 * (1 - k / 7));
        }
        circ(projG, p.x, cy, p.radius + 8, accent, 0.30);
        circ(projG, p.x, cy, p.radius, main, 0.9);
        circ(projG, p.x, cy, p.radius * 0.55, 0xffffff, 0.95);
        for (let k = 0; k < 3; k += 1) {
          const a = time * 14 + k * 2.1;
          circ(projG, p.x + Math.cos(a) * (p.radius + 9), cy + Math.sin(a) * (p.radius + 9), 1.8, accent, 0.85);
        }
      }
      // Fighters: the one nearer the ground paints on top.
      const order = match.a.y > match.b.y ? [match.b, match.a] : [match.a, match.b];
      fightersC.setChildIndex(order[0] === match.a ? contA : contB, 0);
      fightersC.setChildIndex(order[0] === match.a ? contB : contA, 1);
      for (const [f, cont, fig] of [[match.a, contA, figA], [match.b, contB, figB]]) {
        cont.visible = true;
        cont.position.set(f.x, FLOOR_Y - f.y);
        cont.scale.set(f.facing * 1.3, 1.3);
        fig.clear();
        drawFigure(fig, f, time);
      }
      // Blocking shields.
      for (const f of [match.a, match.b]) {
        if (f.state !== STATE.BLOCK && f.state !== STATE.BLOCKSTUN) continue;
        const cxp = f.x + f.facing * 32;
        const cyp = FLOOR_Y - f.y - 64;
        circ(shieldG, cxp, cyp, 31, 0x9be8ff, 0.10);
        shieldG.lineStyle({ width: 3, color: 0x9be8ff, alpha: 0.85, cap: 'round' });
        if (f.facing > 0) shieldG.arc(cxp, cyp, 34, -1.15, 1.15);
        else shieldG.arc(cxp, cyp, 34, Math.PI - 1.15, Math.PI + 1.15);
        shieldG.lineStyle({ width: 1.6, color: 0xffffff, alpha: 0.4 + 0.2 * Math.sin(time * 6) });
        if (f.facing > 0) shieldG.arc(cxp, cyp, 27, -0.9, 0.9);
        else shieldG.arc(cxp, cyp, 27, Math.PI - 0.9, Math.PI + 0.9);
      }
      // Impact star on a fighter caught in the first frames of a hit.
      const sparkLines = [];
      for (const f of [match.a, match.b]) {
        if (f.state !== STATE.HIT || f.stateTime >= 0.22) continue;
        const t = 1 - f.stateTime / 0.22;
        const cxp = f.x - f.facing * 22;
        const cyp = FLOOR_Y - f.y - 88;
        circ(sparkG, cxp, cyp, 13 * t + 3, 0xfff2b0, 0.35 * t);
        for (let k = 0; k < 8; k += 1) {
          const a = (k / 8) * Math.PI * 2 + 0.4;
          const len = (10 + 17 * t) * (k % 2 ? 0.7 : 1);
          sparkLines.push([cxp + Math.cos(a) * 5, cyp + Math.sin(a) * 5, cxp + Math.cos(a) * len, cyp + Math.sin(a) * len, 0xfff2b0, 0.8 * t]);
        }
      }
      // The match's own sparks: glow dots first, velocity streaks after.
      const KIND = { block: 0x9be8ff, heavy: 0xff7828, special: 0xffd23f, light: 0xffe066 };
      for (const s of match.sparks) {
        const a = Math.max(0, s.life / s.maxLife);
        const yy = FLOOR_Y + s.y;
        if (s.kind === 'flash') {
          circ(sparkG, s.x, yy, s.size * (2 - a), 0xfff096, 0.4 * a);
          circ(sparkG, s.x, yy, s.size * 0.7, 0xffffff, 0.8 * a);
        } else {
          circ(sparkG, s.x, yy, s.size * 0.85, KIND[s.kind] || KIND.light, a);
        }
        if (s.kind !== 'flash') {
          sparkLines.push([s.x, yy, s.x - s.vx * 0.035, yy - s.vy * 0.035, KIND[s.kind] || KIND.light, 0.85 * a]);
        }
      }
      for (const [x1, y1, x2, y2, col, a] of sparkLines) {
        sparkG.lineStyle({ width: 2.2, color: col, alpha: a, cap: 'round' });
        sparkG.moveTo(x1, y1);
        sparkG.lineTo(x2, y2);
      }
    }

    drawEmbers(fgEmberG, time, 6, true);

    // --- HUD ---
    hudC.visible = !!match;
    if (match) {
      const a = match.a;
      const b = match.b;
      if (nameTA.text !== a.def.name) nameTA.text = a.def.name;
      if (nameTB.text !== b.def.name) nameTB.text = b.def.name;
      const t = Math.max(0, Math.ceil(match.timer));
      if (timerText.text !== String(t)) timerText.text = String(t);
      timerText.style.fill = t <= 10 ? 0xff6a55 : 0xffffff;
      const lowPulse = t <= 10 ? 1 + 0.1 * Math.max(0, Math.sin(time * 10)) : 1;
      timerText.scale.set(lowPulse);
      const rt = `ROUND ${match.round}`;
      if (roundText.text !== rt) roundText.text = rt;
      hudG.clear();
      // Timer badge: gold ring, dark face.
      circ(hudG, 480, 53, 30, hex(COLORS.meter));
      circ(hudG, 480, 53, 26, 0x17141f);
      for (const [f, x, flip] of [[a, 40, false], [b, 560, true]]) {
        // Bar frame and segment ticks.
        poly(hudG, [x, 38, x + 360, 38, x + 360, 58, x, 58], 0xd9a441);
        poly(hudG, [x + 2, 40, x + 358, 40, x + 358, 56, x + 2, 56], 0x120d0b);
        for (const frac of [0.25, 0.5, 0.75]) {
          const tx = x + 3 + 354 * frac;
          poly(hudG, [tx - 1, 41, tx + 1, 41, tx + 1, 55, tx - 1, 55], 0x000000, 0.4);
        }
        // Round pips under the bar.
        for (let i = 0; i < 2; i += 1) {
          const px = flip ? 908 - i * 18 : 52 + i * 18;
          poly(hudG, [px, 64, px + 5.5, 70, px, 76, px - 5.5, 70], i < f.roundsWon ? hex(COLORS.meter) : 0xffffff, i < f.roundsWon ? 1 : 0.25);
        }
        // Meter frame.
        poly(hudG, [x, 78, x + 360, 78, x + 360, 87, x, 87], 0x000000, 0.55);
      }
      // Bar sprites: ghost first, then the gradient health, then the meter.
      for (const [f, ghost, hp, ms, flip] of [[a, ghostA, hpA, meterSprA, false], [b, ghostB, hpB, meterSprB, true]]) {
        const frac = Math.max(0, f.health / 100);
        const gFrac = Math.max(0, ghostFor(f, dt) / 100);
        ghost.position.set(flip ? 917 : 43, 41);
        ghost.width = 354 * gFrac;
        ghost.height = 14;
        ghost.alpha = 0.75;
        hp.position.set(flip ? 917 : 43, 41);
        hp.width = 354 * frac;
        hp.height = 14;
        const wantTex = frac <= 0.3 ? hpTexLow : hpTexGood;
        if (hp.texture !== wantTex) hp.texture = wantTex;
        ms.position.set(flip ? 918 : 42, 79.5);
        ms.width = 356 * (f.meter / 100);
        ms.height = 6;
        ms.alpha = f.meter >= 100 ? 0.75 + 0.25 * Math.sin(time * 6) : 1;
      }
      const labelA = a.meter >= 100 ? 'SPECIAL READY · T' : 'METER';
      const labelB = b.meter >= 100 ? "SPECIAL READY · '" : 'METER';
      if (meterLabelA.text !== labelA) meterLabelA.text = labelA;
      if (meterLabelB.text !== labelB) meterLabelB.text = labelB;
      meterLabelA.alpha = a.meter >= 100 ? 0.7 + 0.3 * Math.sin(time * 6) : 1;
      meterLabelB.alpha = b.meter >= 100 ? 0.7 + 0.3 * Math.sin(time * 6) : 1;
    }

    // --- banner ---
    let banner = null;
    if (match) {
      const label = phaseLabel(match);
      if (match.phase === PHASE.INTRO) {
        banner = { text: label, sub: match.phaseTime < 0.8 ? `${match.a.def.name}  vs  ${match.b.def.name}` : '', pt: match.phaseTime };
      } else if (match.phase === PHASE.ROUND_END) {
        banner = { text: label, sub: match.winner === 'draw' ? 'No one takes the round' : `${match.winner.def.name} takes round ${match.round}`, pt: match.phaseTime };
      } else if (match.phase === PHASE.MATCH_END) {
        banner = { text: label, sub: 'Press Enter for a rematch', pt: match.phaseTime };
      }
    }
    bandG.clear();
    bannerC.visible = !!banner;
    if (banner) {
      poly(bandG, [0, 168, VIEW.width, 168, VIEW.width, 306, 0, 306], 0x0a0a12, 0.55);
      poly(bandG, [0, 168, VIEW.width, 168, VIEW.width, 170.5, 0, 170.5], hex(COLORS.meter), 0.55);
      poly(bandG, [0, 303.5, VIEW.width, 303.5, VIEW.width, 306, 0, 306], hex(COLORS.meter), 0.55);
      if (bannerText.text !== banner.text) bannerText.text = banner.text;
      if (bannerSub.text !== banner.sub) bannerSub.text = banner.sub;
      const s = 1 + 0.45 * Math.exp(-3.2 * banner.pt);
      bannerC.scale.set(s);
      bannerC.alpha = Math.min(1, banner.pt * 5 + 0.25);
    }
    flashS.alpha = match && match.phase === PHASE.ROUND_END && match.phaseTime < 0.3
      ? (0.3 - match.phaseTime) * 1.3 : 0;

    // --- screens ---
    titleC.visible = screen === SCREEN.TITLE;
    selectC.visible = screen === SCREEN.SELECT;
    pauseC.visible = screen === SCREEN.PAUSED;
    if (screen === SCREEN.TITLE) {
      titlePrompt.alpha = 0.6 + 0.4 * Math.sin(time * 3);
    }
    if (screen === SCREEN.SELECT) {
      const sig = `${picks.a}|${picks.b}`;
      if (sig !== picksSig) {
        picksSig = sig;
        for (const card of cards) {
          const pickedBy = [];
          if (picks.a === card.def.id) pickedBy.push('P1');
          if (picks.b === card.def.id) pickedBy.push('P2');
          card.readyT.text = pickedBy.length ? `${pickedBy.join(' + ')} READY` : '';
          card.cardG.clear();
          const x0 = card.cx - 155;
          card.cardG.beginFill(pickedBy.length ? hex(card.def.colors.dark) : 0xffffff, pickedBy.length ? 0.92 : 0.07);
          card.cardG.drawRoundedRect(x0, 100, 310, 330, 14);
          card.cardG.endFill();
          card.cardG.lineStyle({ width: pickedBy.length ? 4 : 2, color: pickedBy.length ? hex(COLORS.meter) : 0xffffff, alpha: pickedBy.length ? 1 : 0.3 });
          card.cardG.drawRoundedRect(x0, 100, 310, 330, 14);
        }
      }
      for (const card of cards) {
        card.figG.clear();
        drawFigure(card.figG, card.pose, time);
      }
    }
    dimS.alpha = paused ? 0.35 : 0;

    app.renderer.render(app.stage);
  }

  return { draw };
}
