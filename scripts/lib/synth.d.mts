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
  strings(o: {
    from: number;
    to: number;
    notes: string[];
    gain: number;
    attack?: number;
    release?: number;
    wet?: number;
    players?: number;
    cutoff?: number;
    seed?: number;
  }): void;
  spiccato(
    o: {
      at: number;
      note: string;
      gain: number;
      length?: number;
      wet?: number;
    } & Pan,
  ): void;
  horn(
    o: {
      from: number;
      to: number;
      note: string;
      gain: number;
      attack?: number;
      release?: number;
      wet?: number;
    } & Pan,
  ): void;
  timpani(o: {
    at: number;
    note: string;
    gain: number;
    decay?: number;
    wet?: number;
    seed?: number;
  }): void;
  ney(
    o: {
      from: number;
      to: number;
      note: string;
      gain: number;
      wet?: number;
      seed?: number;
    } & Pan,
  ): void;
  zurna(
    o: {
      from: number;
      to: number;
      note: string;
      gain: number;
      wet?: number;
    } & Pan,
  ): void;
  davul(
    o: {
      at: number;
      gain: number;
      stroke?: "dum" | "tek";
      wet?: number;
      seed?: number;
    } & Pan,
  ): void;
  kos(o: { at: number; note: string; gain: number; seed?: number }): void;
  zil(
    o: {
      at: number;
      gain: number;
      decay?: number;
      wet?: number;
      seed?: number;
    } & Pan,
  ): void;
  ferryHorn(
    o: { at: number; length?: number; gain: number; wet?: number } & Pan,
  ): void;
  water(
    o: {
      from: number;
      to: number;
      gain: number;
      wet?: number;
      seed?: number;
    } & Pan,
  ): void;
  hooves(o: {
    from: number;
    to: number;
    gain: number;
    panFrom?: number;
    panTo?: number;
    seed?: number;
  }): void;
  crowd(o: {
    from: number;
    to: number;
    gain: number;
    wet?: number;
    seed?: number;
  }): void;
  tramBell(o: { at: number; gain: number } & Pan): void;
  notify(o: { at: number; gain: number } & Pan): void;
  monitor(
    o: { from: number; to: number; gain: number; every?: number } & Pan,
  ): void;
  machine(o: {
    from: number;
    to: number;
    gain: number;
    seed?: number;
    every?: number;
  }): void;
  steps(o: {
    from: number;
    to: number;
    gain: number;
    panFrom?: number;
    panTo?: number;
    seed?: number;
    every?: number;
  }): void;
  train(o: {
    from: number;
    to: number;
    gain: number;
    panFrom?: number;
    panTo?: number;
    seed?: number;
  }): void;
  buzz(o: { at: number; gain: number; bursts?: number; pan?: number }): void;
  keys(o: {
    from: number;
    to: number;
    gain: number;
    seed?: number;
    rate?: number;
    pan?: number;
  }): void;
  drawer(o: { at: number; gain: number; length?: number; pan?: number }): void;
  lights(o: { at: number; gain: number; pan?: number }): void;
  room(o: { from: number; to: number; gain: number; seed?: number }): void;
  jingle(o: { at: number; gain: number; pan?: number }): void;
  write(
    file: string,
    o?: { gain?: number; fadeOut?: number; reverbMix?: number },
  ): void;
};
