/**
 * An episode, as data.
 *
 * The writer (a person, or the scheduled script generator) describes an
 * episode in this vocabulary and nothing else: which set, who is in the
 * shot and what they do, where the camera is, what the phone shows, what
 * the narrator says. The engine turns it into 3D; it never needs new code
 * for a new episode as long as the episode uses library sets, characters
 * and actions.
 *
 * Times in a source plan may be cues bound to the narration:
 *   "@n03"        the moment line n03 starts
 *   "@n03.end"    the moment it ends
 *   "@n03+0.4"    0.4 s after it starts
 * `scripts/dizi/conform.ts` turns cues into seconds once the narration's
 * real timing is known. Picture follows sound, never the reverse.
 */

export type Vec3 = readonly [number, number, number];
export type Cue = number | string;

/**
 * A point on the stage:
 *   [x, y, z]                 a fixed position
 *   "anchor:monitor"          a named point of the set
 *   "emre.bas"                an actor's head (between the eyes)
 *   "emre.gogus"              an actor's chest
 *   "emre.el-sag" / "el-sol"  an actor's palm
 *   "prop:telefon"            a prop, wherever it currently is
 * optionally shifted: { ref: "emre.bas", add: [0, 0.1, 0] }
 */
export type Point =
  | Vec3
  | string
  | { readonly ref: string; readonly add: Vec3 };

export type NarrationLine = {
  readonly id: string;
  /** What appears in the subtitles. */
  readonly text: string;
  /** What the voice reads, when spelling and pronunciation differ. */
  readonly spoken?: string;
  /** Silence after the line, in seconds. */
  readonly gap?: number;
  /** Words to emphasise in the subtitles. */
  readonly emphasis?: readonly string[];
};

export type WordTiming = { readonly word: string; readonly start: number; readonly end: number };

export type TimedLine = NarrationLine & {
  readonly start: number;
  readonly end: number;
  readonly words: readonly WordTiming[];
};

export type Hand =
  /** Whatever the base pose does with it (lap, side). */
  | "serbest"
  /** Typing on the keyboard in front of the seat. */
  | "klavye"
  /** Resting flat on the desk. */
  | "masa"
  /** Holding a phone up to read. */
  | "telefon"
  /** Holding a phone and typing on it with the thumb. */
  | "telefon-yaz"
  /** Holding a small object up to look at it. */
  | "goster"
  /** Fingertips at a point: a handle, an object on a desk. */
  | { readonly uzan: Point; readonly avuc?: "asagi" | "yukari" | "ice" };

export type Base =
  | { readonly tur: "otur"; readonly koltuk: string; readonly egil?: number }
  | { readonly tur: "ayakta"; readonly isaret: string; readonly agirlik?: number };

export type Expression =
  | "notr"
  | "odakli"
  | "saskin"
  | "endiseli"
  | "gergin"
  | "dusunceli"
  | "gulumseme";

export type ActorKey = {
  /** When the pose is reached, in seconds from the start of the shot. */
  readonly t: number;
  /** How long the move into it takes (default 0.6 s). */
  readonly sure?: number;
  readonly durus: Base;
  readonly sol?: Hand;
  readonly sag?: Hand;
  /** What the eyes are on, and how much the head follows (0..1). */
  readonly bak?: Point;
  readonly basPayi?: number;
  readonly yuz?: Expression;
  /** Extra turn of the upper body, radians: [yaw, pitch, roll]. */
  readonly govde?: Vec3;
};

export type ActorShot = {
  readonly id: string;
  readonly keys: readonly ActorKey[];
};

export type CameraKey = {
  /** Seconds from the start of the shot. */
  readonly t: number;
  readonly pos: Point;
  readonly at: Point;
  /** Vertical field of view in degrees. */
  readonly fov: number;
};

export type Track = readonly (readonly [number, number])[];

export type Shot = {
  readonly id: string;
  /** What the shot is for, in the writer's words; not shown. */
  readonly not?: string;
  readonly set: string;
  readonly start: Cue;
  readonly camera: {
    readonly keys: readonly CameraKey[];
    /** Hand-held sway, 0 (locked off) to 1. */
    readonly sallanti?: number;
  };
  readonly actors: readonly ActorShot[];
  /** Set state over the shot: name -> [[t, value], ...]. */
  readonly durum?: Record<string, Track>;
  /** Where each prop is: a rest of the set, or "<actor>.sag" / ".sol". */
  readonly props?: Record<string, readonly { readonly t: number; readonly yer: string }[]>;
  /** What the phone's screen shows during this shot. */
  readonly ekran?: "kapali" | "kilit" | "sohbet";
};

export type PhoneThread = {
  readonly sender: string;
  readonly clock: string;
  readonly messages: readonly { readonly from: "me" | "them"; readonly text: string; readonly at: Cue }[];
  readonly typing?: readonly (readonly [Cue, Cue])[];
  readonly draft?: readonly { readonly from: Cue; readonly to: Cue; readonly text: string }[];
};

export type SoundName =
  | "bildirim"
  | "titresim"
  | "klavye"
  | "cekmece"
  | "anahtar"
  | "isik"
  | "kalp"
  | "vurus"
  | "adim";

export type SoundCue = {
  readonly at: Cue;
  /** Name of a sound in the studio's own library (scripts/dizi/ses.ts). */
  readonly ses: SoundName;
  /** Length in seconds, for sounds that last (typing, heartbeat, steps). */
  readonly sure?: number;
  readonly seviye?: number;
};

/** The mood of the music; the score is written from it (scripts/dizi/ses.ts). */
export type Mood = "gerilim" | "huzun" | "sicak" | "umut";

export type EpisodePlan = {
  readonly id: string;
  readonly dizi: string;
  readonly bolum: number;
  readonly baslik: string;
  readonly fps: 30;
  /** Total length in seconds. */
  readonly sure: Cue;
  readonly cast: readonly { readonly id: string; readonly karakter: string }[];
  readonly anlatim: readonly NarrationLine[];
  readonly telefon?: PhoneThread;
  /** Text on labelled props, e.g. { "anahtar": "D-14" }. */
  readonly etiketler?: Record<string, string>;
  readonly shots: readonly Shot[];
  readonly muzik?: { readonly ruh: Mood; readonly doruk?: Cue };
  readonly sesler?: readonly SoundCue[];
  /** Text shown over the last seconds. */
  readonly kapanis?: { readonly at: Cue; readonly metin: string };
  readonly kapak: { readonly at: Cue; readonly baslik: string; readonly ust?: string };
  readonly aciklama: string;
};

/** A plan whose cues have all been turned into seconds. */
export type ConformedPlan = Omit<
  EpisodePlan,
  "anlatim" | "shots" | "kapak" | "kapanis" | "sesler" | "muzik" | "sure"
> & {
  readonly anlatim: readonly TimedLine[];
  readonly shots: readonly (Omit<Shot, "start"> & { readonly start: number })[];
  readonly kapak: Omit<EpisodePlan["kapak"], "at"> & { readonly at: number };
  readonly kapanis?: { readonly at: number; readonly metin: string };
  readonly sesler?: readonly (Omit<SoundCue, "at"> & { readonly at: number })[];
  readonly muzik?: { readonly ruh: Mood; readonly doruk?: number };
  /** Where the timing came from. */
  readonly zamanlama: "tahmini" | "olculen";
  readonly sure: number;
};
