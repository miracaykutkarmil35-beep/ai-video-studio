import * as THREE from "three";
import {
  box,
  cabinet,
  DESK,
  desk,
  deskLamp,
  folder,
  glow,
  keyboard,
  matte,
  monitor,
  mouse,
  mug,
  officeChair,
  papers,
  pedestal,
  plant,
  SEAT_HEIGHT,
  wallClock,
} from "../props";
import {
  carpet,
  ceilingTiles,
  cityNight,
  plaster,
  sheetScreen,
} from "../textures";
import type { StageSet } from "./types";

/**
 * An open-plan office after hours.
 *
 * The lead's desk is at the origin: he sits at (0, 0, 0) facing +z with the
 * desk in front of him. Behind him (-z) is the window wall and the city;
 * ahead (+z) a glass partition and the corridor.
 *
 * State:
 *   cekmece   0..1  how far the top drawer of the pedestal is pulled out
 *   koridor   0..1  the corridor's motion-sensor lights
 *   tavan     0..1  the ceiling panel over the lead's desk
 *   saat      minutes past 22:00 shown on the wall clock
 *   koltuk    0..1  the lead's chair rolled back from the desk
 */

/** How far the top drawer travels when fully open. */
const DRAWER_TRAVEL = 0.3;

const ROOM = { x0: -6.5, x1: 6.5, z0: -4.6, z1: 5.6, h: 2.85 };

const place = <T extends THREE.Object3D>(
  object: T,
  x: number,
  y: number,
  z: number,
  yaw = 0,
): T => {
  object.position.set(x, y, z);
  object.rotation.y = yaw;
  return object;
};

const workstation = (seed: number, screenOn: boolean, withChair = true) => {
  const group = new THREE.Group();
  group.add(place(desk(), 0, 0, 0.62));
  const screen = monitor(screenOn ? sheetScreen(seed) : undefined, 0.8);
  group.add(place(screen.group, 0.05, DESK.h, 0.9, Math.PI));
  group.add(place(keyboard(), 0, DESK.h, 0.44, Math.PI));
  group.add(place(mouse(), -0.3, DESK.h, 0.46));
  if (withChair) {
    group.add(place(officeChair(), 0.1 * Math.sin(seed), 0, 0.02, Math.sin(seed * 3) * 0.6));
  }
  return { group, screen: screen.screen };
};

