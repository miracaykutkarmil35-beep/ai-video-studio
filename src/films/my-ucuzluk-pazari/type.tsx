import type React from "react";
import { FONT_STACK } from "../../engine/fonts";
import { clamp01, inExpo, lerp, outExpo, overshoot, prog } from "./motion";
import { BRAND } from "./timeline";

const SHADOW = "0 10px 36px rgba(8, 10, 40, 0.45)";

/**
 * Section title: a slanted block in the shop's blue wipes in, the words rise
 * into it from behind a mask and the last word turns the sign's yellow.
 * `t` is seconds since the title's cue; `out` is when it leaves.
 */
export const Title: React.FC<{
  readonly t: number;
  readonly out: number;
  readonly lead: string;
  readonly accent: string;
  readonly y?: number;
}> = ({ t, out, lead, accent, y = 300 }) => {
  if (t < 0 || t > out + 0.3) {
    return null;
  }
  const box = prog(t, 0, 0.42);
  const leave = prog(t, out, 0.26, inExpo);
  const words = [lead, accent];
  return (
    <div
      style={{
        position: "absolute",
        left: 90,
        top: y,
        transform: `translateX(${lerp(0, -1100, leave)}px)`,
      }}
    >
      <div
        style={{
          position: "relative",
          padding: "22px 44px 26px 40px",
          clipPath: `inset(0 ${100 - box * 100}% 0 0)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: BRAND.blue,
            transform: "skewX(-9deg)",
            borderRadius: 14,
            boxShadow: SHADOW,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: -10,
            top: 0,
            bottom: 0,
            width: 16,
            background: BRAND.yellow,
            transform: "skewX(-9deg)",
            borderRadius: 6,
          }}
        />
        <div
          style={{
            position: "relative",
            display: "flex",
            gap: 22,
            overflow: "hidden",
            fontFamily: FONT_STACK,
            fontWeight: 900,
            fontSize: 92,
            lineHeight: 1.08,
            letterSpacing: "-0.025em",
            whiteSpace: "nowrap",
          }}
        >
          {words.map((word, i) => {
            const rise = prog(t, 0.12 + i * 0.1, 0.45);
            return (
              <span
                key={word}
                style={{
                  display: "inline-block",
                  color: i === 1 ? BRAND.yellow : BRAND.white,
                  transform: `translateY(${lerp(115, 0, rise)}%)`,
                }}
              >
                {word}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/** A product word that pops in on the narrator's word. */
export const Chip: React.FC<{
  readonly t: number;
  readonly out?: number;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly align?: "left" | "center" | "right";
  readonly size?: number;
  readonly tone?: "yellow" | "blue" | "white";
}> = ({
  t,
  out = 1e6,
  text,
  x,
  y,
  align = "left",
  size = 56,
  tone = "yellow",
}) => {
  if (t < 0 || t > out + 0.25) {
    return null;
  }
  const pop = prog(t, 0, 0.36, overshoot);
  const leave = prog(t, out, 0.2, inExpo);
  const shift = align === "left" ? "0%" : align === "center" ? "-50%" : "-100%";
  const colours = {
    yellow: [BRAND.yellow, BRAND.blueDeep],
    blue: [BRAND.blue, BRAND.white],
    white: [BRAND.white, BRAND.blueDeep],
  }[tone];
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translateX(${shift}) scale(${lerp(0.4, 1, pop) * (1 - leave)})`,
        transformOrigin:
          align === "left"
            ? "0% 50%"
            : align === "right"
              ? "100% 50%"
              : "50% 50%",
        opacity: clamp01(t / 0.08),
        background: colours[0],
        color: colours[1],
        fontFamily: FONT_STACK,
        fontWeight: 800,
        fontSize: size,
        lineHeight: 1,
        letterSpacing: "-0.01em",
        padding: `${size * 0.32}px ${size * 0.5}px ${size * 0.36}px`,
        borderRadius: size * 0.36,
        boxShadow: SHADOW,
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </div>
  );
};

/**
 * A big line that lands from in front of the lens: each word starts large
 * and soft and settles with a short squash, one after the other.
 */
export const Slam: React.FC<{
  readonly t: number;
  readonly out: number;
  readonly words: readonly {
    readonly text: string;
    readonly at: number;
    readonly accent?: boolean;
  }[];
  readonly y: number;
  readonly size: number;
  readonly boxed?: boolean;
}> = ({ t, out, words, y, size, boxed = false }) => {
  if (t < 0 || t > out + 0.3) {
    return null;
  }
  const leave = prog(t, out, 0.24, inExpo);
  return (
    <div
      style={{
        position: "absolute",
        left: 90,
        right: 90,
        top: y,
        display: "flex",
        justifyContent: "center",
        gap: size * 0.26,
        fontFamily: FONT_STACK,
        fontWeight: 900,
        fontSize: size,
        lineHeight: 1.05,
        letterSpacing: "-0.03em",
        whiteSpace: "nowrap",
        opacity: 1 - leave,
        transform: `scale(${lerp(1, 1.25, leave)})`,
      }}
    >
      {words.map((word) => {
        const local = t - word.at;
        const land = prog(local, 0, 0.3, outExpo);
        const settle = prog(local, 0, 0.5, overshoot);
        const visible = local >= 0;
        return (
          <span
            key={word.text}
            style={{
              display: "inline-block",
              opacity: visible ? clamp01(local / 0.06) : 0,
              transform: `scale(${lerp(2.6, 1, land) * lerp(0.94, 1, settle)})`,
              filter: `blur(${lerp(14, 0, land)}px)`,
              color: word.accent
                ? boxed
                  ? BRAND.blueDeep
                  : BRAND.yellow
                : BRAND.white,
              background: boxed && word.accent ? BRAND.yellow : undefined,
              padding:
                boxed && word.accent
                  ? `${size * 0.06}px ${size * 0.22}px ${size * 0.1}px`
                  : undefined,
              borderRadius: boxed && word.accent ? size * 0.16 : undefined,
              textShadow:
                boxed && word.accent
                  ? undefined
                  : "0 6px 30px rgba(8,10,40,0.75), 0 2px 4px rgba(8,10,40,0.6)",
            }}
          >
            {word.text}
          </span>
        );
      })}
    </div>
  );
};
