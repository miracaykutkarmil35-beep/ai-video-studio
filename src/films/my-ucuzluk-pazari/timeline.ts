/**
 * M&Y Ucuzluk Pazarı advert: one clock for picture, type and sound.
 *
 * The narration is a recording supplied by the shop (ElevenLabs), used as it
 * is. It runs 30.4 s with hardly a pause, so the film is 32.5 s, not 30: the
 * voice is never sped up. Every time below is the measured start of a phrase
 * in the recording plus VOICE_OFFSET; cuts sit on the music's eighth notes
 * (120 BPM) just ahead of the words they belong to.
 */
export const FPS = 30;
export const SECONDS = 32.5;
export const FRAMES = Math.round(SECONDS * FPS);
export const VOICE_OFFSET = 0.6;

/** Scene starts, film seconds. */
export const CUT = {
  hook: 0,
  mutfak: 3.0,
  ev: 7.5,
  cocuk: 11.0,
  bant: 14.25,
  bol: 17.5,
  cati: 19.25,
  renk: 21.0,
  gelin: 23.75,
  final: 26.25,
  end: SECONDS,
} as const;

/** Phrase starts in the recording (seconds), shifted onto the film clock. */
const v = (seconds: number) => Math.round((seconds + VOICE_OFFSET) * 100) / 100;
export const SAY = {
  aradigin: v(0.05),
  hepsi: v(1.34),
  mutfak: v(2.49),
  tabaklar: v(3.4),
  bardaklar: v(4.23),
  tencereler: v(5.07),
  saklama: v(6.08),
  ev: v(7.14),
  kovalar: v(7.94),
  sepetler: v(8.79),
  temizlik: v(9.32),
  cocuk: v(10.73),
  oyuncaklar: v(12.0),
  toplar: v(12.58),
  zuccaciye: v(13.85),
  hediyelik: v(14.6),
  plastik: v(15.49),
  temizlige: v(15.96),
  bolCesit: v(17.01),
  uygunFiyat: v(17.82),
  cati: v(18.74),
  cebinizi: v(20.39),
  evinizi: v(21.64),
  gelin: v(23.28),
  gorun: v(24.35),
  bekliyoruz: v(25.68),
  marka: v(27.06),
  slogan: v(28.68),
  sesBitti: v(30.36),
} as const;

/**
 * Brand colours taken from the shop's own sign. The photograph of the sign
 * measures #ffe229 and #4a4f92 (renkler.json); the blue here is that hue a
 * shade deeper, since the board is washed out by sunlight in the picture.
 */
export const BRAND = {
  yellow: "#ffe229",
  blue: "#3f4492",
  blueDeep: "#262a66",
  red: "#c9202e",
  white: "#ffffff",
  ink: "#14163a",
} as const;

export const DIR = "ads/my-ucuzluk-pazari";
/** Instagram Reels safe area: nothing to read outside it. */
export const SAFE = { top: 270, bottom: 672, side: 90 } as const;
