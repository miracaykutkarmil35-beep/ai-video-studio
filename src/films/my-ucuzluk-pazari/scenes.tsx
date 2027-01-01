import type React from "react";
import { Img, staticFile } from "remotion";
import { FONT_STACK } from "../../engine/fonts";
import {
  bump,
  clamp01,
  inExpo,
  inOut,
  lerp,
  outExpo,
  overshoot,
  prog,
} from "./motion";
import { Plate, type PlateMove, type PlateView } from "./Plate";
import { BRAND, CUT, DIR, SAY } from "./timeline";
import { Chip, Slam, Title } from "./type";

const W = 1080;
const H = 1920;
const fill: React.CSSProperties = {
  position: "absolute",
  left: 0,
  top: 0,
  width: W,
  height: H,
  overflow: "hidden",
};

const FRAME = [W, H] as const;

type Scene = React.FC<{ readonly t: number }>;
type Framing = readonly [zoom: number, cx: number, cy: number];

/** The framing `p` of the way from one crop to another, plus an optional push. */
const view = (
  from: Framing,
  to: Framing,
  p: number,
  extra: Framing = [0, 0, 0],
): PlateView => {
  const k = clamp01(p);
  return {
    zoom: lerp(from[0], to[0], k) + extra[0],
    cx: lerp(from[1], to[1], k) + extra[1],
    cy: lerp(from[2], to[2], k) + extra[2],
  };
};

/**
 * The small sideways (or vertical) travel that sets near things moving
 * against far ones for the length of a shot.
 */
const drift = (
  seconds: number,
  direction: 1 | -1,
  axis: "x" | "y" = "x",
): PlateMove => {
  const track: PlateMove["panX"] = [
    [-0.3, -0.014 * direction],
    [seconds + 0.3, 0.014 * direction],
  ];
  return axis === "x" ? { panX: track } : { panY: track };
};

/**
 * Blur along one axis only: what a fast pan looks like through a shutter.
 * Each moving layer gets its own SVG filter, sized to the speed of the move.
 */
const Streak: React.FC<{
  readonly id: string;
  readonly x?: number;
  readonly y?: number;
  readonly style?: React.CSSProperties;
  readonly children: React.ReactNode;
}> = ({ id, x = 0, y = 0, style, children }) => {
  const active = x > 0.4 || y > 0.4;
  return (
    <div
      style={{ ...fill, ...style, filter: active ? `url(#${id})` : undefined }}
    >
      {active ? (
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
            <feGaussianBlur stdDeviation={`${x} ${y}`} />
          </filter>
        </svg>
      ) : null}
      {children}
    </div>
  );
};

/** Darker top and bottom so type and the platform's own buttons stay readable. */
const Shade: React.FC<{ readonly top?: number; readonly bottom?: number }> = ({
  top = 0.4,
  bottom = 0.35,
}) => (
  <div
    style={{
      ...fill,
      background: `linear-gradient(180deg, rgba(14,16,52,${top}) 0%, rgba(14,16,52,0) 34%, rgba(14,16,52,0) 66%, rgba(14,16,52,${bottom}) 100%)`,
    }}
  />
);

// --- 0.0 - 3.0  The shop front: along the sign, then towards the door --------
export const Hook: Scene = ({ t }) => {
  if (t >= CUT.mutfak) {
    return null;
  }
  const through = prog(t, CUT.mutfak - 0.3, 0.3, inExpo);
  const move: PlateMove = {
    panX: [
      [0, -0.014],
      [3, 0.014],
    ],
    dolly: [
      [1.3, 0],
      [3, 0.24],
    ],
    heading: [0.42, 0.56],
    parallax: 0.025,
    handheld: 0.35,
  };
  return (
    <div
      style={{
        ...fill,
        transform: `scale(${lerp(1, 2.3, through)})`,
        transformOrigin: "50% 52%",
        filter: through > 0.01 ? `blur(${through * 16}px)` : undefined,
      }}
    >
      <Plate
        id="my-cephe"
        t={t}
        box={FRAME}
        canvas={[3066, 2400]}
        view={view(
          [1.5, 0.2, 0.333],
          [1.0, 0.41, 0.5],
          prog(t, 0.38, 1.15, inOut),
          [
            0.06 * clamp01((t - 1.4) / 1.6),
            0.012 * clamp01((t - 1.4) / 1.6),
            0,
          ],
        )}
        move={move}
      />
      <Shade top={0.1} bottom={0.3} />
      <Slam
        t={t - SAY.aradigin}
        out={CUT.mutfak - 0.32 - SAY.aradigin}
        y={560}
        size={150}
        words={[{ text: "Aradığın", at: 0 }]}
      />
      <Slam
        t={t - SAY.aradigin}
        out={CUT.mutfak - 0.32 - SAY.aradigin}
        y={740}
        size={150}
        boxed
        words={[
          { text: "ne", at: 0.52 },
          { text: "varsa!", at: 0.74, accent: true },
        ]}
      />
    </div>
  );
};

