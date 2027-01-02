import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { cloth, radial, wood } from "./textures";

/**
 * Furniture and hand props, modelled in code. Sizes are in metres and taken
 * from ordinary office furniture, so a character built to human scale sits
 * and reaches correctly without per-prop tuning.
 */

export const matte = (
  colour: string,
  roughness = 0.8,
  metalness = 0,
  map?: THREE.Texture,
) => new THREE.MeshStandardMaterial({ color: colour, roughness, metalness, map });

export const glow = (colour: string, intensity: number, map?: THREE.Texture) =>
  new THREE.MeshStandardMaterial({
    color: "#000000",
    emissive: colour,
    emissiveIntensity: intensity,
    emissiveMap: map,
    roughness: 0.4,
  });

const shadowed = <T extends THREE.Object3D>(object: T, cast = true): T => {
  object.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
    }
  });
  return object;
};

export const box = (
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  radius = 0.006,
) => {
  const r = Math.min(radius, w / 2.01, h / 2.01, d / 2.01);
  const geometry =
    r > 0.0005
      ? new RoundedBoxGeometry(w, h, d, 3, r)
      : new THREE.BoxGeometry(w, h, d);
  return new THREE.Mesh(geometry, material);
};

const cylinder = (
  top: number,
  bottom: number,
  h: number,
  material: THREE.Material,
  segments = 24,
) => new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, segments), material);

const at = <T extends THREE.Object3D>(object: T, x: number, y: number, z: number): T => {
  object.position.set(x, y, z);
  return object;
};

