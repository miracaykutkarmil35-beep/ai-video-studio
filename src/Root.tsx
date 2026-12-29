import { Composition, Folder } from "remotion";
import { HomeHealthReel } from "./films/home-health-reel/HomeHealthReel";
import { homeHealthReelSchema } from "./films/home-health-reel/schema";

/**
 * Every film is a template; every brand is a set of props.
 *
 * To make the same film for another brand, either duplicate a <Composition>
 * below with new `defaultProps`, or render with `--props=brands/<brand>.json`.
 */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Geropital">
        <Composition
          id="GeropitalReel"
          component={HomeHealthReel}
          schema={homeHealthReelSchema}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={750}
          defaultProps={{
            brand: {
              name: "Geropital",
              tagline: "Evinizdeki Hastane",
              url: "geropital.com",
            },
            palette: {
              background: "#000000",
              foreground: "#F5F5F7",
              muted: "#8E8E93",
              clinical: "#BFE3FF",
              warm: "#FFB56B",
              warmDeep: "#FF7A59",
            },
            hook: [
              { text: "Sağlık", tone: "strong" },
              { text: "sadece", tone: "soft" },
              { text: "hastanede", tone: "strong" },
              { text: "mi?", tone: "strong" },
            ],
            reveal: {
              lead: "Artık",
              headline: "evinizde.",
            },
            services: [
              {
                lead: "Evde",
                title: "doktor",
                icon: "stethoscope",
                accent: "#FFB56B",
              },
              {
                lead: "Evde",
                title: "hemşire",
                icon: "ivDrip",
                accent: "#FF8FA3",
              },
              {
                lead: "Evde",
                title: "laboratuvar",
                icon: "testTube",
                accent: "#7DC8FF",
              },
              {
                lead: "Yara",
                title: "bakımı",
                icon: "bandage",
                accent: "#7FE0C2",
              },
            ],
            comfort: [
              { text: "Kendi", tone: "soft" },
              { text: "evinizde,", tone: "strong" },
              { text: "kendi", tone: "soft" },
              { text: "konforunuzda.", tone: "strong" },
            ],
            soundtrack: { enabled: true, volume: 0.9 },
            motionBlur: { enabled: true, samples: 16, shutterAngle: 180 },
            showSafeArea: false,
          }}
        />
      </Folder>
    </>
  );
};