// --- 3.0 - 7.5  Kitchen: four shelves, one per word --------------------------
const M = { b: 4.78, c: 5.62, d: 6.6 } as const;

export const Mutfak: Scene = ({ t }) => {
  if (t < CUT.mutfak || t >= CUT.ev + 0.14) {
    return null;
  }
  const arrive = prog(t, CUT.mutfak, 0.38);
  const pushB = prog(t, M.b - 0.15, 0.3, inOut);
  const pushC = prog(t, M.c - 0.15, 0.3, inOut);
  const wipeD = prog(t, M.d - 0.16, 0.36, inOut);
  const leave = prog(t, CUT.ev - 0.14, 0.28, inOut);
  const edge = lerp(135, -35, wipeD); // percent across the frame
  const wedge = (at: number) =>
    `polygon(${at}% 0, 100% 0, 100% 100%, ${at - 22}% 100%)`;
  return (
    <Streak
      id="mutfak-out"
      x={bump(t, CUT.ev - 0.14, CUT.ev + 0.14) * 46}
      style={{ transform: `translateX(${-W * leave}px)` }}
    >
      {t < M.b + 0.16 ? (
        <Streak
          id="mutfak-a"
          x={bump(t, M.b - 0.15, M.b + 0.15) * 40}
          style={{
            transform: `translateX(${-W * pushB}px) scale(${lerp(1.38, 1, arrive)})`,
            filter: arrive < 0.99 ? `blur(${(1 - arrive) * 14}px)` : undefined,
          }}
        >
          <Plate
            id="my-tabak"
            t={t - CUT.mutfak}
            box={FRAME}
            canvas={[1120, 1992]}
            view={view(
              [1.62, 0.47, 0.3],
              [1.8, 0.53, 0.3],
              (t - CUT.mutfak) / 1.95,
            )}
            move={{ ...drift(1.95, 1), brightness: 1.16, saturation: 1.12 }}
          />
        </Streak>
      ) : null}
      {t >= M.b - 0.16 && t < M.c + 0.16 ? (
        <Streak
          id="mutfak-b"
          x={bump(t, M.b - 0.15, M.b + 0.15) * 40}
          y={bump(t, M.c - 0.15, M.c + 0.15) * 44}
          style={{
            transform: `translate(${W * (1 - pushB)}px, ${-H * pushC}px)`,
          }}
        >
          <Plate
            id="my-kavanoz"
            t={t - M.b}
            box={FRAME}
            canvas={[1350, 2400]}
            view={view(
              [1.3, 0.54, 0.41],
              [1.2, 0.48, 0.42],
              (t - M.b + 0.2) / 1.2,
            )}
            move={drift(1.1, -1)}
          />
        </Streak>
      ) : null}
      {t >= M.c - 0.16 && t < M.d + 0.22 ? (
        <Streak
          id="mutfak-c"
          y={bump(t, M.c - 0.15, M.c + 0.15) * 44}
          style={{ transform: `translateY(${H * (1 - pushC)}px)` }}
        >
          <Plate
            id="my-tencere"
            t={t - M.c}
            box={FRAME}
            canvas={[1120, 1992]}
            view={view(
              [1.62, 0.47, 0.35],
              [1.46, 0.52, 0.35],
              (t - M.c + 0.2) / 1.3,
            )}
            move={{ ...drift(1.2, 1), brightness: 1.14, saturation: 1.12 }}
          />
        </Streak>
      ) : null}
      {t >= M.d - 0.16 ? (
        <>
          <div
            style={{
              ...fill,
              background: BRAND.yellow,
              clipPath: wedge(edge - 2.2),
              opacity: wipeD < 1 ? 1 : 0,
            }}
          />
          <div style={{ ...fill, clipPath: wedge(edge) }}>
            <Plate
              id="my-saklama"
              t={t - M.d}
              box={FRAME}
              canvas={[1440, 2560]}
              view={view(
                [1.22, 0.53, 0.5],
                [1.34, 0.5, 0.54],
                (t - M.d + 0.2) / 1.3,
              )}
              move={drift(1.1, -1)}
            />
          </div>
        </>
      ) : null}
      <Shade />
      <Title
        t={t - SAY.mutfak}
        out={CUT.ev - 0.2 - SAY.mutfak}
        lead="Mutfağınız"
        accent="için!"
      />
      <Chip
        t={t - SAY.tabaklar}
        out={M.b - 0.2 - SAY.tabaklar}
        text="Tabaklar"
        x={90}
        y={1130}
      />
      <Chip
        t={t - SAY.bardaklar}
        out={M.c - 0.2 - SAY.bardaklar}
        text="Cam ürünler"
        x={90}
        y={1130}
      />
      <Chip
        t={t - SAY.tencereler}
        out={M.d - 0.2 - SAY.tencereler}
        text="Tencereler"
        x={90}
        y={1130}
      />
      <Chip
        t={t - SAY.saklama}
        out={CUT.ev - 0.2 - SAY.saklama}
        text="Saklama kapları"
        x={90}
        y={1130}
      />
    </Streak>
  );
};