/** A dark soft patch on the floor under furniture, where light cannot reach. */
export const contactShadow = (w: number, d: number, strength = 0.55) => {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({
      map: radial(`rgba(0,0,0,${strength})`, "rgba(0,0,0,0)"),
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.004;
  mesh.renderOrder = 1;
  return mesh;
};

export const DESK = { w: 1.6, d: 0.8, h: 0.74 };

export const desk = (top = "#b89b78") => {
  const group = new THREE.Group();
  const surface = matte("#ffffff", 0.55, 0, wood(top, "#5b4128", [2, 1]));
  const metal = matte("#3a3f46", 0.45, 0.6);
  group.add(at(box(DESK.w, 0.03, DESK.d, surface, 0.008), 0, DESK.h - 0.015, 0));
  for (const x of [-1, 1]) {
    const leg = new THREE.Group();
    leg.add(at(box(0.04, DESK.h - 0.03, 0.04, metal), 0, (DESK.h - 0.03) / 2, -DESK.d / 2 + 0.06));
    leg.add(at(box(0.04, DESK.h - 0.03, 0.04, metal), 0, (DESK.h - 0.03) / 2, DESK.d / 2 - 0.06));
    leg.add(at(box(0.04, 0.03, DESK.d - 0.08, metal), 0, 0.015, 0));
    leg.position.x = x * (DESK.w / 2 - 0.05);
    group.add(leg);
  }
  group.add(at(box(DESK.w - 0.14, 0.32, 0.018, matte("#4a4f57", 0.8)), 0, DESK.h - 0.2, -DESK.d / 2 + 0.05));
  group.add(contactShadow(DESK.w + 0.5, DESK.d + 0.5, 0.45));
  return shadowed(group);
};

/**
 * A three-drawer pedestal. The drawers slide towards +z; `drawers[i]`
 * is moved by the set to open one.
 */
export const pedestal = () => {
  const group = new THREE.Group();
  const shell = matte("#d5d7da", 0.6, 0.1);
  const front = matte("#e4e6e8", 0.5, 0.1);
  const w = 0.42;
  const d = 0.56;
  const h = 0.6;
  group.add(at(box(w, 0.02, d, shell), 0, h - 0.01, 0));
  group.add(at(box(w, 0.02, d, shell), 0, 0.05, 0));
  group.add(at(box(0.02, h - 0.05, d, shell), -w / 2 + 0.01, h / 2 + 0.02, 0));
  group.add(at(box(0.02, h - 0.05, d, shell), w / 2 - 0.01, h / 2 + 0.02, 0));
  group.add(at(box(w, h - 0.05, 0.02, shell), 0, h / 2 + 0.02, -d / 2 + 0.01));
  const drawers: THREE.Group[] = [];
  const heights = [0.13, 0.13, 0.27];
  let y = h - 0.02;
  heights.forEach((dh) => {
    const drawer = new THREE.Group();
    const inside = matte("#9a9da1", 0.8);
    drawer.add(at(box(w - 0.05, dh - 0.012, 0.018, front, 0.004), 0, 0, d / 2 - 0.009));
    drawer.add(at(box(0.12, 0.012, 0.02, matte("#2c3036", 0.4, 0.7), 0.004), 0, 0.01, d / 2 + 0.012));
    drawer.add(at(box(w - 0.07, 0.008, d - 0.06, inside, 0), 0, -dh / 2 + 0.014, -0.01));
    drawer.add(at(box(0.008, dh - 0.03, d - 0.06, inside, 0), -w / 2 + 0.04, 0, -0.01));
    drawer.add(at(box(0.008, dh - 0.03, d - 0.06, inside, 0), w / 2 - 0.04, 0, -0.01));
    drawer.add(at(box(w - 0.07, dh - 0.03, 0.008, inside, 0), 0, 0, -d / 2 + 0.03));
    drawer.position.y = y - dh / 2;
    y -= dh;
    drawers.push(drawer);
    group.add(drawer);
  });
  return { group: shadowed(group), drawers, depth: d, width: w, height: h };
};

export const SEAT_HEIGHT = 0.47;

export const officeChair = (colour = "#2f3a4a") => {
  const group = new THREE.Group();
  const fabric = matte("#ffffff", 0.9, 0, cloth(colour));
  const plastic = matte("#1d1f23", 0.5, 0.2);
  const seat = at(box(0.48, 0.07, 0.46, fabric, 0.03), 0, SEAT_HEIGHT - 0.035, 0);
  const back = at(box(0.44, 0.52, 0.06, fabric, 0.03), 0, SEAT_HEIGHT + 0.33, -0.23);
  back.rotation.x = -0.1;
  group.add(seat, back);
  group.add(at(box(0.05, 0.3, 0.03, plastic), 0, SEAT_HEIGHT + 0.08, -0.25));
  group.add(at(cylinder(0.025, 0.025, SEAT_HEIGHT - 0.12, plastic), 0, (SEAT_HEIGHT - 0.12) / 2 + 0.06, 0));
  for (let i = 0; i < 5; i++) {
    const arm = box(0.3, 0.025, 0.04, plastic);
    const angle = (i / 5) * Math.PI * 2;
    arm.position.set(Math.cos(angle) * 0.15, 0.07, Math.sin(angle) * 0.15);
    arm.rotation.y = -angle;
    group.add(arm);
    group.add(at(cylinder(0.025, 0.025, 0.03, plastic, 12), Math.cos(angle) * 0.29, 0.03, Math.sin(angle) * 0.29));
  }
  for (const x of [-1, 1]) {
    group.add(at(box(0.04, 0.02, 0.26, plastic), x * 0.27, SEAT_HEIGHT + 0.19, -0.03));
    group.add(at(box(0.03, 0.18, 0.03, plastic), x * 0.27, SEAT_HEIGHT + 0.1, -0.1));
  }
  group.add(contactShadow(0.9, 0.9, 0.5));
  return shadowed(group);
};

/** A monitor on its stand; the screen is the emissive plane `screen`. */
export const monitor = (image?: THREE.Texture, brightness = 0.9) => {
  const group = new THREE.Group();
  const shell = matte("#17191c", 0.45, 0.3);
  const w = 0.56;
  const h = 0.33;
  const foot = 0.2;
  group.add(at(box(w + 0.02, h + 0.02, 0.022, shell, 0.008), 0, foot + h / 2, 0));
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    image ? glow("#ffffff", brightness, image) : matte("#07080a", 0.2),
  );
  screen.position.set(0, foot + h / 2, 0.0125);
  group.add(screen);
  group.add(at(box(0.05, foot + 0.04, 0.03, shell), 0, (foot + 0.04) / 2, -0.03));
  group.add(at(box(0.22, 0.012, 0.16, shell), 0, 0.006, -0.03));
  return { group: shadowed(group), screen };
};

export const keyboard = () => {
  const group = new THREE.Group();
  group.add(at(box(0.42, 0.014, 0.13, matte("#24272b", 0.6), 0.005), 0, 0.007, 0));
  const keys = matte("#3a3e44", 0.7);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 14; c++) {
      group.add(at(box(0.024, 0.006, 0.024, keys, 0.002), -0.185 + c * 0.0285, 0.016, -0.045 + r * 0.03));
    }
  }
  return shadowed(group, false);
};

export const mouse = () =>
  shadowed(at(box(0.06, 0.028, 0.1, matte("#24272b", 0.5), 0.012), 0, 0.014, 0), false);

