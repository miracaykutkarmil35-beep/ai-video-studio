import { Audio } from "@remotion/media";
import type React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { z } from "zod";
import { SafeAreaGuides } from "../../engine/components/SafeAreaGuides";
import { FONT_STACK, FontGate } from "../../engine/fonts";
import { Plate } from "./Plate";
import {
  Bol,
  BrandCard,
  Cati,
  Cocuk,
  Duvar,
  Ev,
  Final,
  Flash,
  Hook,
  Mutfak,
  Owner,
  Reyonlar,
  Slogan,
  Sokak,
} from "./scenes";
import { BRAND, DIR, FPS } from "./timeline";

export const myUcuzlukSchema = z.object({
  /** Draw the Reels safe area over the picture (checks only). */
  showSafeArea: z.boolean(),
  /** Leave the soundtrack out (frame checks). */
  mute: z.boolean(),
  /**
   * The owner's cut-out portrait, a path under public/. Private material:
   * it and the contact line come from ads/my-ucuzluk-pazari/ozel/props.json
   * at render time and are not part of the repository.
   */
  owner: z.string(),
  contact: z.object({ name: z.string(), phone: z.string() }),
});
export type MYUcuzlukProps = z.infer<typeof myUcuzlukSchema>;

const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      background:
        "radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 58%, rgba(6,8,30,0.28) 100%)",
      pointerEvents: "none",
    }}
  />
);

/**
 * M&Y Ucuzluk Pazarı: a 32.5 s vertical advert built only from the shop's
 * own photographs and the owner's portrait. Every picture is a crop of a real
 * photograph moved as a depth plate; nothing is generated or added.
 *
 *   0.0   the sign and the shop front     "Aradığın ne varsa!"
 *   3.0   kitchen shelves                  "Mutfağınız için!"
 *   7.5   three panels                     "Eviniz için!"
 *  11.0   swim rings, balls                "Çocuklar için!"
 *  14.25  four departments in a grid
 *  17.5   the stalls                       "Bol çeşit. Uygun fiyat."
 *  19.25  the whole shop front
 *  21.0   a wall of goods
 *  23.75  walking up the street
 *  26.25  the owner, the sign, the slogan  "Sizi de bekliyoruz!"
 */
export const MYUcuzlukPazari: React.FC<MYUcuzlukProps> = ({
  showSafeArea,
  mute,
  owner,
  contact,
}) => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill
      style={{ backgroundColor: BRAND.blueDeep, fontFamily: FONT_STACK }}
    >
      <FontGate>
        <Hook t={t} />
        <Mutfak t={t} />
        <Ev t={t} />
        <Cocuk t={t} />
        <Bol t={t} />
        <Reyonlar t={t} />
        <Cati t={t} />
        <Duvar t={t} />
        <Sokak t={t} />
        <Final t={t} owner={owner} contact={contact} />
        <Flash t={t} />
        <Vignette />
      </FontGate>
      {mute ? null : <Audio src={staticFile(`${DIR}/miks.wav`)} />}
      {showSafeArea ? <SafeAreaGuides /> : null}
    </AbsoluteFill>
  );
};

/** Reels cover: the shop, its owner, the sign and the main line. */
export const MYUcuzlukKapak: React.FC<MYUcuzlukProps> = ({
  showSafeArea,
  owner,
}) => (
  <AbsoluteFill
    style={{ backgroundColor: BRAND.blueDeep, fontFamily: FONT_STACK }}
  >
    <FontGate>
      <AbsoluteFill
        style={{
          transform: "scale(1.06)",
          filter: "blur(4px) brightness(0.86) saturate(1.05)",
        }}
      >
        <Plate
          id="my-cephe"
          t={0}
          box={[1080, 1920]}
          canvas={[2454, 1920]}
          view={{ zoom: 1.3, cx: 0.34, cy: 0.6 }}
          move={{ handheld: 0 }}
        />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(20,22,70,0.55) 0%, rgba(20,22,70,0.12) 38%, rgba(20,22,70,0) 60%, rgba(14,16,52,0.55) 100%)",
        }}
      />
      {owner ? <Owner file={owner} /> : null}
      <BrandCard width={880} style={{ left: 100, top: 290 }} />
      <div
        style={{
          position: "absolute",
          left: 90,
          right: 90,
          top: 556,
          textAlign: "center",
          color: BRAND.white,
          fontWeight: 900,
          fontSize: 104,
          lineHeight: 1.0,
          letterSpacing: "-0.03em",
          textShadow:
            "0 6px 30px rgba(8,10,40,0.85), 0 2px 4px rgba(8,10,40,0.7)",
        }}
      >
        Aradığın <span style={{ color: BRAND.yellow }}>ne varsa!</span>
      </div>
      <Slogan t={5} y={1170} />
      <Vignette />
    </FontGate>
    {showSafeArea ? <SafeAreaGuides /> : null}
  </AbsoluteFill>
);
