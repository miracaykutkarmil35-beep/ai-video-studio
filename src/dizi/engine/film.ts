import * as THREE from "three";
import type { ConformedPlan, Point, Shot, Track } from "../plan";
import { perform, type StageContext } from "./actor";
import { loadCharacter, loadMotions } from "./assets";
import { Human } from "./human";
import { PhoneScreen, type PhoneState } from "./phone";
import { smooth, wobble } from "./pose";
import { keyWithTag, phone as phoneProp } from "./props";
import { buildOfis } from "./sets/ofis";
import type { StageSet } from "./sets/types";
import { reflections, type Build } from "./Stage3D";
import { painted } from "./textures";

/** The set library: every location an episode may name. */
export const SETS: Record<string, () => StageSet> = {
  ofis: buildOfis,
};

const track = (keys: Track | undefined, t: number, fallback: number) => {
  if (!keys || keys.length === 0) {
    return fallback;
  }
  if (t <= keys[0][0]) {
    return keys[0][1];
  }
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1] = keys[i];
      return v0 + (v1 - v0) * smooth((t - t0) / Math.max(t1 - t0, 1e-6));
    }
  }
  return keys[keys.length - 1][1];
};

type Placement = { pos: THREE.Vector3; quat: THREE.Quaternion };

const tagLabel = (text: string) =>
  painted(
    `tag-${text}`,
    256,
    (ctx, size) => {
      ctx.fillStyle = "#f3efe4";
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = "#1f2a44";
      ctx.font = `700 ${size * 0.36}px "Inter Variable", "Inter", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, size / 2, size / 2);
    },
    [1, 1],
  );

/**
 * Turn an episode plan into a film the stage can draw.
 * Nothing here remembers the previous frame: each call to `update` places
 * every actor, prop, light and the camera from the plan and the time alone.
 */
export const buildFilm =
  (plan: ConformedPlan): Build =>
  async (renderer) => {
    const motions = await loadMotions();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0b1020");
    scene.environment = reflections(renderer);
    scene.environmentIntensity = 0.3;

    const sets = new Map<string, StageSet>();
    for (const shot of plan.shots) {
      if (!sets.has(shot.set)) {
        const make = SETS[shot.set];
        if (!make) {
          throw new Error(`Unknown set ${shot.set}`);
        }
        const set = make();
        sets.set(shot.set, set);
        scene.add(set.group);
      }
    }

    const actors = new Map<string, { human: Human; seed: number }>();
    for (const [index, member] of plan.cast.entries()) {
      const object = await loadCharacter(member.karakter);
      scene.add(object);
      actors.set(member.id, {
        human: new Human(object, motions.faceUnits),
        seed: index + 1,
      });
    }

    // Props.
    const screen = new PhoneScreen();
    const props = new Map<string, THREE.Object3D>();
    const ensureProp = (name: string) => {
      let prop = props.get(name);
      if (!prop) {
        if (name === "telefon") {
          prop = phoneProp(screen.texture).group;
        } else if (name.startsWith("anahtar")) {
          prop = keyWithTag(tagLabel(plan.etiketler?.[name] ?? ""));
        } else {
          throw new Error(`Unknown prop ${name}`);
        }
        props.set(name, prop);
        scene.add(prop);
      }
      return prop;
    };
    for (const shot of plan.shots) {
      for (const name of Object.keys(shot.props ?? {})) {
        ensureProp(name);
      }
    }
    const phoneLight = new THREE.PointLight("#dfe8ff", 0, 1.6, 1.6);
    scene.add(phoneLight);

    const thread: PhoneState | null = plan.telefon
      ? {
          mode: "off",
          sender: plan.telefon.sender,
          clock: plan.telefon.clock,
          messages: plan.telefon.messages.map((m) => ({ ...m, at: m.at as number })),
          typing: (plan.telefon.typing ?? []).map(([a, b]) => [a as number, b as number] as const),
          draft: (plan.telefon.draft ?? []).map((d) => ({
            from: d.from as number,
            to: d.to as number,
            text: d.text,
          })),
        }
      : null;

    const camera = new THREE.PerspectiveCamera(35, 9 / 16, 0.03, 400);
    const shots = plan.shots.map((shot) => ({ ...shot, start: shot.start as number }));

    const shotAt = (t: number) => {
      let current = shots[0];
      for (const shot of shots) {
        if (shot.start <= t + 1e-6) {
          current = shot;
        }
      }
      return current;
    };

    /** Where a prop is when an actor holds it. */
    const held = (name: string, human: Human, side: "L" | "R"): Placement => {
      const palm = human.palm(side);
      if (name === "telefon") {
        // A phone stands in the hand: its top towards the index finger's
        // side, the fingers behind it, the screen facing out of the palm.
        const z = palm.normal.clone().normalize();
        // The phone lies diagonally across the hand, as phones do: its top
        // between the thumb's side and the fingertips.
        const up = palm.radial
          .clone()
          .multiplyScalar(Math.cos(0.6))
          .addScaledVector(palm.fingers, Math.sin(0.6));
        const y = up.addScaledVector(z, -up.dot(z)).normalize();
        const x = y.clone().cross(z);
        const quat = new THREE.Quaternion().setFromRotationMatrix(
          new THREE.Matrix4().makeBasis(x, y, z),
        );
        const pos = palm.pos.clone().addScaledVector(z, 0.016).addScaledVector(y, 0.07);
        return { pos, quat };
      }
      // Small things hang from the fingertips, label away from the holder.
      const back = palm.normal.clone().setY(0).normalize().negate();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), back);
      const pos = palm.pos
        .clone()
        .addScaledVector(palm.fingers, 0.05)
        .addScaledVector(palm.normal, 0.035)
        .add(new THREE.Vector3(0, -0.03, 0));
      return { pos, quat };
    };

    const update = (t: number) => {
      const shot: Shot & { start: number } = shotAt(t);
      const local = t - shot.start;
      const set = sets.get(shot.set)!;
      for (const [name, other] of sets) {
        other.group.visible = name === shot.set;
      }
      const state: Record<string, number> = { ...set.defaults };
      for (const [name, keys] of Object.entries(shot.durum ?? {})) {
        state[name] = track(keys, local, state[name] ?? 0);
      }
      set.update(state, t);
      const where = set.locate(state);

      const propPlace = new Map<string, Placement>();
      const placeProps = () => {
        for (const [name, object] of props) {
          const keys = shot.props?.[name];
          if (!keys) {
            object.visible = false;
            continue;
          }
          object.visible = true;
          const resolve = (yer: string): Placement => {
            const [who, part] = yer.split(".");
            const actor = actors.get(who);
            if (actor && (part === "sag" || part === "sol")) {
              return held(name, actor.human, part === "sag" ? "R" : "L");
            }
            const rest = where.rests[yer];
            if (!rest) {
              throw new Error(`${shot.id}: prop ${name} has no place "${yer}"`);
            }
            return rest;
          };
          let index = 0;
          for (let i = 0; i < keys.length; i++) {
            if (keys[i].t <= local) {
              index = i;
            }
          }
          const now = resolve(keys[index].yer);
          let place = now;
          if (index > 0) {
            const w = smooth((local - keys[index].t) / 0.3);
            if (w < 1) {
              const before = resolve(keys[index - 1].yer);
              place = {
                pos: before.pos.clone().lerp(now.pos, w),
                quat: before.quat.clone().slerp(now.quat, w),
              };
            }
          }
          object.position.copy(place.pos);
          object.quaternion.copy(place.quat);
          propPlace.set(name, place);
        }
      };

      const locate = (point: Point): THREE.Vector3 | null => {
        if (Array.isArray(point)) {
          return new THREE.Vector3(point[0], point[1], point[2]);
        }
        if (typeof point === "object") {
          const ref = point as { ref: string; add: readonly [number, number, number] };
          const base = locate(ref.ref);
          return base ? base.add(new THREE.Vector3(...ref.add)) : null;
        }
        const name = point as string;
        if (name.startsWith("anchor:")) {
          return where.anchors[name.slice(7)]?.clone() ?? null;
        }
        if (name.startsWith("prop:")) {
          return propPlace.get(name.slice(5))?.pos.clone() ?? null;
        }
        const [who, part] = name.split(".");
        const actor = actors.get(who);
        if (!actor) {
          throw new Error(`${shot.id}: cannot find "${name}"`);
        }
        const s = actor.human.skeleton;
        switch (part) {
          case "bas":
            return actor.human.eyesPoint();
          case "gogus":
            return s.position("spine02");
          case "el-sag":
            return actor.human.palm("R").pos;
          case "el-sol":
            return actor.human.palm("L").pos;
          case "kalca":
            return s.rootPos.clone();
          default:
            throw new Error(`${shot.id}: unknown part in "${name}"`);
        }
      };
      const ctx: StageContext = { seats: set.seats, marks: set.marks, locate };

      // Two passes: the first places bodies so that props in hands have a
      // position; the second lets eyes and hands aim at those props.
      for (let pass = 0; pass < 2; pass++) {
        for (const [id, actor] of actors) {
          const direction = shot.actors.find((a) => a.id === id);
          actor.human.object.visible = Boolean(direction);
          if (!direction) {
            continue;
          }
          const solved = perform(actor.human, direction.keys, local, t, ctx, actor.seed);
          actor.human.solve(solved.a, solved.b, solved.w, solved.performance);
        }
        placeProps();
      }

      if (thread) {
        const mode = shot.ekran === "sohbet" ? "chat" : shot.ekran === "kilit" ? "lock" : "off";
        screen.draw({ ...thread, mode }, t);
        const phonePlace = propPlace.get("telefon");
        if (phonePlace) {
          const out = new THREE.Vector3(0, 0, 1).applyQuaternion(phonePlace.quat);
          phoneLight.position.copy(phonePlace.pos).addScaledVector(out, 0.3);
          phoneLight.intensity = screen.level * 0.1;
        } else {
          phoneLight.intensity = 0;
        }
      }

      // Camera: eased between its keys, with a trace of hand-held life.
      const keys = shot.camera.keys;
      let k = 0;
      for (let i = 0; i < keys.length; i++) {
        if (keys[i].t <= local) {
          k = i;
        }
      }
      const from = keys[k];
      const to = keys[Math.min(k + 1, keys.length - 1)];
      const span = Math.max(to.t - from.t, 1e-6);
      const w = to === from ? 0 : smooth((local - from.t) / span);
      const need = (point: Point) => {
        const found = locate(point);
        if (!found) {
          throw new Error(`${shot.id}: camera point cannot be found`);
        }
        return found;
      };
      const pos = need(from.pos).lerp(need(to.pos), w);
      const at = need(from.at).lerp(need(to.at), w);
      const sway = (shot.camera.sallanti ?? 0.3) * 0.006;
      pos.x += wobble(t * 0.7, 21) * sway;
      pos.y += wobble(t * 0.8, 22) * sway;
      at.x += wobble(t * 0.6, 23) * sway * 1.5;
      at.y += wobble(t * 0.65, 24) * sway * 1.5;
      camera.fov = from.fov + (to.fov - from.fov) * w;
      camera.position.copy(pos);
      camera.up.set(0, 1, 0);
      camera.lookAt(at);
      return { scene, camera, exposure: 1.1 };
    };

    return { update };
  };