// --- 7.5 - 11.0  Home: three panels, each lit on its word --------------------
const PANEL_W = 344;
const GUTTER = 12;
/** 0..1 while a panel is the one being named. */
const lit = (t: number, on: number, off: number) =>
  prog(t, on, 0.22, inOut) - prog(t, off, 0.22, inOut);

export const Ev: Scene = ({ t }) => {
  if (t < CUT.ev - 0.14 || t >= CUT.cocuk + 0.45) {
    return null;
  }
  const panels: readonly {
    readonly id: string;
    readonly label: string;
    readonly on: number;
    readonly off: number;
    readonly from: Framing;
    readonly to: Framing;
  }[] = [
    {
      id: "my-kova",
      label: "Kovalar",
      on: SAY.kovalar - 0.08,
      off: SAY.sepetler - 0.1,
      from: [1.02, 0.71, 0.5],
      to: [1.1, 0.71, 0.55],
    },
    {
      id: "my-sepet",
      label: "Sepetler",
      on: SAY.sepetler - 0.08,
      off: SAY.temizlik - 0.1,
      from: [1.12, 0.47, 0.46],
      to: [1.05, 0.47, 0.4],
    },
    {
      id: "my-firca",
      label: "Temizlik",
      on: SAY.temizlik - 0.08,
      off: SAY.temizlik + 0.85,
      from: [1.25, 0.56, 0.4],
      to: [1.32, 0.56, 0.44],
    },
  ];
  const named = panels.map((p) => lit(t, p.on, p.off));
  const anyNamed = Math.max(...named);
  return (
    <div style={fill}>
      {panels.map((p, i) => {
        const enter = prog(t, CUT.ev - 0.1 + i * 0.09, 0.55);
        const from = i % 2 === 0 ? -H : H;
        const own = named[i];
        const brightness = 0.9 + 0.18 * own - 0.32 * (anyNamed - own);
        const x = GUTTER + i * (PANEL_W + GUTTER);
        return (
          <div
            key={p.id}
            style={{
              position: "absolute",
              left: x,
              top: 0,
              width: PANEL_W,
              height: H,
              overflow: "hidden",
              borderRadius: 18,
              transform: `translateY(${lerp(from, 0, enter)}px) scale(${1 + 0.025 * own})`,
              filter: `brightness(${brightness}) saturate(${0.75 + 0.35 * own + 0.25 * (1 - anyNamed)})`,
              boxShadow: "0 0 40px rgba(0,0,0,0.35)",
            }}
          >
            <Plate
              id={p.id}
              t={t - CUT.ev}
              box={[PANEL_W, H]}
              canvas={[1350, 2400]}
              view={view(p.from, p.to, (t - CUT.ev) / 3.6)}
              move={{
                handheld: 0.15,
                ...drift(3.6, i % 2 === 0 ? 1 : -1, "y"),
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(180deg, rgba(14,16,52,0.5) 0%, rgba(14,16,52,0) 30%, rgba(14,16,52,0) 70%, rgba(14,16,52,0.45) 100%)",
              }}
            />
          </div>
        );
      })}
      {panels.map((p, i) => (
        <Chip
          key={p.label}
          t={t - p.on - 0.08}
          out={CUT.cocuk - 0.05 - p.on}
          text={p.label}
          x={GUTTER + i * (PANEL_W + GUTTER) + PANEL_W / 2}
          y={1130}
          align="center"
          size={48}
        />
      ))}
      <Title
        t={t - SAY.ev}
        out={CUT.cocuk - 0.18 - SAY.ev}
        lead="Eviniz"
        accent="için!"
      />
    </div>
  );
};

// --- 11.0 - 14.25  Children: rings open the shot, a spin lands on the balls ---
const SPIN = 13.1;

