type AudioContextConstructor = typeof AudioContext;

export class SfxManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;
  private thunderNoiseBuffer: AudioBuffer | null = null;

  private getContext(): AudioContext | null {
    if (this.muted) return null;

    if (!this.ctx) {
      const AudioCtx: AudioContextConstructor | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: AudioContextConstructor })
          .webkitAudioContext;

      if (!AudioCtx) return null;

      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }

    const length = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private getThunderNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (
      this.thunderNoiseBuffer &&
      this.thunderNoiseBuffer.sampleRate === ctx.sampleRate
    ) {
      return this.thunderNoiseBuffer;
    }

    const length = Math.floor(ctx.sampleRate * 2.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Slightly smoothed brown-ish rumble noise for realistic thunder
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 3.2;
    }
    this.thunderNoiseBuffer = buffer;
    return buffer;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  playJump(jumpNumber: number) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const isDouble = jumpNumber >= 2;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = isDouble ? "triangle" : "sine";
    const startFreq = isDouble ? 360 : 210;
    const endFreq = isDouble ? 820 : 520;
    const duration = isDouble ? 0.14 : 0.12;

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);

    if (isDouble) {
      const harmonic = ctx.createOscillator();
      const harmGain = ctx.createGain();
      harmonic.type = "sine";
      harmonic.frequency.setValueAtTime(540, now + 0.02);
      harmonic.frequency.exponentialRampToValueAtTime(1080, now + 0.14);

      harmGain.gain.setValueAtTime(0.001, now + 0.02);
      harmGain.gain.linearRampToValueAtTime(0.08, now + 0.035);
      harmGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      harmonic.connect(harmGain);
      harmGain.connect(ctx.destination);

      harmonic.start(now + 0.02);
      harmonic.stop(now + 0.15);
    }
  }

  playFastFall() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.1);
  }

  playLand(heavy: boolean) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = heavy ? 0.12 : 0.075;

    // Low thud
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(heavy ? 130 : 105, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + duration);

    oscGain.gain.setValueAtTime(heavy ? 0.2 : 0.1, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);

    // Soft filtered dust noise
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(heavy ? 900 : 600, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(heavy ? 0.11 : 0.05, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.01);
  }

  playScore() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.035);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playMilestone() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.17);
    });
  }

  playNewRecord() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.07;
      const duration = idx === notes.length - 1 ? 0.28 : 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.01);
    });
  }

  playHit() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Punchy low drop
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);

    oscGain.gain.setValueAtTime(0.2, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    // Impact crunch
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(650, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.22, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.2);
  }

  playClick() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playThunder(intensity = 0.6) {
    const ctx = this.getContext();
    if (!ctx) return;

    const clamped = Math.max(0.15, Math.min(1, intensity));
    const delay = 0.1 + (1 - clamped) * 0.25;
    const start = ctx.currentTime + delay;
    const duration = 1.1 + clamped * 0.9;

    // Deep rolling thunder rumble
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.getThunderNoiseBuffer(ctx);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(160 + clamped * 120, start);
    lowpass.frequency.exponentialRampToValueAtTime(52, start + duration);

    const rumbleGain = ctx.createGain();
    const peakVol = 0.07 + clamped * 0.13;
    rumbleGain.gain.setValueAtTime(0.001, start);
    rumbleGain.gain.linearRampToValueAtTime(peakVol, start + 0.08);
    rumbleGain.gain.exponentialRampToValueAtTime(
      peakVol * 0.45,
      start + duration * 0.42
    );
    rumbleGain.gain.linearRampToValueAtTime(
      peakVol * 0.62,
      start + duration * 0.56
    );
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    rumble.connect(lowpass);
    lowpass.connect(rumbleGain);
    rumbleGain.connect(ctx.destination);
    rumble.start(start);
    rumble.stop(start + duration + 0.05);

    // Subtle crisp crack for stronger lightning strikes
    if (clamped >= 0.55) {
      const crack = ctx.createBufferSource();
      crack.buffer = this.getNoiseBuffer(ctx);

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.setValueAtTime(420, start);
      bandpass.frequency.exponentialRampToValueAtTime(110, start + 0.22);

      const crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(0.001, start);
      crackGain.gain.linearRampToValueAtTime(0.06 * clamped, start + 0.015);
      crackGain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);

      crack.connect(bandpass);
      bandpass.connect(crackGain);
      crackGain.connect(ctx.destination);
      crack.start(start);
      crack.stop(start + 0.26);
    }
  }
}