export const buildOfis = (): StageSet => {
  const group = new THREE.Group();
  const w = ROOM.x1 - ROOM.x0;
  const d = ROOM.z1 - ROOM.z0;
  const cx = (ROOM.x0 + ROOM.x1) / 2;
  const cz = (ROOM.z0 + ROOM.z1) / 2;

  // --- shell -------------------------------------------------------------
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d + 3),
    matte("#ffffff", 0.95, 0, carpet("#4c5563", [w / 1.2, (d + 3) / 1.2])),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz + 1.5);
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d + 3),
    matte("#ffffff", 0.95, 0, ceilingTiles([w / 0.6, (d + 3) / 0.6])),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(cx, ROOM.h, cz + 1.5);
  group.add(ceiling);

  const wall = matte("#ffffff", 0.92, 0, plaster("#cfc9bd", [4, 1]));
  for (const x of [ROOM.x0, ROOM.x1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(d + 3, ROOM.h), wall);
    side.position.set(x, ROOM.h / 2, cz + 1.5);
    side.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    side.receiveShadow = true;
    group.add(side);
  }

  // --- window wall and the city behind it ----------------------------------
  const frame = matte("#25282d", 0.5, 0.6);
  group.add(place(box(w, 0.75, 0.16, matte("#ffffff", 0.9, 0, plaster("#bdb7ab", [6, 1]))), cx, 0.375, ROOM.z0));
  group.add(place(box(w, 0.1, 0.18, frame), cx, 0.8, ROOM.z0));
  group.add(place(box(w, 0.28, 0.16, frame), cx, ROOM.h - 0.14, ROOM.z0));
  for (let x = ROOM.x0; x <= ROOM.x1 + 0.01; x += 1.625) {
    group.add(place(box(0.07, ROOM.h - 1.03, 0.1, frame), x, 0.8 + (ROOM.h - 1.03) / 2, ROOM.z0));
  }
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(w, ROOM.h - 1.03),
    new THREE.MeshPhysicalMaterial({
      color: "#9fb4d6",
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  glass.position.set(cx, 0.8 + (ROOM.h - 1.03) / 2, ROOM.z0 + 0.02);
  group.add(glass);
  const city = new THREE.Mesh(
    new THREE.PlaneGeometry(150, 84),
    new THREE.MeshBasicMaterial({ map: cityNight(), toneMapped: false, fog: false }),
  );
  city.position.set(cx, 26, ROOM.z0 - 60);
  group.add(city);

  // --- corridor behind a glass partition ------------------------------------
  const partitionZ = ROOM.z1;
  for (let x = ROOM.x0; x <= ROOM.x1 + 0.01; x += 1.625) {
    group.add(place(box(0.05, ROOM.h, 0.06, frame), x, ROOM.h / 2, partitionZ));
  }
  group.add(place(box(w, 0.06, 0.06, frame), cx, 2.1, partitionZ));
  const partition = new THREE.Mesh(
    new THREE.PlaneGeometry(w, ROOM.h),
    new THREE.MeshPhysicalMaterial({
      color: "#c9d6e2",
      roughness: 0.08,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  partition.position.set(cx, ROOM.h / 2, partitionZ);
  group.add(partition);
  // A frosted band at eye level, as office partitions have.
  const band = new THREE.Mesh(
    new THREE.PlaneGeometry(w, 0.5),
    new THREE.MeshStandardMaterial({
      color: "#e8eef2",
      roughness: 0.9,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  band.position.set(cx, 1.25, partitionZ + 0.005);
  group.add(band);
  const corridorWall = new THREE.Mesh(
    new THREE.PlaneGeometry(w, ROOM.h),
    matte("#ffffff", 0.9, 0, plaster("#d8d2c6", [5, 1])),
  );
  corridorWall.position.set(cx, ROOM.h / 2, ROOM.z1 + 3);
  corridorWall.rotation.y = Math.PI;
  corridorWall.receiveShadow = true;
  group.add(corridorWall);
  // Doors along the corridor wall.
  for (const x of [-4.2, 0.6, 4.6]) {
    group.add(place(box(0.95, 2.1, 0.05, matte("#7b6a58", 0.6)), x, 1.05, ROOM.z1 + 2.96));
    group.add(place(box(0.03, 0.14, 0.05, matte("#c9ccd1", 0.3, 0.9)), x + 0.36, 1.02, ROOM.z1 + 2.92));
  }
  const corridorPanels: THREE.MeshStandardMaterial[] = [];
  const corridorLights: THREE.PointLight[] = [];
  for (const x of [-4.5, -1.5, 1.5, 4.5]) {
    const material = glow("#fff4e0", 0);
    corridorPanels.push(material);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.28), material);
    panel.rotation.x = Math.PI / 2;
    panel.position.set(x, ROOM.h - 0.005, ROOM.z1 + 1.5);
    group.add(panel);
    const light = new THREE.PointLight("#fff1d8", 0, 9, 1.6);
    light.position.set(x, ROOM.h - 0.35, ROOM.z1 + 1.5);
    corridorLights.push(light);
    group.add(light);
  }

  // --- ceiling panels in the room ---------------------------------------------
  const ownPanel = glow("#eef3ff", 0);
  const panelGeometry = new THREE.PlaneGeometry(1.15, 0.55);
  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = -1; iz <= 1; iz++) {
      const own = ix === 0 && iz === 0;
      const panel = new THREE.Mesh(
        panelGeometry,
        own ? ownPanel : matte("#9a9b98", 0.5),
      );
      panel.rotation.x = Math.PI / 2;
      panel.position.set(ix * 2.6, ROOM.h - 0.004, iz * 2.9 + 0.5);
      group.add(panel);
    }
  }

  // --- the lead's workstation ---------------------------------------------------
  const own = workstation(4, true, false);
  group.add(own.group);
  const chair = place(officeChair("#30394a"), 0, 0, -0.06);
  group.add(chair);
  const lamp = deskLamp();
  group.add(place(lamp.group, 0.62, DESK.h, 0.82, Math.PI * 0.8));
  group.add(place(mug(), -0.62, DESK.h, 0.8));
  group.add(place(papers(), 0.45, DESK.h, 0.5, 0.25));
  group.add(place(folder("#8b8f96"), 0.12, DESK.h, 0.93, 1.45));

  // The pedestal stands under the desk on his left (+x); its drawers open
  // towards him.
  const drawers = pedestal();
  const pedestalX = 0.5;
  const pedestalZ = 0.58;
  group.add(place(drawers.group, pedestalX, 0, pedestalZ, Math.PI));
  const drawerRest = drawers.drawers[0].position.z;
  const drawerY = drawers.drawers[0].position.y;

  // --- the rest of the floor ---------------------------------------------------
  const others: [number, number, number, boolean][] = [
    [-2.6, 0, 1, false],
    [2.6, 0, 2, false],
    [-2.6, -2.4, 3, false],
    [0, -2.4, 5, true],
    [2.6, -2.4, 6, false],
    [-2.6, 2.6, 7, false],
    [2.6, 2.6, 9, false],
  ];
  for (const [x, z, seed, on] of others) {
    const station = workstation(seed, on);
    station.group.position.set(x, 0, z);
    group.add(station.group);
  }
  group.add(place(plant(1.1), -5.7, 0, -3.7));
  group.add(place(plant(0.9), 5.6, 0, 4.7));
  group.add(place(plant(1.0), 1.4, 0, -4.0));
  group.add(place(cabinet(1.0, 1.25), ROOM.x1 - 0.25, 0, -1.2, -Math.PI / 2));
  group.add(place(cabinet(1.0, 1.25), ROOM.x1 - 0.25, 0, -0.1, -Math.PI / 2));
  group.add(place(cabinet(0.9, 2.0), ROOM.x0 + 0.25, 0, 1.6, Math.PI / 2));
  const clock = wallClock();
  clock.group.position.set(ROOM.x0 + 0.03, 2.1, -0.6);
  clock.group.rotation.y = Math.PI / 2;
  group.add(clock.group);

  // --- light ------------------------------------------------------------------
  group.add(new THREE.HemisphereLight("#6f7fb8", "#3a322a", 0.34));
  const cityFill = new THREE.DirectionalLight("#7f96de", 0.55);
  cityFill.position.set(1.5, 2.2, -6);
  cityFill.target.position.set(0, 1, 0);
  group.add(cityFill, cityFill.target);

  const key = new THREE.SpotLight("#eaf0ff", 0, 9, 0.75, 0.85, 1.4);
  key.position.set(-0.5, ROOM.h - 0.05, 1.25);
  key.target.position.set(0.05, 1.0, 0.15);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 8;
  group.add(key, key.target);

  const lampLight = new THREE.SpotLight("#ffc98a", 1.5, 4, 1.0, 0.7, 1.6);
  lamp.group.updateWorldMatrix(true, true);
  lampLight.position.copy(lamp.bulb.getWorldPosition(new THREE.Vector3()));
  lampLight.target.position.set(0.15, DESK.h, 0.35);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024);
  lampLight.shadow.bias = -0.001;
  lampLight.shadow.normalBias = 0.02;
  lampLight.shadow.camera.near = 0.08;
  lampLight.shadow.camera.far = 4;
  group.add(lampLight, lampLight.target);

  // What the monitor throws onto the face of whoever sits at it.
  const screenGlow = new THREE.PointLight("#cfe0ff", 0.16, 2.4, 1.6);
  screenGlow.position.set(0.05, DESK.h + 0.38, 0.72);
  group.add(screenGlow);

  const drawer = drawers.drawers[0];
  const deskTop = DESK.h;

  return {
    group,
    marks: {
      "masa-yani": { x: -1.05, z: 0.2, yaw: 0.5 },
      "masa-ayakta": { x: 0, z: -0.04, yaw: 0 },
      "masa-arkasi": { x: 0, z: -0.75, yaw: 0 },
      "koridor-kapi": { x: -1.2, z: 4.6, yaw: Math.PI },
      "pencere": { x: 1.6, z: -3.6, yaw: Math.PI },
    },
    seats: {
      masa: { x: 0, z: -0.06, yaw: 0, height: SEAT_HEIGHT },
    },
    locate(state) {
      const pull = (state.cekmece ?? 0) * DRAWER_TRAVEL;
      const handleZ = pedestalZ - drawers.depth / 2 - 0.03 - pull;
      return {
        anchors: {
          monitor: new THREE.Vector3(0.05, deskTop + 0.37, 0.88),
          klavye: new THREE.Vector3(0, deskTop + 0.02, 0.44),
          telefon: new THREE.Vector3(-0.52, deskTop + 0.01, 0.4),
          cekmece: new THREE.Vector3(pedestalX, drawerY + 0.01, handleZ),
          "cekmece-ici": new THREE.Vector3(pedestalX + 0.03, drawerY - 0.02, handleZ + 0.2),
          koridor: new THREE.Vector3(-1.2, 1.5, ROOM.z1 + 1.2),
          pencere: new THREE.Vector3(0.5, 1.6, ROOM.z0),
          saat: clock.group.position.clone(),
          lamba: lampLight.position.clone(),
        },
        rests: {
          telefon: {
            pos: new THREE.Vector3(-0.52, deskTop + 0.005, 0.4),
            // Lying on its back, top edge away from the sitter.
            quat: new THREE.Quaternion().setFromEuler(
              new THREE.Euler(-Math.PI / 2, Math.PI - 0.1, 0, "YXZ"),
            ),
          },
          anahtar: {
            pos: new THREE.Vector3(pedestalX + 0.03, drawerY - 0.045, handleZ + 0.2),
            quat: new THREE.Quaternion().setFromEuler(
              new THREE.Euler(-Math.PI / 2, 0.7, 0, "YXZ"),
            ),
          },
        },
      };
    },
    defaults: { cekmece: 0, koridor: 0, tavan: 1, saat: 47, koltuk: 0 },
    update(state) {
      // The pedestal is turned round, so "out" is towards -z on the stage,
      // which is +z in the drawer's own axes.
      const open = state.cekmece ?? 0;
      drawer.position.z = drawerRest + open * DRAWER_TRAVEL;
      const corridor = state.koridor ?? 0;
      for (const material of corridorPanels) {
        material.emissiveIntensity = corridor * 4;
      }
      for (const light of corridorLights) {
        light.intensity = corridor * 9;
      }
      const ceilingOn = state.tavan ?? 1;
      ownPanel.emissiveIntensity = ceilingOn * 1.6;
      key.intensity = ceilingOn * 8;
      clock.setTime(22, state.saat ?? 47);
      // The chair rolls back when its sitter stands up.
      chair.position.z = -0.06 - (state.koltuk ?? 0) * 0.55;
      chair.rotation.y = (state.koltuk ?? 0) * 0.35;
    },
  };
};