export const mug = (colour = "#b5503c") => {
  const group = new THREE.Group();
  const ceramic = matte(colour, 0.35);
  group.add(at(cylinder(0.04, 0.036, 0.09, ceramic), 0, 0.045, 0));
  group.add(at(cylinder(0.034, 0.034, 0.004, matte("#2b1a10", 0.3)), 0, 0.086, 0));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 16, Math.PI), ceramic);
  handle.position.set(0.04, 0.046, 0);
  handle.rotation.z = -Math.PI / 2;
  group.add(handle);
  return shadowed(group);
};

export const papers = (sheets = 14) => {
  const group = new THREE.Group();
  for (let i = 0; i < sheets; i++) {
    const sheet = box(0.21, 0.0012, 0.297, matte(i % 5 === 0 ? "#e9e4d6" : "#f3f1ec", 0.9), 0);
    sheet.position.set(Math.sin(i * 1.7) * 0.006, 0.001 + i * 0.0012, Math.cos(i * 2.3) * 0.006);
    sheet.rotation.y = Math.sin(i * 3.1) * 0.05;
    group.add(sheet);
  }
  return shadowed(group, false);
};

/** A folder lying flat; the cover colour is what the story refers to. */
export const folder = (colour = "#2f5fa8") => {
  const group = new THREE.Group();
  group.add(at(box(0.24, 0.006, 0.32, matte(colour, 0.7), 0.002), 0, 0.012, 0));
  group.add(at(box(0.225, 0.008, 0.305, matte("#f1efe9", 0.9), 0), 0.004, 0.006, 0));
  group.add(at(box(0.24, 0.003, 0.32, matte(colour, 0.7), 0.001), 0, 0.0015, 0));
  group.add(at(box(0.09, 0.001, 0.035, matte("#f4f2ec", 0.9), 0), 0, 0.0156, -0.09));
  return shadowed(group, false);
};

/** A desk lamp. `bulb` marks where the set hangs its light. */
export const deskLamp = () => {
  const group = new THREE.Group();
  const metal = matte("#2a2d31", 0.4, 0.7);
  group.add(at(cylinder(0.08, 0.09, 0.02, metal), 0, 0.01, 0));
  const lower = at(cylinder(0.008, 0.008, 0.34, metal, 10), 0.05, 0.17, 0);
  lower.rotation.z = -0.3;
  const upper = at(cylinder(0.008, 0.008, 0.3, metal, 10), 0.03, 0.42, 0);
  upper.rotation.z = 0.9;
  group.add(lower, upper);
  const head = new THREE.Group();
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.1, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: "#2a2d31", roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide }),
  );
  head.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), glow("#ffd9a0", 3));
  bulb.position.y = -0.03;
  head.add(bulb);
  head.position.set(-0.1, 0.5, 0);
  head.rotation.z = -0.35;
  group.add(head);
  shadowed(group);
  bulb.castShadow = false;
  shade.castShadow = false;
  return { group, bulb };
};

export const plant = (height = 1.1) => {
  const group = new THREE.Group();
  group.add(at(cylinder(0.17, 0.13, 0.32, matte("#c9c4ba", 0.7)), 0, 0.16, 0));
  group.add(at(cylinder(0.155, 0.155, 0.02, matte("#3a2b20", 1)), 0, 0.31, 0));
  const leafMaterial = new THREE.MeshStandardMaterial({ color: "#3f6b43", roughness: 0.7, side: THREE.DoubleSide });
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.09, 0.12, 0.08, 0.34, 0, 0.5);
  leafShape.bezierCurveTo(-0.08, 0.34, -0.09, 0.12, 0, 0);
  const leafGeometry = new THREE.ShapeGeometry(leafShape, 6);
  for (let i = 0; i < 16; i++) {
    const leaf = new THREE.Mesh(leafGeometry, leafMaterial);
    const angle = i * 2.399;
    const tilt = 0.25 + (i % 5) * 0.16;
    const scale = (0.7 + ((i * 37) % 10) / 20) * height;
    leaf.scale.setScalar(scale);
    leaf.position.set(Math.cos(angle) * 0.03, 0.3 + (i % 4) * 0.05, Math.sin(angle) * 0.03);
    leaf.rotation.set(0, -angle + Math.PI / 2, 0);
    leaf.rotateX(tilt);
    group.add(leaf);
  }
  group.add(contactShadow(0.8, 0.8, 0.5));
  return shadowed(group);
};

