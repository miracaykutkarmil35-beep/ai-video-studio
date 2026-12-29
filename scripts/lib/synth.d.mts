/** Types for the software synthesizer in synth.mjs. */
type Pan = { pan?: number };
export const SR: number;
export function createSynth(options: { duration: number }): {
  pad(o: {
    from: number;
    to: number;
    notes: string[];
    gain: number;
    attack?: number;
    release?: number;
    wet?: number;
  }): void;
  pluck(
    o: {
      at: number;
      notes: string[];
      gain: number;
      decay?: number;
      wet?: number;
    } & Pan,
  ): void;
  thump(o: {
    at: number;
    from: number;
    to: number;
    decay: number;
    gain: number;
    wet?: number;
  }): void;
  heartbeat(at: number, gain: number): void;
  whoosh(o: {
    from: number;
    to: number;
    fromHz: number;
    toHz: number;
    gain: number;
    panFrom?: number;
    panTo?: number;
    peak?: number;
    wet?: number;
    seed?: number;
  }): void;
  tick(at: number, gain: number, seed: number): void;
  impact(o: { at: number; gain: number; tail?: number; seed?: number }): void;
  clock(o: { at: number; gain: number; pitch?: number } & Pan): void;
  bell(
    o: {
      at: number;
      note: string;
      gain: number;
      decay?: number;
      wet?: number;
    } & Pan,
  ): void;
  write(
    file: string,
    o?: { gain?: number; fadeOut?: number; reverbMix?: number },
  ): void;
};
