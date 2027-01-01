import { measureText } from "@remotion/layout-utils";
import type React from "react";
import { withAlpha } from "../../engine/color";
import { EASE } from "../../engine/easing";
import { FONT_FAMILY } from "../../engine/fonts";
import { REELS_SAFE } from "../../engine/format";
import type { ClaimKind, NarrationTiming } from "../plan/schema";
import { span, useFilm } from "./context";

const CLAIM_LABEL: Record<ClaimKind, string> = {
  fact: "BİLİMSEL VERİ",
  hypothetical: "VARSAYIMSAL SENARYO",
  hypothesis: "BİLİMSEL HİPOTEZ",
  question: "VARSAYIMSAL SENARYO",
};

/**
 * Running header. Left: the series. Right: what kind of statement the
 * narrator is making right now - measured fact, imagined scenario or a
 * published hypothesis - with the source when there is one. The viewer is
 * never left to guess which is which.
 */
export const Header: React.FC<{ readonly timing: NarrationTiming }> = ({
  timing,
}) => {
  const { t, plan, width } = useFilm();
  const { palette } = plan.visualBible;
  const duration = plan.format.durationSeconds;
  const show =
    span(t, 0.5, 1.3, EASE.outExpo) *
    (1 - span(t, duration - 0.5, duration - 0.1));
  if (show <= 0.001) {
    return null;
  }

  // The claim in force: the line being spoken, or the one before it.
  const ms = t * 1000;
  const states = timing.lines.map((timed) => {
    const line = plan.narration.lines.find((l) => l.id === timed.id);
    const sourceId = line?.basis
      .map(
        (id) =>
          plan.research.sources.find((s) => s.id === id)?.id ??
          plan.research.facts.find((f) => f.id === id)?.sourceIds[0],
      )
      .find(Boolean);
    const source = plan.research.sources.find((s) => s.id === sourceId);
    const claim = line?.claim ?? "hypothetical";
    return {
      at: timed.startMs - 250,
      // A fact in a history film is a historical record, not a measurement.
      label:
        claim === "fact" && plan.topic.category === "Tarih"
          ? "TARİHSEL GERÇEK"
          : CLAIM_LABEL[claim],
      claim,
      source:
        claim === "fact" || claim === "hypothesis" ? source?.short : undefined,
    };
  });
  // Merge runs of the same state so the chip only moves when meaning does.
  const changes = states.filter(
    (s, i) =>
      i === 0 ||
      s.label !== states[i - 1].label ||
      s.source !== states[i - 1].source,
  );
  let index = 0;
  for (let i = 0; i < changes.length; i++) {
    if (ms >= changes[i].at) {
      index = i;
    }
  }
  const current = changes[index];
  const previous = index > 0 ? changes[index - 1] : null;
  const swap = current
    ? span(ms, current.at, current.at + 520, EASE.inOutSoft)
    : 1;

  const chip = (
    state: (typeof changes)[number],
    amount: number,
    dir: number,
  ) => {
    const factual = state.claim === "fact";
    const tone = factual ? palette.cool : palette.accent;
    return (
      <div
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          opacity: amount,
          translate: `0 ${((1 - amount) * 14 * dir).toFixed(2)}px`,
          textAlign: "right",
        }}
      >
        <div
          style={{
            display: "flex",
            width: "fit-content",
            marginLeft: "auto",
            alignItems: "center",
            gap: 10,
            padding: "9px 18px 9px 15px",
            borderRadius: 999,
            border: `1.5px solid ${withAlpha(tone, 0.6)}`,
            backgroundColor: withAlpha(palette.night, 0.5),
            color: tone,
            whiteSpace: "nowrap",
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: factual ? 999 : 2,
              rotate: factual ? undefined : "45deg",
              backgroundColor:
                state.claim === "hypothesis" ? "transparent" : tone,
              border: `2px solid ${tone}`,
            }}
          />
          {state.label}
        </div>
        {state.source ? (
          <div
            style={{
              display: "inline-block",
              marginTop: 8,
              padding: "4px 12px",
              borderRadius: 999,
              backgroundColor: withAlpha(palette.night, 0.5),
              fontSize: 19,
              fontWeight: 520,
              letterSpacing: "0.04em",
              color: withAlpha(palette.ice, 0.86),
            }}
          >
            Kaynak: {state.source}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div
      style={{
        position: "absolute",
        left: REELS_SAFE.left,
        width: width - REELS_SAFE.left - REELS_SAFE.right,
        top: REELS_SAFE.top + 4,
        height: 80,
        opacity: show,
        translate: `0 ${((1 - show) * -14).toFixed(2)}px`,
        fontSize: 20,
        fontWeight: 640,
        letterSpacing: "0.15em",
        textShadow: `0 2px 14px ${withAlpha(palette.night, 0.95)}`,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 11,
          color: withAlpha(palette.ice, 0.92),
          whiteSpace: "nowrap",
        }}
      >
        {plan.series.name}
      </div>
      {previous && swap < 1 ? chip(previous, 1 - swap, -1) : null}
      {current ? chip(current, swap, 1) : null}
    </div>
  );
};

/**
 * Subtitles on the film's one clock. One phrase at a time; each word lights
 * up as it is spoken, key words carry the accent colour. A soft dark plate
 * under the text keeps contrast over bright imagery, and the type shrinks
 * rather than overflow when a page is long.
 */
export const Subtitles: React.FC<{
  readonly timing: NarrationTiming;
  readonly y: number;
}> = ({ timing, y }) => {
  const { t, plan, width } = useFilm();
  const { palette } = plan.visualBible;
  const ms = t * 1000;
  const { pages } = timing;
  const LEAD = 90;
  const HOLD = 320;
  const endOf = (i: number) => {
    const next = pages[i + 1];
    return next
      ? Math.min(pages[i].endMs + HOLD, next.startMs - LEAD)
      : pages[i].endMs + HOLD;
  };
  const index = pages.findIndex(
    (page, i) => ms >= page.startMs - LEAD && ms < endOf(i),
  );
  if (index === -1) {
    return null;
  }
  const page = pages[index];
  const line = plan.narration.lines.find((l) => l.id === page.lineId);
  if (line && !line.captioned) {
    return null;
  }
  const end = endOf(index);
  const enter = span(
    ms,
    page.startMs - LEAD,
    page.startMs + 140,
    EASE.outCubic,
  );
  const exit = span(ms, end - 110, end, EASE.inCubic);
  const emphasis = new Set(
    (line?.emphasis ?? []).map((w) => w.toLocaleLowerCase("tr")),
  );

  // Fit: at most two lines inside the safe width.
  const maxWidth = width - REELS_SAFE.left - REELS_SAFE.right - 40;
  let fontSize = 48;
  const measure = (size: number) =>
    measureText({
      text: page.text,
      fontFamily: FONT_FAMILY,
      fontSize: size,
      fontWeight: "640",
      letterSpacing: "-0.012em",
      validateFontIsLoaded: false,
    }).width;
  while (fontSize > 34 && measure(fontSize) > maxWidth * 1.82) {
    fontSize -= 2;
  }

  return (
    <div
      style={{
        position: "absolute",
        left: (width - maxWidth) / 2,
        width: maxWidth,
        top: y,
        translate: `0 calc(-50% + ${((1 - enter) * 10).toFixed(2)}px)`,
        opacity: enter * (1 - exit),
        textAlign: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: "-34px -30px",
          borderRadius: 60,
          background: `radial-gradient(ellipse 60% 70% at 50% 50%, ${withAlpha(palette.night, 0.62)} 0%, ${withAlpha(palette.night, 0.4)} 55%, ${withAlpha(palette.night, 0)} 100%)`,
          filter: "blur(14px)",
        }}
      />
      <div
        style={{
          position: "relative",
          fontSize,
          fontWeight: 640,
          lineHeight: 1.2,
          letterSpacing: "-0.012em",
          textWrap: "balance",
          textShadow: `0 2px 3px ${withAlpha(palette.night, 0.85)}, 0 0 20px ${withAlpha(palette.night, 0.8)}`,
        }}
      >
        {page.words.map((word, i) => {
          const spoken = span(
            ms,
            word.startMs - 60,
            word.startMs + 70,
            EASE.outCubic,
          );
          const bare = word.text
            .replace(/[.,;:!?'’"”“]/g, "")
            .toLocaleLowerCase("tr");
          const key =
            emphasis.has(bare) || [...emphasis].some((e) => bare.startsWith(e));
          return (
            <span
              key={i}
              style={{
                color: key ? palette.accent : palette.ice,
                opacity: 0.45 + 0.55 * spoken,
                fontWeight: key ? 760 : undefined,
              }}
            >
              {word.text}
              {i < page.words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Instagram cover: the film's own world at a chosen moment, with the
 * episode's question set large. Text stays inside the centre 4:5 crop the
 * profile grid shows.
 */
export const CoverTitle: React.FC = () => {
  const { plan, width, height } = useFilm();
  const { palette } = plan.visualBible;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `linear-gradient(to bottom, ${withAlpha(palette.night, 0.82)} 0%, ${withAlpha(palette.night, 0.25)} 42%, ${withAlpha(palette.night, 0)} 60%, ${withAlpha(palette.night, 0.55)} 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: REELS_SAFE.left,
          width: width - REELS_SAFE.left - REELS_SAFE.right,
          top: 330,
          color: palette.ice,
          textShadow: `0 4px 30px ${withAlpha(palette.night, 0.9)}`,
        }}
      >
        <div
          style={{
            fontSize: 30,
            fontWeight: 660,
            letterSpacing: "0.22em",
            color: palette.accent,
          }}
        >
          {plan.series.name}
        </div>
        <div
          style={{
            marginTop: 26,
            fontSize: 128,
            fontWeight: 780,
            lineHeight: 0.98,
            letterSpacing: "-0.04em",
          }}
        >
          {plan.publish.coverTitle.map((line, i) => (
            <div
              key={i}
              style={{
                color:
                  i ===
                  (plan.publish.coverAccent ??
                    plan.publish.coverTitle.length - 2)
                    ? palette.accent
                    : undefined,
              }}
            >
              {line}
            </div>
          ))}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: REELS_SAFE.left,
          top: height - 430,
          fontSize: 26,
          fontWeight: 600,
          letterSpacing: "0.2em",
          color: withAlpha(palette.ice, 0.85),
        }}
      >
        BÖLÜM {String(plan.series.episode).padStart(2, "0")} ·{" "}
        {plan.topic.category.toLocaleUpperCase("tr")}
      </div>
    </div>
  );
};
