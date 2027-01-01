import type React from "react";
import { Easing } from "remotion";
import { withAlpha } from "../../../engine/color";
import { EASE } from "../../../engine/easing";
import { REELS_SAFE } from "../../../engine/format";
import type { PlanOverlay } from "../../plan/schema";
import { lerp, presence, span, useFilm } from "../context";

type Of<T extends PlanOverlay["type"]> = Extract<PlanOverlay, { type: T }>;

const SHADOW = (night: string) =>
  `0 2px 4px ${withAlpha(night, 0.7)}, 0 0 28px ${withAlpha(night, 0.75)}`;

/** Soft dark plate that keeps type readable over bright imagery. */
export const Plate: React.FC<{
  readonly night: string;
  readonly strength?: number;
  readonly inset?: string;
}> = ({ night, strength = 0.55, inset = "-40px -50px" }) => (
  <div
    style={{
      position: "absolute",
      inset,
      borderRadius: 80,
      background: `radial-gradient(ellipse 62% 66% at 50% 50%, ${withAlpha(night, strength)} 0%, ${withAlpha(night, strength * 0.62)} 55%, ${withAlpha(night, 0)} 100%)`,
      filter: "blur(18px)",
    }}
  />
);

/** Turkish number formatting without relying on the browser's locale data. */
export const formatNumber = (value: number) => {
  const [whole, fraction] = Math.abs(value).toString().split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${value < 0 ? "-" : ""}${grouped}${fraction ? `,${fraction}` : ""}`;
};

/** The opening question: words rise out of a mask, one after another. */
export const HookTitle: React.FC<{ readonly overlay: Of<"hookTitle"> }> = ({
  overlay,
}) => {
  const { t, plan, width } = useFilm();
  const { palette } = plan.visualBible;
  const { exit } = presence(t, overlay.from, overlay.to, 0.6, 0.5);
  let index = 0;
  return (
    <div
      style={{
        position: "absolute",
        left: REELS_SAFE.left,
        width: width - REELS_SAFE.left - REELS_SAFE.right,
        top: overlay.y,
        opacity: 1 - exit,
        filter: exit > 0 ? `blur(${(exit * 10).toFixed(2)}px)` : undefined,
        translate: `0 ${(exit * -26).toFixed(2)}px`,
        fontSize: 92,
        fontWeight: 760,
        lineHeight: 1.04,
        letterSpacing: "-0.035em",
        color: palette.ice,
        textShadow: SHADOW(palette.night),
      }}
    >
      {overlay.lines.map((line, l) => (
        <div key={l} style={{ overflow: "hidden", paddingBottom: 10 }}>
          {line.split(" ").map((word, w) => {
            const start = overlay.from + 0.06 + index * 0.085;
            index++;
            const p = span(t, start, start + 0.7, EASE.outExpo);
            const accent =
              overlay.emphasis !== undefined &&
              word.replace(/[?.,!]/g, "") === overlay.emphasis;
            return (
              <span
                key={w}
                style={{
                  display: "inline-block",
                  marginRight: "0.24em",
                  translate: `0 ${((1 - p) * 105).toFixed(2)}%`,
                  opacity: Math.min(1, p * 1.6),
                  color: accent ? palette.accent : undefined,
                }}
              >
                {word}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** A measured value: counts up, with the unit and what it measures. */
export const Stat: React.FC<{ readonly overlay: Of<"stat"> }> = ({
  overlay,
}) => {
  const { t, plan, width } = useFilm();
  const { palette } = plan.visualBible;
  const { enter, exit } = presence(t, overlay.from, overlay.to, 0.7, 0.4);
  const count = span(t, overlay.from + 0.1, overlay.from + 1.3, EASE.outQuint);
  const from = overlay.countFrom ?? overlay.value;
  const decimals = (overlay.value.toString().split(".")[1] ?? "").length;
  const raw = lerp(from, overlay.value, count);
  const value = Number(raw.toFixed(decimals));
  const centred = overlay.align === "center";
  return (
    <div
      style={{
        position: "absolute",
        left: REELS_SAFE.left,
        width: width - REELS_SAFE.left - REELS_SAFE.right,
        top: overlay.y,
        textAlign: centred ? "center" : "left",
        opacity: enter * (1 - exit),
        translate: `0 ${((1 - enter) * 22 - exit * 14).toFixed(2)}px`,
        color: palette.ice,
        textShadow: SHADOW(palette.night),
      }}
    >
      <Plate
        night={palette.night}
        strength={0.5}
        inset="-36px -60px -36px -60px"
      />
      <div
        style={{
          position: "relative",
          fontSize: 104,
          fontWeight: 740,
          letterSpacing: "-0.04em",
          lineHeight: 1,
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap",
        }}
      >
        <span style={{ color: withAlpha(palette.ice, 0.72) }}>
          {overlay.prefix}
        </span>
        {formatNumber(value)}
        <span
          style={{
            fontSize: 46,
            fontWeight: 600,
            letterSpacing: "-0.01em",
            marginLeft: 12,
            color: palette.accent,
          }}
        >
          {overlay.suffix}
        </span>
      </div>
      <div
        style={{
          position: "relative",
          display: "inline-block",
          marginTop: 16,
          height: 3,
          width:
            96 * span(t, overlay.from + 0.2, overlay.from + 0.9, EASE.outExpo),
          borderRadius: 2,
          backgroundColor: palette.accent,
        }}
      />
      <div
        style={{
          position: "relative",
          marginTop: 12,
          fontSize: 30,
          fontWeight: 520,
          lineHeight: 1.25,
          color: withAlpha(palette.ice, 0.86),
          maxWidth: centred ? undefined : 640,
        }}
      >
        {overlay.label}
      </div>
    </div>
  );
};

/** Where we are, when the camera reaches the ground. */
export const LocationTag: React.FC<{ readonly overlay: Of<"locationTag"> }> = ({
  overlay,
}) => {
  const { t, plan } = useFilm();
  const { palette } = plan.visualBible;
  const { enter, exit } = presence(t, overlay.from, overlay.to, 0.7, 0.4);
  const line = span(t, overlay.from, overlay.from + 0.8, EASE.outExpo);
  return (
    <div
      style={{
        position: "absolute",
        left: REELS_SAFE.left - (overlay.backing ? 22 : 0),
        top: overlay.y,
        opacity: 1 - exit,
        color: palette.ice,
        textShadow: SHADOW(palette.night),
        display: "flex",
        gap: 20,
        alignItems: "stretch",
        ...(overlay.backing
          ? {
              padding: "18px 90px 20px 22px",
              borderRadius: 14,
              background: `linear-gradient(90deg, ${withAlpha(palette.night, 0.72 * enter)} 0%, ${withAlpha(palette.night, 0.6 * enter)} 62%, ${withAlpha(palette.night, 0)} 100%)`,
            }
          : {}),
      }}
    >
      <div
        style={{
          width: 4,
          borderRadius: 2,
          backgroundColor: palette.accent,
          scale: `1 ${line.toFixed(4)}`,
          transformOrigin: "50% 0%",
        }}
      />
      <div
        style={{
          opacity: enter,
          translate: `${((1 - enter) * -18).toFixed(2)}px 0`,
        }}
      >
        <div
          style={{
            fontSize: 54,
            fontWeight: 740,
            letterSpacing: "0.02em",
            lineHeight: 1.05,
          }}
        >
          {overlay.title}
        </div>
        {overlay.detail ? (
          <div
            style={{
              marginTop: 8,
              fontSize: overlay.detailSize,
              fontWeight: 520,
              letterSpacing: "0.08em",
              color: withAlpha(palette.ice, 0.82),
            }}
          >
            {overlay.detail}
          </div>
        ) : null}
      </div>
    </div>
  );
};

/** The closing question and the series signature. */
export const Outro: React.FC<{ readonly overlay: Of<"outro"> }> = ({
  overlay,
}) => {
  const { t, plan, width } = useFilm();
  const { palette } = plan.visualBible;
  let index = 0;
  const signature = span(
    t,
    overlay.from + 0.9,
    overlay.from + 1.7,
    EASE.outExpo,
  );
  return (
    <div
      style={{
        position: "absolute",
        left: REELS_SAFE.left,
        width: width - REELS_SAFE.left - REELS_SAFE.right,
        top: overlay.y,
        textAlign: "center",
        color: palette.ice,
        textShadow: SHADOW(palette.night),
      }}
    >
      <div style={{ opacity: span(t, overlay.from, overlay.from + 0.8) }}>
        <Plate
          night={palette.night}
          strength={0.78}
          inset="-70px -70px -60px -70px"
        />
      </div>
      <div
        style={{
          position: "relative",
          fontSize: 74,
          fontWeight: 740,
          lineHeight: 1.08,
          letterSpacing: "-0.03em",
        }}
      >
        {overlay.question.map((line, l) => (
          <div key={l} style={{ overflow: "hidden", paddingBottom: 8 }}>
            {line.split(" ").map((word, w) => {
              const start = overlay.from + index * 0.07;
              index++;
              const p = span(t, start, start + 0.7, EASE.outExpo);
              return (
                <span
                  key={w}
                  style={{
                    display: "inline-block",
                    marginRight: "0.24em",
                    translate: `0 ${((1 - p) * 105).toFixed(2)}%`,
                    opacity: Math.min(1, p * 1.6),
                  }}
                >
                  {word}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div
        style={{
          position: "relative",
          margin: "34px auto 0",
          height: 2,
          width: 220 * signature,
          backgroundColor: withAlpha(palette.accent, 0.9),
        }}
      />
      <div
        style={{
          position: "relative",
          marginTop: 22,
          fontSize: 30,
          fontWeight: 640,
          letterSpacing: `${lerp(0.5, 0.22, signature).toFixed(3)}em`,
          color: palette.accent,
          opacity: signature,
        }}
      >
        {plan.series.name}
      </div>
    </div>
  );
};

/** Motivated light transitions: a cloud deck, a glare, a dip to black. */
export const Veil: React.FC<{ readonly overlay: Of<"veil"> }> = ({
  overlay,
}) => {
  const { t } = useFilm();
  const rise = span(t, overlay.from, overlay.peak, Easing.inOut(Easing.cubic));
  const fall = span(t, overlay.peak, overlay.to, Easing.inOut(Easing.cubic));
  const amount =
    (overlay.kind === "black" ? rise : rise * (1 - fall)) * overlay.strength;
  if (amount <= 0.001) {
    return null;
  }
  const background =
    overlay.kind === "black"
      ? "#000"
      : overlay.kind === "cloud"
        ? "radial-gradient(ellipse 120% 90% at 50% 55%, rgba(244,247,252,1) 0%, rgba(226,233,244,1) 55%, rgba(196,208,228,1) 100%)"
        : "radial-gradient(ellipse 90% 70% at 50% 40%, rgba(255,250,238,1) 0%, rgba(255,236,204,0.92) 45%, rgba(255,220,170,0.7) 100%)";
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background,
        opacity: amount,
      }}
    />
  );
};

const PROVENANCE_LABEL = {
  real: "GERÇEK GÖRÜNTÜ",
  visualisation: "BİLİMSEL GÖRSELLEŞTİRME",
  render: "3B CANLANDIRMA",
  generated: "CANLANDIRMA",
} as const;

/**
 * A phone notification arriving over the picture: a frosted card that drops
 * in, settles and fades. The sender is generic on purpose.
 */
export const Notice: React.FC<{ readonly overlay: Of<"notice"> }> = ({
  overlay,
}) => {
  const { t } = useFilm();
  const { exit } = presence(t, overlay.from, overlay.to, 0.5, 0.35);
  const drop = span(t, overlay.from, overlay.from + 0.55, EASE.outExpo);
  if (t < overlay.from || t > overlay.to) {
    return null;
  }
  return (
    <div
      style={{
        position: "absolute",
        left: overlay.x,
        top: overlay.y,
        width: overlay.width,
        opacity: Math.min(1, drop * 1.6) * (1 - exit),
        translate: `0 ${((1 - drop) * -70).toFixed(2)}px`,
        scale: ((0.94 + 0.06 * drop) * overlay.size).toFixed(4),
        transformOrigin: "0% 0%",
        display: "flex",
        gap: 26,
        alignItems: "center",
        padding: "26px 32px",
        borderRadius: 40,
        backgroundColor: "rgba(28, 30, 36, 0.74)",
        backdropFilter: "blur(28px) saturate(1.4)",
        border: "1px solid rgba(255, 255, 255, 0.14)",
        boxShadow: "0 18px 50px rgba(0, 0, 0, 0.45)",
        color: "#f4f4f6",
      }}
    >
      <div
        style={{
          flex: "0 0 auto",
          width: 86,
          height: 86,
          borderRadius: 22,
          backgroundColor: "#1f7a4d",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 50,
          fontWeight: 700,
        }}
      >
        ₺
      </div>
      <div style={{ flex: "1 1 auto", minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 27,
            letterSpacing: "0.06em",
            opacity: 0.62,
          }}
        >
          <span>{overlay.app.toLocaleUpperCase("tr")}</span>
          <span>{overlay.when}</span>
        </div>
        <div style={{ fontSize: 39, fontWeight: 700, marginTop: 4 }}>
          {overlay.title}
        </div>
        <div style={{ fontSize: 37, marginTop: 2, opacity: 0.92 }}>
          {overlay.body}
        </div>
      </div>
    </div>
  );
};

/** What the viewer is looking at: footage, a visualisation, a render. */
export const Provenance: React.FC<{ readonly overlay: Of<"provenance"> }> = ({
  overlay,
}) => {
  const { t, plan } = useFilm();
  const { palette } = plan.visualBible;
  const { enter, exit } = presence(t, overlay.from, overlay.to, 0.5, 0.35);
  const real = overlay.kind === "real";
  return (
    <div
      style={{
        position: "absolute",
        left: REELS_SAFE.left,
        top: 352,
        opacity: enter * (1 - exit),
        translate: `${((1 - enter) * -14).toFixed(2)}px 0`,
        display: "flex",
        alignItems: "center",
        gap: 14,
        fontSize: 22,
        fontWeight: 620,
        letterSpacing: "0.14em",
        color: withAlpha(palette.ice, 0.9),
        textShadow: SHADOW(palette.night),
      }}
    >
      <div
        style={{
          width: 10,
          height: 10,
          borderRadius: 5,
          backgroundColor: real ? palette.accent : palette.cool,
        }}
      />
      <span style={{ color: real ? palette.accent : palette.cool }}>
        {PROVENANCE_LABEL[overlay.kind]}
      </span>
      <span style={{ opacity: 0.85, letterSpacing: "0.06em" }}>
        {overlay.text}
      </span>
    </div>
  );
};

/** The closing title, then the series signature in its place. */
export const EndCard: React.FC<{ readonly overlay: Of<"endCard"> }> = ({
  overlay,
}) => {
  const { t, plan, width } = useFilm();
  const { palette } = plan.visualBible;
  const title = presence(t, overlay.from, overlay.signatureAt, 0.9, 0.45);
  const signature = presence(
    t,
    overlay.signatureAt + 0.1,
    overlay.to + 5,
    0.8,
    0.4,
  );
  const episode = String(plan.series.episode).padStart(2, "0");
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        width,
        top: overlay.y,
        textAlign: "center",
        color: palette.ice,
        textShadow: SHADOW(palette.night),
      }}
    >
      <div
        style={{
          position: "absolute",
          left: REELS_SAFE.left,
          right: REELS_SAFE.right,
          opacity: title.enter * (1 - title.exit),
          translate: `0 ${((1 - title.enter) * 26).toFixed(2)}px`,
          fontSize: 84,
          fontWeight: 760,
          lineHeight: 1.12,
          letterSpacing: "-0.01em",
        }}
      >
        {overlay.lines.map((line) => (
          <div key={line}>
            {line.split(" ").map((word, i) => (
              <span
                key={`${word}-${i}`}
                style={{
                  color:
                    overlay.emphasis &&
                    word.replace(/[.,?!]/g, "") === overlay.emphasis
                      ? palette.accent
                      : undefined,
                }}
              >
                {i ? " " : ""}
                {word}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          left: REELS_SAFE.left,
          right: REELS_SAFE.right,
          opacity: signature.enter,
          translate: `0 ${((1 - signature.enter) * 20).toFixed(2)}px`,
        }}
      >
        <div
          style={{
            fontSize: 62,
            fontWeight: 780,
            letterSpacing: "0.1em",
            color: palette.accent,
          }}
        >
          {plan.series.name.toLocaleUpperCase("tr")}
        </div>
        <div
          style={{
            margin: "26px auto 0",
            width:
              120 *
              span(
                t,
                overlay.signatureAt + 0.2,
                overlay.signatureAt + 1,
                EASE.outExpo,
              ),
            height: 3,
            backgroundColor: withAlpha(palette.ice, 0.7),
          }}
        />
        <div
          style={{
            marginTop: 26,
            fontSize: 34,
            fontWeight: 600,
            letterSpacing: "0.32em",
            color: withAlpha(palette.ice, 0.92),
          }}
        >
          BÖLÜM {episode}
        </div>
      </div>
    </div>
  );
};
