import type {SoundEffectId} from '../types/atlas';

class OfflineAmbientPlayer {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private activeSource: AudioNode | null = null;
  private intervalId: number | null = null;

  private ensureContext(): AudioContext | null {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public stop() {
    if (this.intervalId) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.activeSource) {
      try {
        if (
          'stop' in this.activeSource &&
          typeof (this.activeSource as AudioScheduledSourceNode).stop === 'function'
        ) {
          (this.activeSource as AudioScheduledSourceNode).stop();
        }
        this.activeSource.disconnect();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }
  }

  public stopAll() {
    this.stop();
  }

  public startSFX(sfx: SoundEffectId, volume: number) {
    this.stop();
    if (sfx === 'none' || volume <= 0.01) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const gain = ctx.createGain();
      gain.gain.value = Math.min(0.35, volume * 0.35);
      gain.connect(ctx.destination);
      this.gainNode = gain;

      if (sfx === 'rain' || sfx === 'wind' || sfx === 'night') {
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.04 * white) / 1.04;
          data[i] = lastOut * (sfx === 'rain' ? 2.2 : sfx === 'wind' ? 1.6 : 0.8);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = sfx === 'rain' ? 'bandpass' : 'lowpass';
        filter.frequency.value = sfx === 'rain' ? 1100 : sfx === 'wind' ? 420 : 280;

        noise.connect(filter);
        filter.connect(gain);
        noise.start();
        this.activeSource = noise;
      } else {
        const playNote = () => {
          if (!this.ctx || !this.gainNode) return;
          const osc = this.ctx.createOscillator();
          const noteGain = this.ctx.createGain();
          const freqs = sfx === 'chime' ? [528, 660, 792, 1056] : [1320, 1584, 1760];
          osc.frequency.value = freqs[Math.floor(Math.random() * freqs.length)];
          osc.type = 'sine';
          const now = this.ctx.currentTime;
          noteGain.gain.setValueAtTime(0.001, now);
          noteGain.gain.exponentialRampToValueAtTime(0.18, now + 0.08);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
          osc.connect(noteGain);
          noteGain.connect(this.gainNode);
          osc.start(now);
          osc.stop(now + 1.45);
        };
        playNote();
        this.intervalId = window.setInterval(playNote, sfx === 'chime' ? 2600 : 1900);
      }
    } catch {
      // AudioContext blocked or unavailable
    }
  }
}

export const ambientAudioEngine = new OfflineAmbientPlayer();