export const Cocuk: Scene = ({ t }) => {
  if (t < CUT.cocuk - 0.12 || t >= CUT.bant + 0.35) {
    return null;
  }
  const iris = prog(t, CUT.cocuk - 0.12, 0.55, inOut);
  const radius = iris * 1300;
  const spinOut = prog(t, SPIN - 0.16, 0.16, inExpo);
  const spinIn = prog(t, SPIN, 0.36);
  return (
    <div style={fill}>
      {iris < 1 ? (
        <div
          style={{
            position: "absolute",
            left: W / 2 - radius - 16,
            top: 820 - radius - 16,
            width: radius * 2 + 32,
            height: radius * 2 + 32,
            borderRadius: "50%",
            background: BRAND.yellow,
          }}
        />
      ) : null}
      <div
        style={{
          ...fill,
          clipPath:
            iris < 1 ? `circle(${radius}px at ${W / 2}px 820px)` : undefined,
        }}
      >
        {t < SPIN ? (
          <div
            style={{
              ...fill,
              transform: `rotate(${-20 * spinOut}deg) scale(${lerp(1, 1.8, spinOut)})`,
              filter: spinOut > 0.01 ? `blur(${spinOut * 12}px)` : undefined,
            }}
          >
            <Plate
              id="my-simit"
              t={t - CUT.cocuk}
              box={FRAME}
              canvas={[1350, 2400]}
              view={view(
                [1.12, 0.48, 0.41],
                [1.26, 0.52, 0.41],
                (t - CUT.cocuk + 0.2) / 2.4,
              )}
              move={{
                ...drift(2.2, 1),
                dolly: [
                  [-0.2, 0],
                  [2.2, 0.2],
                ],
                heading: [0.5, 0.36],
              }}
            />
          </div>
        ) : (
          <div
            style={{
              ...fill,
              transform: `rotate(${lerp(16, 0, spinIn)}deg) scale(${lerp(1.7, 1, spinIn)})`,
              filter:
                spinIn < 0.99 ? `blur(${(1 - spinIn) * 12}px)` : undefined,
            }}
          >
            <Plate
              id="my-top"
              t={t - SPIN}
              box={FRAME}
              canvas={[960, 1708]}
              view={view(
                [1.3, 0.55, 0.385],
                [1.2, 0.52, 0.4],
                (t - SPIN) / 1.3,
              )}
              move={drift(1.3, -1)}
            />
          </div>
        )}
        <Shade />
        <Title
          t={t - SAY.cocuk}
          out={CUT.bant - 0.22 - SAY.cocuk}
          lead="Çocuklar"
          accent="için!"
        />
        <Chip
          t={t - SAY.oyuncaklar}
          out={SPIN - 0.14 - SAY.oyuncaklar}
          text="Oyuncaklar"
          x={90}
          y={1130}
        />
        <Chip
          t={t - SAY.toplar}
          out={CUT.bant - 0.16 - SAY.toplar}
          text="Toplar"
          x={90}
          y={1130}
        />
      </div>
    </div>
  );
};

// --- 14.25 - 17.5  Four departments: a grid that lights up word by word ------
const CELL_W = 536;
const CELL_H = 956;

export const Reyonlar: Scene = ({ t }) => {
  if (t < CUT.bant - 0.12 || t >= CUT.bol + 0.34) {
    return null;
  }
  const cells: readonly {
    readonly id: string;
    readonly label: string;
    readonly at: number;
    readonly from: Framing;
    readonly to: Framing;
    readonly brightness?: number;
  }[] = [
    {
      id: "my-tabak",
      label: "Züccaciye",
      at: SAY.zuccaciye,
      from: [1.5, 0.6, 0.333],
      to: [1.5, 0.52, 0.333],
      brightness: 1.16,
    },
    {
      id: "my-tencere",
      label: "Hediyelik",
      at: SAY.hediyelik,
      from: [1.4, 0.42, 0.38],
      to: [1.4, 0.52, 0.38],
      brightness: 1.14,
    },
    {
      id: "my-saklama",
      label: "Plastik",
      at: SAY.plastik,
      from: [1.45, 0.42, 0.53],
      to: [1.3, 0.42, 0.53],
    },
    {
      id: "my-firca",
      label: "Temizlik",
      at: SAY.temizlige,
      from: [1.15, 0.52, 0.55],
      to: [1.28, 0.52, 0.55],
    },
  ];
  const cover = prog(t, CUT.bant - 0.12, 0.3, inOut);
  const apart = prog(t, CUT.bol - 0.2, 0.3, inExpo);
  return (
    <div style={fill}>
      <div
        style={{
          ...fill,
          background: BRAND.blueDeep,
          clipPath: `polygon(0 0, ${cover * 140}% 0, ${cover * 140 - 40}% 100%, 0 100%)`,
          opacity: apart > 0 ? 0 : 1,
        }}
      />
      {cells.map((cell, i) => {
        const right = i % 2 === 1;
        const lower = i > 1;
        const enter = prog(t, CUT.bant + 0.02 + i * 0.05, 0.42);
        const on = prog(t, cell.at - 0.1, 0.24, inOut);
        const kick = bump(t, cell.at - 0.1, cell.at + 0.35);
        return (
          <div
            key={cell.label}
            style={{
              position: "absolute",
              left: right ? W - CELL_W : 0,
              top: lower ? H - CELL_H : 0,
              width: CELL_W,
              height: CELL_H,
              overflow: "hidden",
              borderRadius: 16,
              transformOrigin: `${right ? 0 : 100}% ${lower ? 0 : 100}%`,
              transform: `translate(${(right ? 1 : -1) * apart * 700}px, ${(lower ? 1 : -1) * apart * 1100}px) scale(${enter * (1 + 0.03 * kick)})`,
              filter: `brightness(${lerp(0.38, 1.02, on)}) saturate(${lerp(0.3, 1.05, on)})`,
            }}
          >
            <Plate
              id={cell.id}
              t={t - CUT.bant}
              box={[CELL_W, CELL_H]}
              canvas={[804, 1434]}
              view={view(cell.from, cell.to, (t - CUT.bant) / 3.3)}
              move={{
                handheld: 0.15,
                ...drift(3.3, i % 2 === 0 ? 1 : -1),
                brightness: cell.brightness,
              }}
            />
          </div>
        );
      })}
      {cells.map((cell, i) => {
        const right = i % 2 === 1;
        const lower = i > 1;
        return (
          <Chip
            key={cell.label}
            t={t - cell.at + 0.04}
            out={CUT.bol - 0.26 - cell.at}
            text={cell.label}
            x={right ? W / 2 + 26 : W / 2 - 26}
            y={lower ? H / 2 + 26 : H / 2 - 26 - 88}
            align={right ? "left" : "right"}
            size={52}
            tone={i === 0 || i === 3 ? "yellow" : "white"}
          />
        );
      })}
    </div>
  );
};

