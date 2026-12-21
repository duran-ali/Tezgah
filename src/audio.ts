/** Small synthesised workshop sounds; no audio files. */
export class Sound {
  enabled = true;
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private side = false;

  /** Must be called from a user gesture the first time. */
  wake() {
    try {
      this.ctx ??= new AudioContext();
      void this.ctx.resume();
      if (!this.noise) {
        const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.1, this.ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.noise = b;
      }
    } catch { this.ctx = null; }
  }
  private burst(freq: number, q: number, gain: number, len: number, at = 0) {
    const c = this.ctx;
    if (!c || !this.noise || !this.enabled || c.state !== 'running' || document.hidden) return;
    const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(c.destination); s.start(t, Math.random() * 0.03, len + 0.01);
  }
  /** Unlock, impulse and drop are three separate knocks within ~10 ms. */
  tick() { this.side = !this.side; const k = this.side ? 1 : 0.88; this.burst(4200 * k, 5, 0.1, 0.012); this.burst(5600 * k, 6, 0.07, 0.01, 0.005); this.burst(3300 * k, 4, 0.22, 0.026, 0.011); }
  click() { this.burst(3000, 3, 0.16, 0.018); this.burst(1700, 4, 0.12, 0.03, 0.004); }
  seat() { this.burst(900, 2, 0.35, 0.05); this.burst(2600, 6, 0.1, 0.06, 0.004); }
  screw() { for (let i = 0; i < 4; i++) this.burst(2200 + i * 180, 8, 0.05, 0.03, 0.12 + i * 0.09); }
  refuse() { this.burst(260, 3, 0.4, 0.09); }
}
