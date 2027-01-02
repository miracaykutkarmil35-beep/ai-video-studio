import { Composition, Folder, Still } from "remotion";
import {
  MYUcuzlukKapak,
  MYUcuzlukPazari,
  myUcuzlukSchema,
} from "./films/my-ucuzluk-pazari/MYUcuzlukPazari";
import {
  FPS as MY_FPS,
  FRAMES as MY_FRAMES,
} from "./films/my-ucuzluk-pazari/timeline";
import { HomeHealthReel } from "./films/home-health-reel/HomeHealthReel";
import { homeHealthReelSchema } from "./films/home-health-reel/schema";
import {
  WhatIf200Cover,
  whatIf200CoverSchema,
} from "./films/what-if-200/Cover";
import { whatIf200Schema } from "./films/what-if-200/schema";
import { FILM_FPS, FILM_SECONDS } from "./films/what-if-200/timeline";
import { WhatIf200 } from "./films/what-if-200/WhatIf200";
import episode002 from "../studio/productions/ep-002-dunyanin-halkalari/plan.json";
import { StudioFilm, studioFilmSchema } from "./studio/film/StudioFilm";
import { masterFilmPlanSchema } from "./studio/plan/schema";
import { RigTest } from "./dizi/dev/RigTest";
import { Bolum, type BolumProps } from "./dizi/Bolum";
import { Kapak, type KapakProps } from "./dizi/Kapak";
import type { ConformedPlan } from "./dizi/plan";
import yanlisNumara01 from "../dizi/diziler/yanlis-numara/bolum-01.json";