// --- 17.5 - 19.25  "Bol çeşit. Uygun fiyat." ----------------------------------
export const Bol: Scene = ({ t }) => {
  if (t < CUT.bol - 0.22 || t >= CUT.cati + 0.16) {
    return null;
  }
  const hit =
    bump(t, SAY.bolCesit, SAY.bolCesit + 0.3) * 0.035 +
    bump(t, SAY.uygunFiyat + 0.2, SAY.uygunFiyat + 0.5) * 0.035;
  const leave = prog(t, CUT.cati - 0.14, 0.28, inOut);
  return (
    <Streak
      id="bol-out"
      x={bump(t, CUT.cati - 0.14, CUT.cati + 0.14) * 46}
      style={{ transform: `translateX(${-W * leave}px)` }}
    >
      <div style={{ ...fill, transform: `scale(${1 + hit})` }}>
        <Plate
          id="my-acili"
          t={t - CUT.bol}
          box={FRAME}
          canvas={[1296, 2304]}
          view={view(
            [1.04, 0.48, 0.52],
            [1.16, 0.53, 0.52],
            (t - CUT.bol) / 1.8,
          )}
          move={{
            ...drift(1.8, 1),
            dolly: [
              [0, 0],
              [1.8, 0.16],
            ],
            heading: [0.5, 0.6],
          }}
        />
      </div>
      <div
        style={{
          ...fill,
          background:
            "linear-gradient(180deg, rgba(20,22,70,0.78) 0%, rgba(20,22,70,0.62) 40%, rgba(20,22,70,0.12) 62%, rgba(20,22,70,0.3) 100%)",
        }}
      />
      <Slam
        t={t - SAY.bolCesit}
        out={CUT.cati - 0.2 - SAY.bolCesit}
        y={470}
        size={168}
        words={[
          { text: "Bol", at: 0 },
          { text: "çeşit.", at: 0.2 },
        ]}
      />
      <Slam
        t={t - SAY.uygunFiyat}
        out={CUT.cati - 0.2 - SAY.uygunFiyat}
        y={690}
        size={124}
        boxed
        words={[
          { text: "Uygun", at: 0 },
          { text: "fiyat.", at: 0.24, accent: true },
        ]}
      />
    </Streak>
  );
};

// --- 19.25 - 21.0  The whole shop, travelling along the pavement -------------
export const Cati: Scene = ({ t }) => {
  if (t < CUT.cati - 0.14 || t >= CUT.renk + 0.16) {
    return null;
  }
  const enter = prog(t, CUT.cati - 0.14, 0.28, inOut);
  const leave = prog(t, CUT.renk - 0.14, 0.28, inOut);
  return (
    <Streak
      id="cati"
      x={bump(t, CUT.cati - 0.14, CUT.cati + 0.14) * 46}
      y={bump(t, CUT.renk - 0.14, CUT.renk + 0.14) * 46}
      style={{
        transform: `translate(${W * (1 - enter)}px, ${-H * leave}px)`,
      }}
    >
      <Plate
        id="my-genis"
        t={t - CUT.cati}
        box={FRAME}
        canvas={[3410, 1920]}
        view={view([1, 0.28, 0.5], [1, 0.67, 0.5], (t - CUT.cati + 0.2) / 2.15)}
        move={{
          panX: [
            [-0.2, -0.02],
            [1.95, 0.02],
          ],
          parallax: 0.04,
          handheld: 0.2,
        }}
      />
      <Shade top={0.25} bottom={0.4} />
      <Chip
        t={t - SAY.cati}
        out={CUT.renk - 0.22 - SAY.cati}
        text="Hepsi tek çatı altında"
        x={W / 2}
        y={1120}
        align="center"
        size={58}
        tone="white"
      />
    </Streak>
  );
};

