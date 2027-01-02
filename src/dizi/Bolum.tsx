import type React from "react";
import { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FontGate, FONT_STACK } from "../engine/fonts";
import { buildFilm } from "./engine/film";
import { Stage3D } from "./engine/Stage3D";
import type { ConformedPlan, TimedLine, WordTiming } from "./plan";

/** Reels safe area: nothing readable outside it. */
const SAFE = { top: 270, bottom: 672, side: 90 };

type Page = { readonly words: readonly WordTiming[]; readonly start: number; readonly end: number; readonly emphasis: readonly string[] };

/** Break narration into short subtitle pages that follow the voice. */
const pages = (lines: readonly TimedLine[]): Page[] => {
  const out: Page[] = [];
  for (const line of lines) {
    let current: WordTiming[] = [];
    let length = 0;
    const flush = () => {
      if (current.length > 0) {
        out.push({
          words: current,
          start: current[0].start,
          end: current[current.length - 1].end,
          emphasis: line.emphasis ?? [],
        });
        current = [];
        length = 0;
      }
    };
    for (const word of line.words) {
      if (current.length > 0 && (length + word.word.length > 22 || current.length >= 4)) {
        flush();
      }
      current.push(word);
      length += word.word.length + 1;
      // A sentence end closes the page, so a thought is never split oddly.
      if (/[.?!:…]$/.test(word.word)) {
        flush();
      }
    }
    flush();
  }
  return out;
};

const Subtitles: React.FC<{ readonly lines: readonly TimedLine[]; readonly t: number }> = ({
  lines,
  t,
}) => {
  const all = useMemo(() => pages(lines), [lines]);
  const page = all.find((p, i) => {
    const next = all[i + 1];
    const end = next && next.start - p.end < 0.35 ? next.start : p.end + 0.25;
    return t >= p.start - 0.04 && t < end;
  });
  if (!page) {
    return null;
  }
  const appear = interpolate(t - page.start, [-0.04, 0.1], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE.side,
        right: SAFE.side,
        bottom: SAFE.bottom + 24,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: "4px 18px",
        fontFamily: FONT_STACK,
        fontWeight: 800,
        fontSize: 66,
        lineHeight: 1.16,
        letterSpacing: "-0.01em",
        textAlign: "center",
        opacity: appear,
        transform: `translateY(${(1 - appear) * 14}px)`,
      }}
    >
      {page.words.map((word) => {
        const spoken = t >= word.start - 0.03;
        const strong = page.emphasis.includes(word.word);
        return (
          <span
            key={`${word.start}-${word.word}`}
            style={{
              color: strong && spoken ? "#ffd166" : "#ffffff",
              opacity: spoken ? 1 : 0.55,
              textShadow:
                "0 3px 14px rgba(0,0,0,0.85), 0 0 3px rgba(0,0,0,0.9), 0 1px 0 rgba(0,0,0,0.9)",
            }}
          >
            {word.word}
          </span>
        );
      })}
    </div>
  );
};

export type BolumProps = {
  readonly plan: ConformedPlan;
  /** Narration and mix files under public/, when they exist. */
  readonly ses?: { readonly anlatim?: string; readonly altses?: string };
  readonly altyazi?: boolean;
  readonly guvenliAlan?: boolean;
};

/** One episode: the 3D film, its subtitles and its sound. */
export const Bolum: React.FC<BolumProps> = ({ plan, ses, altyazi = true, guvenliAlan = false }) => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const build = useMemo(() => buildFilm(plan), [plan]);
  const fadeIn = interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [durationInFrames - 14, durationInFrames - 1], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const closing = plan.kapanis;
  const closingIn = closing
    ? interpolate(t - closing.at, [0, 0.4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <FontGate>
        <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>
          <Stage3D t={t} width={width} height={height} build={build} />
          {/* A light vignette and a faint cool grade hold the shots together. */}
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.42) 100%)",
            }}
          />
        </AbsoluteFill>
        {altyazi ? <Subtitles lines={plan.anlatim} t={t} /> : null}
        {closing && closingIn > 0 ? (
          <div
            style={{
              position: "absolute",
              left: SAFE.side,
              right: SAFE.side,
              top: SAFE.top + 40,
              textAlign: "center",
              fontFamily: FONT_STACK,
              fontWeight: 700,
              fontSize: 46,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#ffffff",
              opacity: closingIn * 0.92,
              textShadow: "0 2px 12px rgba(0,0,0,0.8)",
            }}
          >
            {closing.metin}
          </div>
        ) : null}
        {guvenliAlan ? (
          <div
            style={{
              position: "absolute",
              left: SAFE.side,
              right: SAFE.side,
              top: SAFE.top,
              bottom: SAFE.bottom,
              border: "2px dashed rgba(255,80,80,0.8)",
            }}
          />
        ) : null}
        {ses?.altses ? <Audio src={staticFile(ses.altses)} /> : null}
        {ses?.anlatim ? <Audio src={staticFile(ses.anlatim)} /> : null}
      </FontGate>
    </AbsoluteFill>
  );
};