/**
 * Every film is a template; every brand is a set of props.
 *
 * To make the same film for another brand, either duplicate a <Composition>
 * below with new `defaultProps`, or render with `--props=brands/<brand>.json`.
 */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="MYUcuzlukPazari">
        <Composition
          id="MYUcuzlukPazari"
          component={MYUcuzlukPazari}
          schema={myUcuzlukSchema}
          width={1080}
          height={1920}
          fps={MY_FPS}
          durationInFrames={MY_FRAMES}
          defaultProps={{
            showSafeArea: false,
            mute: false,
            owner: "",
            contact: { name: "", phone: "" },
          }}
        />
        <Still
          id="MYUcuzlukKapak"
          component={MYUcuzlukKapak}
          schema={myUcuzlukSchema}
          width={1080}
          height={1920}
          defaultProps={{
            showSafeArea: false,
            mute: true,
            owner: "",
            contact: { name: "", phone: "" },
          }}
        />
      </Folder>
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
      <Folder name="YaSoyleOlsaydi">
        <Composition
          id="YaSoyleOlsaydi01"
          component={WhatIf200}
          schema={whatIf200Schema}
          width={1080}
          height={1920}
          fps={FILM_FPS}
          durationInFrames={FILM_FPS * FILM_SECONDS}
          defaultProps={{
            series: {
              title: "YA ŞÖYLE OLSAYDI?",
              episode: "BÖLÜM 01",
              disclaimer: "VARSAYIMSAL SENARYO",
              questionsDisclaimer: "OLASI SORULAR · KESİN DEĞİL",
            },
            palette: {
              night: "#050B1A",
              ice: "#EAF2FF",
              muted: "#8FA3BF",
              gold: "#F5C26B",
              goldDeep: "#E08A3C",
              blue: "#5FA8FF",
            },
            hook: {
              number: "200",
              before: "Ya insanlar",
              unit: "yıl",
              after: "yaşayabilseydi?",
            },
            lifespan: {
              lead: "80 yaş,",
              lines: ["hayatın yarısı", "bile olmazdı."],
              unitLabel: "YAŞ",
              halfLabel: "YARISI",
            },
            careers: {
              lead: "Bir ömre",
              lines: ["kaç farklı kariyer", "sığardı?"],
              spanLabel: "BİR ÖMÜR",
              totalLabel: "200 YIL",
              items: [
                { label: "Öğretmen", icon: "book" },
                { label: "Mimar", icon: "compass" },
                { label: "Sanatçı", icon: "brush" },
                { label: "Bilim insanı", icon: "flask" },
                { label: "Kaşif", icon: "rocket" },
              ],
            },
            family: {
              lead: "Belki de torunlarımızın",
              headline: "torunlarını tanırdık.",
              generations: [
                ["BİZ"],
                ["ÇOCUKLAR"],
                ["TORUNLAR"],
                ["TORUNLARIN", "ÇOCUKLARI"],
                ["TORUNLARIN", "TORUNLARI"],
              ],
            },
            questions: {
              population: {
                label: "NÜFUS · KONUT",
                text: "Daha fazla insan?",
              },
              resources: {
                label: "DOĞAL KAYNAKLAR",
                text: "Daha az kaynak?",
              },
              retirement: {
                label: "EMEKLİLİK",
                text: "Emeklilik kaç yaşında?",
              },
            },
            finale: {
              lead: "Peki, daha uzun yaşamak…",
              question: "Daha iyi yaşamak mı demek?",
              ask: ["Sen 200 yıl", "yaşamak ister miydin?"],
            },
            voiceover: { enabled: true, volume: 1 },
            music: { enabled: true, volume: 0.72, duck: 0.42 },
            captions: true,
            motionBlur: { enabled: true, samples: 8, shutterAngle: 180 },
            showSafeArea: false,
          }}
        />
        <Still
          id="YaSoyleOlsaydi01Kapak"
          component={WhatIf200Cover}
          schema={whatIf200CoverSchema}
          width={1080}
          height={1920}
          defaultProps={{
            series: "YA ŞÖYLE OLSAYDI?",
            episode: "BÖLÜM 01",
            before: "Ya insanlar",
            number: "200",
            after: "yıl yaşayabilseydi?",
            disclaimer: "VARSAYIMSAL SENARYO",
            night: "#050B1A",
            ice: "#EAF2FF",
            gold: "#F5C26B",
          }}
        />
      </Folder>
      <Folder name="Dizi">
        <Still
          id="DiziKapak"
          component={Kapak}
          width={1080}
          height={1920}
          defaultProps={
            {
              plan: yanlisNumara01 as unknown as ConformedPlan,
              diziAdi: "Yanlış Numaradan Gelen Mesaj",
            } satisfies KapakProps
          }
        />
        <Composition
          id="DiziBolum"
          component={Bolum}
          durationInFrames={Math.round((yanlisNumara01 as unknown as ConformedPlan).sure * 30)}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={
            {
              plan: yanlisNumara01 as unknown as ConformedPlan,
              altyazi: true,
              guvenliAlan: false,
            } satisfies BolumProps
          }
          calculateMetadata={({ props }) => ({
            durationInFrames: Math.round(props.plan.sure * 30),
          })}
        />
        <Composition
          id="DiziRigTest"
          component={RigTest}
          durationInFrames={59 * 30}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ character: "emre", view: "genis" }}
        />
      </Folder>
      <Folder name="Studio">
        {/*
          The autonomous studio: one composition, any film. The film itself
          is the Master Film Plan passed as props; size, frame rate and
          length come from the plan.
        */}
        <Composition
          id="StudioFilm"
          component={StudioFilm}
          schema={studioFilmSchema}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={1800}
          defaultProps={{
            plan: masterFilmPlanSchema.parse(episode002),
            narration: null,
            captions: true,
            clean: false,
            cover: false,
            showSafeArea: false,
          }}
          calculateMetadata={({ props }) => ({
            width: props.plan.format.width,
            height: props.plan.format.height,
            fps: props.plan.format.fps,
            durationInFrames: Math.round(
              props.plan.format.durationSeconds * props.plan.format.fps,
            ),
          })}
        />
      </Folder>
    </>
  );
};
