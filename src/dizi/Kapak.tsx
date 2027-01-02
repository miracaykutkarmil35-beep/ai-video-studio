import type React from "react";
import { useMemo } from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { FontGate, FONT_STACK } from "../engine/fonts";
import { buildFilm } from "./engine/film";
import { Stage3D } from "./engine/Stage3D";
import type { ConformedPlan } from "./plan";

export type KapakProps = { readonly plan: ConformedPlan; readonly diziAdi: string };

/** The episode's cover: a frame of the film itself, with its title. */
export const Kapak: React.FC<KapakProps> = ({ plan, diziAdi }) => {
  const { width, height } = useVideoConfig();
  const build = useMemo(() => buildFilm(plan), [plan]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <FontGate>
        <Stage3D t={plan.kapak.at} width={width} height={height} build={build} />
        <AbsoluteFill
          style={{
            background:
              "linear-gradient(180deg, rgba(5,8,14,0.72) 0%, rgba(5,8,14,0) 30%, rgba(5,8,14,0) 52%, rgba(5,8,14,0.9) 88%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 90,
            right: 90,
            top: 290,
            fontFamily: FONT_STACK,
            color: "#ffffff",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: "0.2em", color: "#ffd166" }}>
            {plan.kapak.ust}
          </div>
          <div
            style={{
              marginTop: 14,
              fontSize: 34,
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              opacity: 0.85,
            }}
          >
            {diziAdi}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 90,
            right: 90,
            bottom: 700,
            fontFamily: FONT_STACK,
            fontWeight: 900,
            fontSize: 104,
            lineHeight: 1.04,
            letterSpacing: "-0.02em",
            color: "#ffffff",
            textAlign: "center",
            textShadow: "0 6px 30px rgba(0,0,0,0.75)",
          }}
        >
          {plan.kapak.baslik}
        </div>
      </FontGate>
    </AbsoluteFill>
  );
};