// --- 21.0 - 23.75  A wall of the shop's goods, columns running both ways -----
const TILE_W = 400;
const TILE_H = 560;
const TILE_GAP = 20;
type Tile = readonly [file: string, zoom: number, x: number, y: number];
const COLUMNS: readonly (readonly Tile[])[] = [
  [
    ["my-kavanoz", 1.1, 0.5, 0.2],
    ["my-sepet", 1.0, 0.5, 0.25],
    ["my-simit", 1.15, 0.5, 0.25],
    ["my-tencere", 1.5, 0.5, 0.3],
    ["my-saklama", 1.3, 0.4, 0.55],
  ],
  [
    ["my-firca", 1.0, 0.5, 0.3],
    ["my-tabak", 1.3, 0.5, 0.12],
    ["my-kova", 1.9, 0.95, 0.5],
    ["my-top", 1.15, 0.6, 0.12],
    ["my-kavanoz", 1.6, 0.6, 0.75],
  ],
  [
    ["my-saklama", 1.1, 0.75, 0.2],
    ["my-simit", 1.5, 0.3, 0.6],
    ["my-firca", 1.5, 0.3, 0.75],
    ["my-sepet", 1.35, 0.5, 0.85],
    ["my-tabak", 1.6, 0.8, 0.45],
  ],
];
/** Five columns cover the tilted frame; the outer two repeat inner ones. */
const WALL = [COLUMNS[1], COLUMNS[0], COLUMNS[1], COLUMNS[2], COLUMNS[0]];

export const Duvar: Scene = ({ t }) => {
  if (t < CUT.renk - 0.14 || t >= CUT.gelin) {
    return null;
  }
  const enter = prog(t, CUT.renk - 0.14, 0.28, inOut);
  const through = prog(t, CUT.gelin - 0.26, 0.26, inExpo);
  const local = t - CUT.renk;
  // The wall arrives fast and settles into a steady roll.
  const roll = 150 * local + 260 * prog(local, -0.14, 0.9);
  const loop = COLUMNS[0].length * (TILE_H + TILE_GAP);
  return (
    <Streak
      id="duvar"
      y={bump(t, CUT.renk - 0.14, CUT.renk + 0.14) * 46}
      style={{
        transform: `translateY(${H * (1 - enter)}px)`,
        background: BRAND.blueDeep,
      }}
    >
      <div
        style={{
          ...fill,
          transform: `scale(${lerp(1, 2.1, through)})`,
          filter: through > 0.01 ? `blur(${through * 16}px)` : undefined,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: W / 2,
            top: H / 2,
            transform: `rotate(-9deg) scale(${lerp(
              1.12,
              1.04,
              prog(local, 0, 2.75, (x) => x),
            )})`,
          }}
        >
          {WALL.map((column, c) => {
            const direction = c % 2 === 0 ? -1 : 1;
            const shift = (((direction * roll + c * 330) % loop) + loop) % loop;
            return [...column, ...column].map(([file, zoom, px, py], k) => {
              const y = k * (TILE_H + TILE_GAP) + shift - loop - TILE_H / 2;
              if (y < -1500 || y > 1500) {
                return null;
              }
              return (
                <div
                  key={`${c}-${k}`}
                  style={{
                    position: "absolute",
                    left: (c - 2) * (TILE_W + TILE_GAP) - TILE_W / 2,
                    top: y,
                    width: TILE_W,
                    height: TILE_H,
                    overflow: "hidden",
                    borderRadius: 26,
                    boxShadow: "0 18px 50px rgba(0,0,0,0.4)",
                    background: BRAND.blue,
                  }}
                >
                  <Img
                    src={staticFile(`studio/plates/${file}.jpg`)}
                    style={{
                      position: "absolute",
                      width: TILE_W * zoom,
                      left: -(TILE_W * zoom - TILE_W) * px,
                      top: -((TILE_W * zoom * 16) / 9 - TILE_H) * py,
                    }}
                  />
                </div>
              );
            });
          })}
        </div>
      </div>
      <Shade top={0.3} bottom={0.3} />
    </Streak>
  );
};

// --- 23.75 - 26.25  "Gelin, gezin": walking up to the shop -------------------
export const Sokak: Scene = ({ t }) => {
  if (t < CUT.gelin || t >= CUT.final + 0.1) {
    return null;
  }
  const arrive = prog(t, CUT.gelin, 0.4);
  return (
    <div
      style={{
        ...fill,
        transform: `scale(${lerp(1.4, 1, arrive)})`,
        filter: arrive < 0.99 ? `blur(${(1 - arrive) * 14}px)` : undefined,
      }}
    >
      <Plate
        id="my-sokak"
        t={t - CUT.gelin}
        box={FRAME}
        canvas={[1152, 2048]}
        view={view([1.0, 0.5, 0.5], [1.3, 0.58, 0.45], (t - CUT.gelin) / 2.6)}
        move={{
          ...drift(2.6, 1),
          dolly: [
            [0, 0],
            [2.6, 0.09],
          ],
          heading: [0.7, 0.36],
          handheld: 0.5,
        }}
      />
      <Shade top={0.15} bottom={0.3} />
    </div>
  );
};

