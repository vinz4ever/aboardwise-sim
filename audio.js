class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration = 0.08, type = "sine", gainVal = 0.06, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  updateEngineHum(active, speedMs = 0) {
    if (!active || !this.enabled) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
      return;
    }
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (!this.engineOsc) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      filter.type = "lowpass";
      filter.frequency.value = 180;
      gain.gain.value = 0.0001;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = gain;
    }
    const rpmFreq = 46 + Math.min(95, Math.abs(speedMs) * 5.2);
    const vol = 0.015 + Math.min(0.022, Math.abs(speedMs) * 0.0014);
    this.engineOsc.frequency.setTargetAtTime(rpmFreq, ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.08);
  }

  horn() {
    this.tone(415, 0.14, "sawtooth", 0.045, 0);
    this.tone(523, 0.14, "sawtooth", 0.04, 0);
    this.tone(415, 0.22, "sawtooth", 0.045, 0.18);
    this.tone(523, 0.22, "sawtooth", 0.04, 0.18);
  }

  kettle() {
    this.tone(640, 0.12, "sine", 0.04, 0);
    this.tone(860, 0.18, "sine", 0.045, 0.10);
  }

  milestone() {
    this.tone(523, 0.10, "triangle", 0.055, 0);
    this.tone(659, 0.10, "triangle", 0.055, 0.09);
    this.tone(784, 0.22, "triangle", 0.06, 0.18);
  }

  click() {
    this.tone(520, 0.04, "triangle", 0.04);
  }

  scanBeep() {
    this.tone(1320, 0.07, "square", 0.035);
  }

  cashRegister() {
    this.tone(880, 0.08, "triangle", 0.05, 0);
    this.tone(1318, 0.14, "triangle", 0.055, 0.07);
  }

  pumpTick() {
    this.tone(210, 0.025, "square", 0.025);
  }

  shipHorn() {
    this.tone(130, 0.65, "sawtooth", 0.04, 0);
    this.tone(164, 0.65, "sawtooth", 0.03, 0.03);
  }

  alert() {
    this.tone(330, 0.11, "sawtooth", 0.04, 0);
    this.tone(240, 0.16, "sawtooth", 0.04, 0.12);
  }
}

export const sfx = new SoundEngine();
