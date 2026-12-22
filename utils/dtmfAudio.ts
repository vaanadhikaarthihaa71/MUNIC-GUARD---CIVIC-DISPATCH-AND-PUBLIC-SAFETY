// Web Audio API DTMF (Dual-Tone Multi-Frequency) generator for Button Phone / IVRS simulation

class DTMFAudioService {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  // DTMF Frequency matrix (Row Hz, Col Hz)
  private readonly frequencies: Record<string, [number, number]> = {
    '1': [697, 1209],
    '2': [697, 1336],
    '3': [697, 1477],
    '4': [770, 1209],
    '5': [770, 1336],
    '6': [770, 1477],
    '7': [852, 1209],
    '8': [852, 1336],
    '9': [852, 1477],
    '*': [941, 1209],
    '0': [941, 1336],
    '#': [941, 1477],
  };

  public playTone(key: string, durationMs: number = 180): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const freqs = this.frequencies[key];
    if (!freqs) return;

    try {
      const [f1, f2] = freqs;
      const now = ctx.currentTime;
      const durationSec = durationMs / 1000;

      // Master gain for click-free envelope
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0, now);
      masterGain.gain.linearRampToValueAtTime(0.2, now + 0.01);
      masterGain.gain.setValueAtTime(0.2, now + durationSec - 0.02);
      masterGain.gain.linearRampToValueAtTime(0, now + durationSec);
      masterGain.connect(ctx.destination);

      // Low frequency oscillator
      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(f1, now);
      osc1.connect(masterGain);

      // High frequency oscillator
      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(f2, now);
      osc2.connect(masterGain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + durationSec);
      osc2.stop(now + durationSec);
    } catch (e) {
      console.warn('Audio tone error', e);
    }
  }

  public playRingTone(durationMs: number = 1200): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const durationSec = durationMs / 1000;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.05);
      gain.gain.setValueAtTime(0.15, now + durationSec - 0.05);
      gain.gain.linearRampToValueAtTime(0, now + durationSec);
      gain.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(440, now); // Standard US/UK/India telephone ring frequency
      osc1.connect(gain);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(480, now);
      osc2.connect(gain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + durationSec);
      osc2.stop(now + durationSec);
    } catch (e) {}
  }

  public playBeep(frequency: number = 950, durationMs: number = 250): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const durationSec = durationMs / 1000;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0, now + durationSec);
      gain.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, now);
      osc.connect(gain);

      osc.start(now);
      osc.stop(now + durationSec);
    } catch (e) {}
  }

  public playSuccessChime(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.08;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
        gain.connect(ctx.destination);

        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        osc.connect(gain);

        osc.start(start);
        osc.stop(start + 0.25);
      });
    } catch (e) {}
  }
}

export const dtmfAudio = new DTMFAudioService();
