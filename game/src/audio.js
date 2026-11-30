// Every sound is synthesized with WebAudio: no audio files, no network.
// The synth is created lazily on the first user gesture; headless runs just skip it.

function createAudio() {
  let ctx = null;
  let master = null;
  let musicOn = true;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || !ctx) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }

  function noise(dur, vol, lowpass) {
    if (!ensure() || !ctx) return;
    try {
      const t = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t);
    } catch { /* ignore */ }
  }

  // A slow dusk groove: a low pulse and a sparse plucked line, kept quiet under the fight.
  const BASS_LINE = [55, 0, 55, 0, 65.4, 0, 49, 0, 55, 0, 55, 0, 73.4, 65.4, 58.3, 0];
  const PLUCK_LINE = [220, 0, 261.6, 0, 329.6, 0, 261.6, 0, 220, 0, 196, 0, 246.9, 0, 220, 0];

  function startMusic() {
    if (!musicOn || musicTimer || !ensure()) return;
    musicTimer = window.setInterval(() => {
      if (!musicOn || !ctx || ctx.state !== 'running') return;
      const bass = BASS_LINE[musicStep % BASS_LINE.length];
      const pluck = PLUCK_LINE[musicStep % PLUCK_LINE.length];
      if (bass) tone(bass, 0.42, 'triangle', 0.16);
      if (pluck) tone(pluck, 0.3, 'sine', 0.07);
      musicStep += 1;
    }, 240);
  }

  function stopMusic() {
    if (musicTimer) window.clearInterval(musicTimer);
    musicTimer = null;
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      startMusic();
    },
    toggleMusic() {
      musicOn = !musicOn;
      if (musicOn) startMusic();
      else stopMusic();
      return musicOn;
    },
    jab() { noise(0.07, 0.5, 2400); tone(180, 0.07, 'sine', 0.5, 70); },
    heavy() { noise(0.14, 0.8, 1200); tone(120, 0.16, 'sine', 0.8, 45); },
    sweep() { noise(0.1, 0.6, 900); tone(150, 0.1, 'sawtooth', 0.25, 60); },
    block() { tone(1400, 0.05, 'square', 0.18, 900); noise(0.04, 0.3, 5200); },
    jump() { tone(280, 0.14, 'sine', 0.22, 560); },
    special() { noise(0.3, 0.6, 3200); tone(700, 0.3, 'sawtooth', 0.2, 140); },
    ko() { tone(392, 0.5, 'triangle', 0.5, 98); tone(196, 0.7, 'triangle', 0.4, 65); noise(0.4, 0.5, 700); },
    bell() { tone(1046, 0.5, 'sine', 0.4); tone(1568, 0.7, 'sine', 0.25); },
    select() { tone(660, 0.08, 'square', 0.15); tone(880, 0.1, 'square', 0.15); },
  };
}
