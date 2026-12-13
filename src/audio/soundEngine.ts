import { Howl, Howler } from 'howler';

export type SoundEffectId =
  | 'click'
  | 'shuffle'
  | 'deal'
  | 'draw'
  | 'play'
  | 'invalid'
  | 'turn'
  | 'skip'
  | 'reverse'
  | 'draw_two'
  | 'draw_four'
  | 'wild'
  | 'uno'
  | 'uno_penalty'
  | 'challenge_success'
  | 'challenge_fail'
  | 'victory'
  | 'defeat'
  | 'countdown'
  | 'achievement';

interface ToneSegment {
  freq: number;
  endFreq?: number;
  durationSec: number;
  gain: number;
  wave?: 'sine' | 'triangle' | 'square';
}

const SOUND_RECIPES: Record<SoundEffectId, ToneSegment[]> = {
  click: [{ freq: 620, endFreq: 780, durationSec: 0.045, gain: 0.18, wave: 'sine' }],
  shuffle: [
    { freq: 240, endFreq: 320, durationSec: 0.06, gain: 0.14, wave: 'triangle' },
    { freq: 310, endFreq: 420, durationSec: 0.06, gain: 0.14, wave: 'triangle' },
    { freq: 280, endFreq: 360, durationSec: 0.06, gain: 0.12, wave: 'triangle' },
  ],
  deal: [{ freq: 420, endFreq: 540, durationSec: 0.055, gain: 0.16, wave: 'triangle' }],
  draw: [{ freq: 340, endFreq: 490, durationSec: 0.08, gain: 0.2, wave: 'sine' }],
  play: [{ freq: 520, endFreq: 690, durationSec: 0.08, gain: 0.22, wave: 'triangle' }],
  invalid: [
    { freq: 210, endFreq: 160, durationSec: 0.1, gain: 0.22, wave: 'square' },
    { freq: 160, endFreq: 130, durationSec: 0.1, gain: 0.2, wave: 'square' },
  ],
  turn: [{ freq: 587, endFreq: 740, durationSec: 0.09, gain: 0.16, wave: 'sine' }],
  skip: [
    { freq: 520, endFreq: 300, durationSec: 0.12, gain: 0.22, wave: 'triangle' },
    { freq: 300, endFreq: 220, durationSec: 0.09, gain: 0.18, wave: 'triangle' },
  ],
  reverse: [
    { freq: 380, endFreq: 620, durationSec: 0.09, gain: 0.2, wave: 'sine' },
    { freq: 620, endFreq: 380, durationSec: 0.09, gain: 0.2, wave: 'sine' },
  ],
  draw_two: [
    { freq: 440, durationSec: 0.07, gain: 0.22, wave: 'triangle' },
    { freq: 330, durationSec: 0.11, gain: 0.22, wave: 'triangle' },
  ],
  draw_four: [
    { freq: 392, durationSec: 0.07, gain: 0.22, wave: 'triangle' },
    { freq: 311, durationSec: 0.07, gain: 0.22, wave: 'triangle' },
    { freq: 261, durationSec: 0.14, gain: 0.24, wave: 'triangle' },
  ],
  wild: [
    { freq: 440, endFreq: 660, durationSec: 0.1, gain: 0.2, wave: 'sine' },
    { freq: 660, endFreq: 880, durationSec: 0.12, gain: 0.2, wave: 'sine' },
  ],
  uno: [
    { freq: 587, durationSec: 0.09, gain: 0.28, wave: 'triangle' },
    { freq: 880, durationSec: 0.18, gain: 0.3, wave: 'triangle' },
  ],
  uno_penalty: [
    { freq: 300, endFreq: 180, durationSec: 0.14, gain: 0.24, wave: 'square' },
    { freq: 220, endFreq: 140, durationSec: 0.18, gain: 0.22, wave: 'square' },
  ],
  challenge_success: [
    { freq: 523, durationSec: 0.08, gain: 0.24, wave: 'sine' },
    { freq: 659, durationSec: 0.08, gain: 0.24, wave: 'sine' },
    { freq: 784, durationSec: 0.16, gain: 0.26, wave: 'sine' },
  ],
  challenge_fail: [
    { freq: 330, durationSec: 0.1, gain: 0.22, wave: 'triangle' },
    { freq: 247, durationSec: 0.2, gain: 0.22, wave: 'triangle' },
  ],
  victory: [
    { freq: 523, durationSec: 0.1, gain: 0.25, wave: 'triangle' },
    { freq: 659, durationSec: 0.1, gain: 0.25, wave: 'triangle' },
    { freq: 784, durationSec: 0.1, gain: 0.25, wave: 'triangle' },
    { freq: 1046, durationSec: 0.25, gain: 0.28, wave: 'triangle' },
  ],
  defeat: [
    { freq: 392, durationSec: 0.14, gain: 0.22, wave: 'sine' },
    { freq: 349, durationSec: 0.14, gain: 0.22, wave: 'sine' },
    { freq: 294, durationSec: 0.25, gain: 0.22, wave: 'sine' },
  ],
  countdown: [{ freq: 880, durationSec: 0.055, gain: 0.18, wave: 'sine' }],
  achievement: [
    { freq: 659, durationSec: 0.08, gain: 0.22, wave: 'sine' },
    { freq: 880, durationSec: 0.08, gain: 0.22, wave: 'sine' },
    { freq: 1174, durationSec: 0.2, gain: 0.24, wave: 'sine' },
  ],
};