// --- 26.25 - 32.5  The owner in front of his shop, then the brand ------------
const OWNER_W = 740;
const OWNER_H = Math.round((OWNER_W * 1228) / 759);
/** The brand part of the real sign, as a fraction of tabela.png. */
const SIGN = {
  x0: 0.0487,
  x1: 0.5855,
  y0: 0.045,
  y1: 0.759,
  w: 2258,
  h: 398,
  /** Where the sign's product drawings begin, inside that crop. */
  cut: [0.9224, 0.5176],
} as const;

export const BrandCard: React.FC<{
  readonly width: number;
  readonly style?: React.CSSProperties;
  readonly shine?: number;
}> = ({ width, style, shine = -1 }) => {
  const pad = 12;
  const inner = width - pad * 2;
  const scale = inner / ((SIGN.x1 - SIGN.x0) * SIGN.w);
  const innerH = (SIGN.y1 - SIGN.y0) * SIGN.h * scale;
  const clipX = SIGN.x1 * SIGN.w * scale;
  const cutX = (SIGN.x0 + (SIGN.x1 - SIGN.x0) * SIGN.cut[0]) * SIGN.w * scale;
  const clipY = (SIGN.y0 + (SIGN.y1 - SIGN.y0) * SIGN.cut[1]) * SIGN.h * scale;
  return (
    <div
      style={{
        position: "absolute",
        width,
        height: innerH + pad * 2,
        background: BRAND.white,
        borderRadius: 30,
        boxShadow: "0 24px 70px rgba(8,10,40,0.5)",
        overflow: "hidden",
        ...style,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: pad,
          top: pad,
          width: inner,
          height: innerH,
          overflow: "hidden",
          borderRadius: 20,
          // Behind the stepped crop: the board's own white at that corner.
          background: "#e4e1e4",
        }}
      >
        <Img
          src={staticFile(`${DIR}/tabela.png`)}
          style={{
            position: "absolute",
            width: SIGN.w * scale,
            left: -SIGN.x0 * SIGN.w * scale,
            top: -SIGN.y0 * SIGN.h * scale,
            // The crop steps around the product drawings beside the name.
            clipPath: `polygon(0 0, ${clipX}px 0, ${clipX}px ${clipY}px, ${cutX}px ${clipY}px, ${cutX}px 100%, 0 100%)`,
          }}
        />
      </div>
      {shine >= 0 && shine <= 1 ? (
        <div
          style={{
            position: "absolute",
            top: -40,
            bottom: -40,
            width: 180,
            left: lerp(-260, width + 80, shine),
            transform: "skewX(-20deg)",
            background:
              "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.75) 50%, rgba(255,255,255,0) 100%)",
          }}
        />
      ) : null}
    </div>
  );
};

/**
 * The owner's portrait, cut out of his own photograph. The file is private
 * material (see ads/my-ucuzluk-pazari/BENIOKU.md): without it the shot is
 * simply the shop front.
 */
export const Owner: React.FC<{
  readonly file: string;
  readonly scale?: number;
  readonly y?: number;
  readonly opacity?: number;
}> = ({ file, scale = 1, y = 0, opacity = 1 }) => (
  <Img
    src={staticFile(file)}
    style={{
      position: "absolute",
      width: OWNER_W,
      height: OWNER_H,
      left: (W - OWNER_W) / 2 + 10,
      top: H - OWNER_H + 8,
      opacity,
      transformOrigin: "50% 100%",
      transform: `translateY(${y}px) scale(${scale})`,
      // Only a level match with the daylight behind him; the face is untouched.
      filter:
        "brightness(1.07) contrast(1.03) drop-shadow(0 24px 50px rgba(0,0,0,0.42))",
    }}
  />
);

export type ContactLine = { readonly name: string; readonly phone: string };