export const cabinet = (w = 0.9, h = 1.2) => {
  const group = new THREE.Group();
  group.add(at(box(w, h, 0.42, matte("#c8cbce", 0.6, 0.15)), 0, h / 2, 0));
  for (const x of [-1, 1]) {
    group.add(at(box(w / 2 - 0.012, h - 0.04, 0.01, matte("#dcdfe2", 0.5, 0.15), 0.003), (x * w) / 4, h / 2, 0.212));
    group.add(at(box(0.012, 0.12, 0.014, matte("#2c3036", 0.4, 0.7), 0.003), x * 0.03, h / 2 + 0.05, 0.224));
  }
  group.add(contactShadow(w + 0.4, 0.9, 0.5));
  return shadowed(group);
};

/** A wall clock showing a fixed time; `minutes` can be advanced per frame. */
export const wallClock = () => {
  const group = new THREE.Group();
  group.add(cylinderFlat(0.17, 0.03, matte("#1c1e21", 0.5, 0.3)));
  const face = cylinderFlat(0.155, 0.032, matte("#f2efe8", 0.7));
  group.add(face);
  const tick = matte("#1c1e21", 0.6);
  for (let i = 0; i < 12; i++) {
    const mark = box(0.008, 0.03, 0.002, tick, 0);
    const angle = (i / 12) * Math.PI * 2;
    mark.position.set(Math.sin(angle) * 0.13, Math.cos(angle) * 0.13, 0.018);
    mark.rotation.z = -angle;
    group.add(mark);
  }
  const hand = (length: number, width: number) => {
    const pivot = new THREE.Group();
    pivot.add(at(box(width, length, 0.003, tick, 0), 0, length / 2 - 0.012, 0.021));
    group.add(pivot);
    return pivot;
  };
  const hour = hand(0.075, 0.012);
  const minute = hand(0.115, 0.008);
  const setTime = (hours: number, minutes: number) => {
    minute.rotation.z = -(minutes / 60) * Math.PI * 2;
    hour.rotation.z = -(((hours % 12) + minutes / 60) / 12) * Math.PI * 2;
  };
  return { group, setTime };
};

const cylinderFlat = (radius: number, depth: number, material: THREE.Material) => {
  const mesh = cylinder(radius, radius, depth, material, 40);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
};

export const PHONE = { w: 0.072, h: 0.152, d: 0.008 };

/**
 * A phone. Local axes: +y towards the top edge, +z out of the screen.
 * `screen` takes the texture the phone UI paints.
 */
export const phone = (screenTexture: THREE.Texture) => {
  const group = new THREE.Group();
  group.add(box(PHONE.w, PHONE.h, PHONE.d, matte("#15171a", 0.35, 0.5), 0.0035));
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(PHONE.w - 0.005, PHONE.h - 0.005),
    new THREE.MeshStandardMaterial({
      color: "#000000",
      emissive: "#ffffff",
      emissiveMap: screenTexture,
      emissiveIntensity: 0.85,
      // A lit screen shows its picture, not the room: no mirror highlight.
      roughness: 1,
      envMapIntensity: 0,
    }),
  );
  screen.position.z = PHONE.d / 2 + 0.0004;
  group.add(screen);
  shadowed(group);
  return { group, screen };
};

/** A small key on a ring with a numbered plastic tag. */
export const keyWithTag = (tagTexture?: THREE.Texture) => {
  const group = new THREE.Group();
  const brass = matte("#b08a3c", 0.35, 0.9);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.003, 8, 20), brass);
  group.add(bow);
  group.add(at(box(0.005, 0.034, 0.002, brass, 0.0008), 0, -0.028, 0));
  group.add(at(box(0.008, 0.005, 0.002, brass, 0), 0.004, -0.036, 0));
  group.add(at(box(0.006, 0.004, 0.002, brass, 0), 0.003, -0.043, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0012, 6, 24), matte("#c9ccd1", 0.3, 0.9));
  ring.position.set(0, 0.016, 0);
  ring.rotation.y = Math.PI / 2;
  group.add(ring);
  const tag = box(0.03, 0.045, 0.003, matte("#2f5fa8", 0.5, 0, undefined), 0.003);
  tag.position.set(0.004, 0.05, 0);
  tag.rotation.z = -0.2;
  group.add(tag);
  if (tagTexture) {
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.024, 0.03),
      new THREE.MeshStandardMaterial({ map: tagTexture, roughness: 0.8 }),
    );
    label.position.set(0.004, 0.048, 0.0017);
    label.rotation.z = -0.2;
    group.add(label);
  }
  return shadowed(group);
};