function encodeWavDataUri(segments: ToneSegment[], sampleRate = 22050): string {
  const totalSamples = segments.reduce(
    (sum, s) => sum + Math.floor(s.durationSec * sampleRate),
    0
  );
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples * 2, true);

  let sampleOffset = 44;
  for (const seg of segments) {
    const count = Math.floor(seg.durationSec * sampleRate);
    let phase = 0;
    for (let i = 0; i < count; i++) {
      const progress = i / Math.max(1, count - 1);
      const freq =
        seg.endFreq !== undefined
          ? seg.freq + (seg.endFreq - seg.freq) * progress
          : seg.freq;
      phase += (2 * Math.PI * freq) / sampleRate;
      const env = Math.min(1, i / 120) * Math.min(1, (count - i) / 220);

      let raw = Math.sin(phase);
      if (seg.wave === 'triangle') {
        raw = (2 / Math.PI) * Math.asin(Math.sin(phase));
      } else if (seg.wave === 'square') {
        raw = Math.sin(phase) >= 0 ? 0.65 : -0.65;
      }

      const pcm = Math.max(-1, Math.min(1, raw * seg.gain * env));
      view.setInt16(sampleOffset, Math.round(pcm * 32767), true);
      sampleOffset += 2;
    }
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

class SoundEngine {
  private howls = new Map<SoundEffectId, Howl>();
  private musicHowl: Howl | null = null;
  private initialized = false;
  private masterVolume = 0.8;
  private musicVolume = 0.25;
  private effectsVolume = 0.85;
  private muted = false;
  private vibrationEnabled = true;

  unlock(): void {
    if (this.initialized) return;
    this.initialized = true;
    try {
      Howler.volume(this.muted ? 0 : this.masterVolume);
    } catch {
      // Ignore in non-audio environments
    }
  }

  configure(opts: {
    masterVolume: number;
    musicVolume: number;
    effectsVolume: number;
    muted: boolean;
    vibration: boolean;
  }): void {
    this.masterVolume = opts.masterVolume;
    this.musicVolume = opts.musicVolume;
    this.effectsVolume = opts.effectsVolume;
    this.muted = opts.muted;
    this.vibrationEnabled = opts.vibration;

    try {
      Howler.mute(opts.muted);
      Howler.volume(opts.masterVolume);
      if (this.musicHowl) {
        this.musicHowl.volume(opts.musicVolume);
      }
    } catch {
      // Ignore audio errors
    }
  }

  private getOrCreateHowl(id: SoundEffectId): Howl | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    const existing = this.howls.get(id);
    if (existing) return existing;

    try {
      const uri = encodeWavDataUri(SOUND_RECIPES[id]);
      const howl = new Howl({
        src: [uri],
        format: ['wav'],
        volume: this.effectsVolume,
      });
      this.howls.set(id, howl);
      return howl;
    } catch {
      return null;
    }
  }

  play(id: SoundEffectId): void {
    if (this.muted || this.masterVolume <= 0 || this.effectsVolume <= 0) return;
    this.unlock();
    const howl = this.getOrCreateHowl(id);
    if (!howl) return;
    try {
      howl.volume(this.effectsVolume);
      howl.play();
    } catch {
      // Gracefully ignore browser autoplay or missing codec issues
    }
  }

  toggleAmbientMusic(enable: boolean): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    if (!enable || this.muted || this.musicVolume <= 0) {
      this.musicHowl?.stop();
      return;
    }
    this.unlock();
    try {
      if (!this.musicHowl) {
        const padUri = encodeWavDataUri([
          { freq: 220, durationSec: 1.5, gain: 0.06, wave: 'sine' },
          { freq: 261.6, durationSec: 1.5, gain: 0.06, wave: 'sine' },
          { freq: 293.6, durationSec: 1.5, gain: 0.06, wave: 'sine' },
          { freq: 261.6, durationSec: 1.5, gain: 0.06, wave: 'sine' },
        ]);
        this.musicHowl = new Howl({
          src: [padUri],
          format: ['wav'],
          loop: true,
          volume: this.musicVolume,
        });
      }
      if (!this.musicHowl.playing()) {
        this.musicHowl.volume(this.musicVolume);
        this.musicHowl.play();
      }
    } catch {
      // Ignore
    }
  }

  vibrate(pattern: number | number[] = 20): void {
    if (!this.vibrationEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore unsupported vibration
    }
  }

  dispose(): void {
    for (const howl of this.howls.values()) {
      howl.unload();
    }
    this.howls.clear();
    this.musicHowl?.unload();
    this.musicHowl = null;
  }
}

export const soundEngine = new SoundEngine();
