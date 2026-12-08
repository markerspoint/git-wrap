// An upbeat, major-key house groove generated with the Web Audio API.
// No audio files: every sound is synthesised, so there is nothing to license or download.
// The arrangement builds as the story goes on (setSection), and each slide change plays a short fill.

const BPM = 124;
const STEP = 60 / BPM / 4; // one 16th note, in seconds
export const BEAT_MS = (60 / BPM) * 1000;

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// D – A – Bm – G (I – V – vi – IV in D major), one bar each: the classic "things are looking up" loop
const CHORDS = [
  { bass: 50, notes: [62, 66, 69, 74] },
  { bass: 45, notes: [61, 64, 69, 73] },
  { bass: 47, notes: [62, 66, 71, 74] },
  { bass: 43, notes: [62, 67, 71, 74] },
];

// which chord tone the lead plays on each 16th; -1 is a rest. One pattern per section, each climbing.
const ARPS = [
  [0, -1, -1, 2, -1, -1, 3, -1, 0, -1, -1, 2, -1, 3, -1, -1],
  [0, -1, 2, -1, 3, -1, 2, -1, 0, -1, 2, -1, 3, -1, 3, 2],
  [0, 1, 2, 3, -1, 3, 2, 3, 0, 1, 2, 3, -1, 3, 3, -1],
  [0, 2, 3, 2, 0, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 3],
  [0, 1, 2, 3, 2, 3, 2, 3, 0, 1, 2, 3, 3, 3, 2, 3],
];
// piano-house chord stabs
const STABS = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0];

export class Music {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private echo!: DelayNode;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  private section = 0;
  private muted = false;

  /** Call from a user gesture if possible. Returns false if the browser is still blocking audio. */
  start(): boolean {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return false;
      const ctx = (this.ctx = new AC());
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 5;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(comp).connect(ctx.destination);
      // a dotted-eighth echo on the lead gives it lift
      this.echo = ctx.createDelay(1);
      this.echo.delayTime.value = STEP * 3;
      const fb = ctx.createGain();
      fb.gain.value = 0.32;
      const wet = ctx.createGain();
      wet.gain.value = 0.35;
      this.echo.connect(fb).connect(this.echo);
      this.echo.connect(wet).connect(this.master);
      const len = ctx.sampleRate * 0.4;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
    if (!this.timer) {
      this.nextTime = this.ctx.currentTime + 0.08;
      this.timer = setInterval(() => this.schedule(), 40);
    }
    return this.ctx.state === "running";
  }

  get running() {
    return this.ctx?.state === "running";
  }

  setSection(n: number) {
    if (n === this.section) return;
    this.section = n;
    if (this.running) this.fill();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.03);
  }

  /** Hold-to-pause: freeze the audio clock so the groove resumes in place. */
  hold(on: boolean) {
    if (!this.ctx || !this.timer) return;
    void (on ? this.ctx.suspend() : this.ctx.resume());
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close();
    this.ctx = null;
  }

  /* ---------- sequencer ---------- */

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    while (this.nextTime < ctx.currentTime + 0.15) {
      this.playStep(this.step, this.nextTime);
      this.step = (this.step + 1) % 64;
      this.nextTime += STEP;
    }
  }

  private playStep(step: number, t: number) {
    const s = step % 16;
    const chord = CHORDS[Math.floor(step / 16) % 4];
    // 0: pad + lead, 1: + kick and hats, 2: + bass, 3: + claps and chord stabs, 4: + lead an octave up
    const layers = Math.min(this.section, 4);

    if (s === 0) this.pad(chord.notes, t);

    const tone = ARPS[this.section % ARPS.length][s];
    if (tone >= 0) this.lead(chord.notes[tone] + 12, t, layers >= 4 && s % 4 === 2 ? 12 : 0);

    if (layers >= 1) {
      if (s % 4 === 0) this.kick(t); // four on the floor
      if (s % 4 === 2) this.hat(t, 0.13, 0.09); // open hat on the off-beat
      else if (s % 2 === 1) this.hat(t, 0.05, 0.03);
    }
    if (layers >= 2 && s % 4 === 2) this.bass(chord.bass + (s === 14 ? 12 : 0), t); // bouncing off-beat bass
    if (layers >= 3) {
      if (s === 4 || s === 12) this.clap(t);
      if (STABS[s]) this.stab(chord.notes, t);
    }
  }

  /* ---------- instruments ---------- */

  private env(t: number, peak: number, attack: number, decay: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.master);
    return g;
  }

  private osc(type: OscillatorType, freq: number, t: number, len: number, out: AudioNode) {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.connect(out);
    o.start(t);
    o.stop(t + len);
    return o;
  }

  private lead(midi: number, t: number, up: number) {
    const f = this.ctx!.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 3800;
    const g = this.env(t, 0.085, 0.004, 0.2);
    f.connect(g);
    g.connect(this.echo);
    this.osc("square", hz(midi + up), t, 0.24, f);
    this.osc("triangle", hz(midi + up + 12), t, 0.24, f);
  }

  private pad(notes: number[], t: number) {
    const len = STEP * 16;
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.04, t + 0.2);
    g.gain.setValueAtTime(0.04, t + len - 0.25);
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    const f = this.ctx!.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 1900;
    f.connect(g).connect(this.master);
    for (const n of notes) {
      this.osc("sawtooth", hz(n), t, len, f).detune.value = -7;
      this.osc("sawtooth", hz(n), t, len, f).detune.value = 7;
    }
  }

  private stab(notes: number[], t: number) {
    const f = this.ctx!.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(700, t + 0.18);
    f.connect(this.env(t, 0.06, 0.003, 0.2));
    for (const n of notes) this.osc("sawtooth", hz(n), t, 0.22, f);
  }

  private bass(midi: number, t: number) {
    this.osc("triangle", hz(midi - 12), t, 0.2, this.env(t, 0.34, 0.005, 0.17));
  }

  private kick(t: number) {
    const o = this.osc("sine", 150, t, 0.25, this.env(t, 0.8, 0.002, 0.22));
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  }

  private noiseHit(t: number, type: BiquadFilterType, freq: number, peak: number, decay: number) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    src.connect(f).connect(this.env(t, peak, 0.001, decay));
    src.start(t);
    src.stop(t + decay + 0.05);
  }

  private hat(t: number, peak: number, decay: number) {
    this.noiseHit(t, "highpass", 7500, peak, decay);
  }

  private clap(t: number) {
    this.noiseHit(t, "bandpass", 1500, 0.28, 0.12);
    this.noiseHit(t + 0.012, "bandpass", 1500, 0.2, 0.1);
  }

  /** A quick rising run when the slide changes. */
  private fill() {
    const t = this.ctx!.currentTime + 0.01;
    [74, 76, 78, 81, 86].forEach((n, k) => this.lead(n + 12, t + k * 0.045, 0));
    this.noiseHit(t, "highpass", 5000, 0.12, 0.18);
  }
}