const Contact: React.FC<{
  readonly t: number;
  readonly contact: ContactLine;
}> = ({ t, contact }) => {
  if (t < 0 || (!contact.name && !contact.phone)) {
    return null;
  }
  const open = prog(t, 0, 0.5);
  return (
    <div
      style={{
        position: "absolute",
        left: 90,
        width: 900,
        top: 1108,
        height: 132,
        clipPath: `inset(0 ${100 - open * 100}% 0 0 round 26px)`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: BRAND.blue,
          borderRadius: 26,
          borderLeft: `16px solid ${BRAND.yellow}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 38px 0 30px",
          fontFamily: FONT_STACK,
          whiteSpace: "nowrap",
        }}
      >
        <span
          style={{
            color: BRAND.white,
            fontWeight: 700,
            fontSize: 46,
            letterSpacing: "-0.01em",
            transform: `translateX(${lerp(-60, 0, prog(t, 0.1, 0.5))}px)`,
          }}
        >
          {contact.name}
        </span>
        <span
          style={{
            color: BRAND.yellow,
            fontWeight: 900,
            fontSize: 60,
            letterSpacing: "-0.01em",
            fontVariantNumeric: "tabular-nums",
            transform: `translateX(${lerp(-60, 0, prog(t, 0.18, 0.5))}px)`,
          }}
        >
          {contact.phone}
        </span>
      </div>
    </div>
  );
};

export const Slogan: React.FC<{ readonly t: number; readonly y: number }> = ({
  t,
  y,
}) => {
  if (t < 0) {
    return null;
  }
  const open = prog(t, 0, 0.45);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        width: W,
        top: y,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          background: BRAND.yellow,
          color: BRAND.blueDeep,
          fontFamily: FONT_STACK,
          fontWeight: 800,
          fontSize: 56,
          lineHeight: 1,
          letterSpacing: "-0.015em",
          padding: "22px 34px 26px",
          borderRadius: 24,
          whiteSpace: "nowrap",
          boxShadow: "0 16px 44px rgba(8,10,40,0.45)",
          clipPath: `inset(0 ${50 - open * 50}% 0 ${50 - open * 50}% round 24px)`,
        }}
      >
        <span
          style={{
            display: "inline-block",
            transform: `scale(${lerp(0.86, 1, prog(t, 0.05, 0.5, overshoot))})`,
          }}
        >
          Alışverişin hesaplı adresi!
        </span>
      </div>
    </div>
  );
};

const BRAND_AT = 27.5;
const CONTACT_AT = 28.45;

export const Final: React.FC<{
  readonly t: number;
  readonly owner: string;
  readonly contact: ContactLine;
}> = ({ t, owner, contact }) => {
  if (t < CUT.final) {
    return null;
  }
  const local = t - CUT.final;
  const arrive = prog(t, CUT.final, 0.5);
  const drift = clamp01(local / 6.25);
  const card = prog(t, BRAND_AT, 0.55, overshoot);
  const cardIn = prog(t, BRAND_AT, 0.2);
  return (
    <div style={fill}>
      <div
        style={{
          ...fill,
          transform: `scale(${lerp(1.22, 1.06, arrive) + 0.03 * drift})`,
          filter: "blur(5px) brightness(0.84) saturate(1.05)",
        }}
      >
        <Plate
          id="my-cephe"
          t={local}
          box={FRAME}
          canvas={[2454, 1920]}
          view={{ zoom: 1.3, cx: 0.34, cy: 0.6 }}
          move={{
            dolly: [
              [0, 0],
              [6.3, 0.12],
            ],
            heading: [0.34, 0.6],
            handheld: 0.2,
          }}
        />
      </div>
      <div
        style={{
          ...fill,
          background:
            "linear-gradient(180deg, rgba(20,22,70,0.5) 0%, rgba(20,22,70,0.12) 36%, rgba(20,22,70,0) 60%, rgba(14,16,52,0.55) 100%)",
        }}
      />
      {owner ? (
        <Owner
          file={owner}
          scale={lerp(1.0, 1.025, drift)}
          y={lerp(170, 0, arrive)}
          opacity={clamp01(local / 0.18)}
        />
      ) : null}
      <Slam
        t={t - SAY.bekliyoruz}
        out={BRAND_AT - 0.12 - SAY.bekliyoruz}
        y={310}
        size={128}
        words={[
          { text: "Sizi", at: 0 },
          { text: "de", at: 0.16 },
        ]}
      />
      <Slam
        t={t - SAY.bekliyoruz}
        out={BRAND_AT - 0.12 - SAY.bekliyoruz}
        y={456}
        size={128}
        boxed
        words={[{ text: "bekliyoruz!", at: 0.34, accent: true }]}
      />
      {t >= BRAND_AT ? (
        <BrandCard
          width={880}
          shine={(t - BRAND_AT - 0.45) / 0.7}
          style={{
            left: 100,
            top: 286,
            opacity: cardIn,
            transformOrigin: "50% 0%",
            transform: `translateY(${lerp(-260, 0, card)}px) rotate(${lerp(-5, 0, card)}deg)`,
          }}
        />
      ) : null}
      <Slogan t={t - SAY.slogan} y={578} />
      <Contact t={t - CONTACT_AT} contact={contact} />
    </div>
  );
};

/** One frame of light when the street gives way to the owner. */
export const Flash: Scene = ({ t }) => {
  const up = prog(t, CUT.final - 0.1, 0.1, inExpo);
  const down = prog(t, CUT.final, 0.45, outExpo);
  const level = t < CUT.final ? up : 1 - down;
  if (level <= 0.002) {
    return null;
  }
  return <div style={{ ...fill, background: "#fffdf2", opacity: level }} />;
};
