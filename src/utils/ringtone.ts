class RingtoneController {
  private ctx: AudioContext | null = null;
  private intervalId: number | null = null;
  private ringing = false;
  private unlocked = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlockAudio(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.02);
      this.unlocked = true;
      return true;
    } catch {
      return false;
    }
  }

  public isAudioUnlocked(): boolean {
    return this.unlocked || (this.ctx?.state === 'running');
  }

  private playDualRingBurst() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    const triggerTone = (startOffset: number, freqA: number, freqB: number, dur: number) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freqA, now + startOffset);
      osc2.frequency.setValueAtTime(freqB, now + startOffset);

      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.24, now + startOffset + 0.04);
      gain.gain.setValueAtTime(0.24, now + startOffset + dur - 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now + startOffset);
      osc2.start(now + startOffset);
      osc1.stop(now + startOffset + dur + 0.02);
      osc2.stop(now + startOffset + dur + 0.02);
    };

    // Classic Indonesian phone double-ring chime pattern
    triggerTone(0.0, 880, 1100, 0.32);
    triggerTone(0.4, 880, 1100, 0.32);
    triggerTone(0.85, 1046.5, 1318.5, 0.38);

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([240, 120, 240, 120, 320]);
      } catch {
        // Ignore vibrate permission restriction
      }
    }
  }

  public startRinging(): void {
    if (this.ringing) return;
    this.ringing = true;
    this.playDualRingBurst();
    if (typeof window !== 'undefined') {
      this.intervalId = window.setInterval(() => {
        if (this.ringing) {
          this.playDualRingBurst();
        }
      }, 2600);
    }
  }

  public stopRinging(): void {
    this.ringing = false;
    if (this.intervalId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(0);
      } catch {
        // Ignore
      }
    }
  }

  public isRinging(): boolean {
    return this.ringing;
  }
}

export const ringtoneController = new RingtoneController();
