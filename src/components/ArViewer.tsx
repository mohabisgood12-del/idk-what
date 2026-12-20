import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Info,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Sunset,
} from 'lucide-react';
import type { ArExperienceDTO } from '../../shared/contracts.ts';
import { formatStatusLabel } from '../lib/i18n.ts';

type LightingPreset = 'golden' | 'day' | 'night';
type CameraPreset = 'establishing' | 'aerial' | 'detail' | 'elevation';

interface ArViewerProps {
  experience: ArExperienceDTO;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();


function createStoneTexture(
  baseHex: string,
  mortarHex: string,
  rows: number,
  cols: number,
  maxAniso: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, size, size);

  const bh = size / rows;
  const bw = size / cols;
  const base = new THREE.Color(baseHex);

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const shade = 0.88 + ((r * 37 + col * 73) & 255) / 255 * 0.22;
      const colObj = base.clone().multiplyScalar(shade);
      ctx.fillStyle = `#${colObj.getHexString()}`;
      ctx.fillRect(col * bw + offset + 1.5, r * bh + 1.5, bw - 3, bh - 3);

      const bv = Math.round(165 + ((r * 19 + col * 53) & 63));
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(col * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }

  // Subtle surface grain
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const alpha = Math.random() * 0.08;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createRibbedDomeTexture(baseHex: string, seamHex: string, maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = seamHex;
  ctx.lineWidth = 2;
  for (let x = 0; x < size; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createMaterials(maxAniso: number) {
  const limestone = createStoneTexture('#D6C6AA', '#8F7F67', 8, 4, maxAniso);
  const brickStone = createStoneTexture('#C69B78', '#835E45', 10, 5, maxAniso);
  const marble = createStoneTexture('#EAE6DE', '#CBC4B6', 6, 3, maxAniso);
  const darkStone = createStoneTexture('#6C655D', '#433F3A', 8, 4, maxAniso);
  const plaza = createStoneTexture('#4F4C46', '#312F2B', 8, 8, maxAniso);
  plaza.map.repeat.set(10, 10);
  plaza.bumpMap.repeat.set(10, 10);

  const leadTex = createRibbedDomeTexture('#5C666E', '#384148', maxAniso);
  const slateTex = createRibbedDomeTexture('#44474D', '#2A2C30', maxAniso);

  const makeStd = (params: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial(params);

  return {
    limestone: makeStd({
      map: limestone.map,
      bumpMap: limestone.bumpMap,
      bumpScale: 0.045,
      roughness: 0.88,
      metalness: 0.04,
    }),
    brickStone: makeStd({
      map: brickStone.map,
      bumpMap: brickStone.bumpMap,
      bumpScale: 0.055,
      roughness: 0.86,
      metalness: 0.05,
    }),
    marble: makeStd({
      map: marble.map,
      bumpMap: marble.bumpMap,
      bumpScale: 0.02,
      roughness: 0.42,
      metalness: 0.08,
    }),
    darkStone: makeStd({
      map: darkStone.map,
      bumpMap: darkStone.bumpMap,
      bumpScale: 0.06,
      roughness: 0.92,
      metalness: 0.04,
    }),
    plaza: makeStd({
      map: plaza.map,
      bumpMap: plaza.bumpMap,
      bumpScale: 0.03,
      roughness: 0.86,
      metalness: 0.06,
    }),
    leadDome: makeStd({
      map: leadTex,
      roughness: 0.42,
      metalness: 0.58,
    }),
    slateRoof: makeStd({
      map: slateTex,
      roughness: 0.55,
      metalness: 0.35,
    }),
    gold: makeStd({
      color: '#DFB660',
      roughness: 0.18,
      metalness: 0.94,
    }),
    windowGlow: makeStd({
      color: '#2A2622',
      emissive: '#FFBE6B',
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.4,
    }),
    water: makeStd({
      color: '#1E4059',
      roughness: 0.09,
      metalness: 0.32,
      transparent: true,
      opacity: 0.88,
    }),
    foliage: makeStd({
      color: '#2F4A36',
      roughness: 0.9,
      metalness: 0.02,
    }),
    grass: makeStd({
      color: '#3B4C35',
      roughness: 0.95,
      metalness: 0.0,
    }),
  };
}

type MatLib = ReturnType<typeof createMaterials>;

function setShadow(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function addCypress(group: THREE.Group, mats: MatLib, x: number, z: number, scale = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.12 * scale, 0.6 * scale, 8), mats.darkStone);
  trunk.position.y = 0.3 * scale;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.42 * scale, 2.5 * scale, 9), mats.foliage);
  crown.position.y = 1.65 * scale;
  tree.add(trunk, crown);
  tree.position.set(x, 0, z);
  group.add(tree);
}

function addMinaret(group: THREE.Group, mats: MatLib, x: number, z: number, height: number, balconies: number) {
  const m = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.3, 0.85), mats.marble);
  plinth.position.y = 0.65;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, height, 14), mats.marble);
  shaft.position.y = 1.3 + height / 2;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.65, 14), mats.leadDome);
  cone.position.y = 1.3 + height + 0.825;
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.55, 8), mats.gold);
  finial.position.y = 1.3 + height + 1.85;
  m.add(plinth, shaft, cone, finial);

  for (let i = 1; i <= balconies; i++) {
    const by = 1.3 + (height / (balconies + 1)) * i + (i === balconies ? 0.5 : 0);
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.33, 0.24, 14), mats.marble);
    bal.position.y = by;
    m.add(bal);
  }
  m.position.set(x, 0, z);
  group.add(m);
}

function buildMonument(preset: ArExperienceDTO['preset'], mats: MatLib): THREE.Group {
  const g = new THREE.Group();

  if (preset === 'domed-basilica' || preset === 'imperial-mosque') {
    const isMosque = preset === 'imperial-mosque';
    const baseMat = isMosque ? mats.marble : mats.brickStone;

    // Stepped monumental plinth
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.4, 10.5), mats.darkStone);
    step1.position.y = 0.2;
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.35, 9.6), mats.marble);
    step2.position.y = 0.575;
    g.add(step1, step2);

    // Main nave body
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.0, 6.8), baseMat);
    body.position.y = 2.25;
    g.add(body);

    // Buttress piers
    for (const sx of [-3.35, 3.35]) {
      for (const sz of [-1.7, 1.7]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.3, 1.0), mats.limestone);
        pier.position.set(sx, 2.3, sz);
        g.add(pier);
      }
    }

    // Window arches along walls
    for (let i = -2; i <= 2; i++) {
      const wFront = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.14), mats.windowGlow);
      wFront.position.set(i * 1.1, 2.7, 3.41);
      const wBack = wFront.clone();
      wBack.position.z = -3.41;
      g.add(wFront, wBack);
    }

    // Drum & central dome
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.68, 1.15, 28), baseMat);
    drum.position.y = 4.3;
    const mainDome = new THREE.Mesh(
      new THREE.SphereGeometry(2.56, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2),
      mats.leadDome,
    );
    mainDome.position.y = 4.82;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.1, 10), mats.gold);
    finial.position.y = 7.9;
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 20, Math.PI * 1.4), mats.gold);
    crescent.position.y = 8.48;
    crescent.rotation.z = Math.PI * 0.25;
    g.add(drum, mainDome, finial, crescent);

    // Drum windows ring
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.16), mats.windowGlow);
      win.position.set(Math.cos(ang) * 2.62, 4.3, Math.sin(ang) * 2.62);
      win.lookAt(0, 4.3, 0);
      g.add(win);
    }

    // Flanking semi-domes
    for (const dir of [-1, 1]) {
      const semi = new THREE.Mesh(
        new THREE.SphereGeometry(1.75, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        mats.leadDome,
      );
      semi.position.set(dir * 2.35, 3.65, 0);
      g.add(semi);
      if (isMosque) {
        const semi2 = new THREE.Mesh(
          new THREE.SphereGeometry(1.75, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
          mats.leadDome,
        );
        semi2.position.set(0, 3.65, dir * 2.35);
        g.add(semi2);
      }
    }

    // Minarets
    const mHeight = isMosque ? 7.6 : 6.6;
    addMinaret(g, mats, -4.3, -4.3, mHeight, isMosque ? 3 : 2);
    addMinaret(g, mats, 4.3, -4.3, mHeight, isMosque ? 3 : 2);
    addMinaret(g, mats, -4.3, 4.3, mHeight, isMosque ? 3 : 2);
    addMinaret(g, mats, 4.3, 4.3, mHeight, isMosque ? 3 : 2);

    addCypress(g, mats, -6.2, 4.2, 1.1);
    addCypress(g, mats, 6.2, 4.5, 0.95);
    addCypress(g, mats, -6.5, -2.5, 1.2);
    addCypress(g, mats, 6.4, -3.4, 1.0);
  } else if (preset === 'cylindrical-tower') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.55, 1.4, 24), mats.darkStone);
    base.position.y = 0.7;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 7.2, 28), mats.limestone);
    shaft.position.y = 5.0;
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.92, 0.25, 28), mats.darkStone);
    band1.position.y = 5.2;
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 1.85, 0.45, 28), mats.marble);
    gallery.position.y = 8.7;
    const upperDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 1.2, 28), mats.limestone);
    upperDrum.position.y = 9.45;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.68, 3.2, 28), mats.slateRoof);
    roof.position.y = 11.6;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.85, 8), mats.gold);
    finial.position.y = 13.5;
    g.add(base, shaft, band1, gallery, upperDrum, roof, finial);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.6, 0.14), mats.windowGlow);
      win.position.set(Math.cos(a) * 1.48, 9.45, Math.sin(a) * 1.48);
      win.lookAt(0, 9.45, 0);
      g.add(win);

      if (i % 2 === 0) {
        const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.14), mats.windowGlow);
        lowerWin.position.set(Math.cos(a) * 1.79, 6.6, Math.sin(a) * 1.79);
        lowerWin.lookAt(0, 6.6, 0);
        g.add(lowerWin);
      }
    }
    addCypress(g, mats, -4.4, 2.8, 1.1);
    addCypress(g, mats, 4.6, -2.5, 1.0);
  } else if (preset === 'colonnade-cistern') {
    // Subterranean water mirror basin
    const basinFloor = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.25, 9.5), mats.darkStone);
    basinFloor.position.y = 0.05;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 9.2), mats.water);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.26;
    g.add(basinFloor, water);

    for (let ix = -2; ix <= 2; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        const x = ix * 2.1;
        const z = iz * 2.6;
        const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.35, 0.62), mats.marble);
        colBase.position.set(x, 0.35, z);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.2, 16), mats.marble);
        col.position.set(x, 2.6, z);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.24, 0.45, 8), mats.limestone);
        cap.position.set(x, 4.9, z);
        g.add(colBase, col, cap);

        const glow = new THREE.PointLight('#FFAB52', 1.8, 6.5, 2);
        glow.position.set(x, 0.7, z + 0.55);
        g.add(glow);
      }
    }
    // Vaulted brick roof canopy
    const vaultSlab = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.45, 9.4), mats.brickStone);
    vaultSlab.position.y = 5.35;
    g.add(vaultSlab);
  } else if (preset === 'palace-pavilion') {
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.45, 9.0), mats.marble);
    terrace.position.y = 0.225;
    const pool = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 4.6), mats.water);
    pool.position.set(0, 0.46, 2.0);
    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(8.8, 3.0, 3.2), mats.limestone);
    mainHall.position.set(0, 1.95, -2.1);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.35, 4.2), mats.leadDome);
    roof.position.set(0, 3.6, -1.7);
    g.add(terrace, pool, mainHall, roof);

    // Portico colonnade
    for (let i = -3; i <= 3; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.6, 12), mats.marble);
      col.position.set(i * 1.2, 1.75, -0.15);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.0, 0.14), mats.windowGlow);
      win.position.set(i * 1.2, 1.75, -0.5);
      g.add(col, win);
    }
    addCypress(g, mats, -5.0, 1.8, 1.2);
    addCypress(g, mats, 5.0, 1.8, 1.2);
  } else if (preset === 'classical-facade') {
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.35, 6.2), mats.darkStone);
    step1.position.y = 0.175;
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.35, 5.5), mats.marble);
    step2.position.y = 0.52;
    const cella = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.8, 3.4), mats.limestone);
    cella.position.set(0, 2.55, -0.3);
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.72, 4.9), mats.marble);
    frieze.position.set(0, 4.75, 0);
    g.add(step1, step2, cella, frieze);

    // Pediment triangle extruded
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-4.6, 0);
    pedShape.lineTo(4.6, 0);
    pedShape.lineTo(0, 1.75);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 4.8, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06 });
    pedGeo.translate(0, 0, -2.4);
    const pediment = new THREE.Mesh(pedGeo, mats.marble);
    pediment.position.y = 5.1;
    g.add(pediment);

    // Fluted colonnade
    for (let i = -3; i <= 3; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 3.7, 16), mats.marble);
      col.position.set(i * 1.22, 2.55, 2.05);
      const backCol = col.clone();
      backCol.position.z = -2.05;
      g.add(col, backCol);
    }
    addCypress(g, mats, -6.0, 1.5, 1.15);
    addCypress(g, mats, 6.2, -1.0, 1.0);
  } else {
    // fortress-keep or aqueduct-arcade
    if (preset === 'aqueduct-arcade') {
      for (let i = -4; i <= 4; i++) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.85, 5.4, 1.4), mats.brickStone);
        pier.position.set(i * 1.9, 2.7, 0);
        g.add(pier);
        if (i < 4) {
          const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 1.35), mats.limestone);
          upperBeam.position.set(i * 1.9 + 0.95, 5.3, 0);
          const midBeam = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.48, 1.2), mats.brickStone);
          midBeam.position.set(i * 1.9 + 0.95, 2.8, 0);
          g.add(upperBeam, midBeam);
        }
      }
      const channel = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.5, 1.5), mats.darkStone);
      channel.position.y = 5.95;
      g.add(channel);
    } else {
      const keep = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.2, 5.6), mats.limestone);
      keep.position.y = 2.6;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.6, 8.2), mats.darkStone);
      wall.position.y = 1.3;
      g.add(keep, wall);
      for (const sx of [-4.8, 4.8]) {
        for (const sz of [-4.1, 4.1]) {
          const t = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 4.8, 18), mats.limestone);
          t.position.set(sx, 2.4, sz);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.5, 18), mats.slateRoof);
          cap.position.set(sx, 5.55, sz);
          g.add(t, cap);
        }
      }
    }
  }

  setShadow(g);
  return g;
}

export function ArViewer({ experience }: ArViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [lighting, setLighting] = useState<LightingPreset>('golden');
  const [autoRotate, setAutoRotate] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [showProvenance, setShowProvenance] = useState(false);
  const [webglReady, setWebglReady] = useState(true);

  const controlsRef = useRef<OrbitControls | null>(null);
  const transitionRef = useRef<{ active: boolean }>({ active: false });
  const sceneRefs = useRef<{
    scene: THREE.Scene;
    keyLight: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
    rim: THREE.DirectionalLight;
    fog: THREE.FogExp2;
    monument: THREE.Group;
    requestRender: () => void;
    camera: THREE.PerspectiveCamera;
  } | null>(null);

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const width = Math.max(container.clientWidth || 640, 240);
    const height = Math.max(container.clientHeight || 460, 240);
    const isSoftwareGl = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return undefined;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglReady(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#272226');
    const fog = new THREE.FogExp2('#272226', 0.022);
    scene.fog = fog;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 160);
    camera.position.set(14.5, 9.2, 15.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 3.0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 6.5;
    controls.maxDistance = 36;
    controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
    controls.autoRotateSpeed = 0.65;
    controlsRef.current = controls;

    // 3-point balanced studio/outdoor lighting rig
    const hemi = new THREE.HemisphereLight('#B8CCF0', '#5E4B38', 0.72);
    const keyLight = new THREE.DirectionalLight('#FFD8A6', 2.4);
    keyLight.position.set(16, 18, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;

    const rim = new THREE.DirectionalLight('#8EB5F2', 0.75);
    rim.position.set(-14, 10, -14);
    scene.add(hemi, keyLight, rim);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats = createMaterials(maxAniso);

    // Wide grounded stone plaza fading naturally into horizon fog
    const ground = new THREE.Mesh(new THREE.CircleGeometry(48, 64), mats.plaza);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const innerRing = new THREE.Mesh(new THREE.RingGeometry(6.8, 7.15, 64), mats.marble);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.015;
    scene.add(innerRing);

    const monument = buildMonument(experience.preset, mats);
    scene.add(monument);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        if (transitionRef.current.active) {
          camera.position.lerp(_targetPos, 0.12);
          controls.target.lerp(_targetLook, 0.12);
          if (
            camera.position.distanceTo(_targetPos) < 0.08 &&
            controls.target.distanceTo(_targetLook) < 0.08
          ) {
            transitionRef.current.active = false;
          } else {
            renderDirty = true;
          }
        }
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty || (!isSoftwareGl && controls.autoRotate)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      transitionRef.current.active = false;
    });

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w < 40 || h < 40) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    observer?.observe(container);
    window.addEventListener('resize', onResize);

    sceneRefs.current = { scene, keyLight, hemi, rim, fog, monument, requestRender, camera };
    requestRender();

    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      controls.dispose();
      Object.values(mats).forEach((m) => m.dispose());
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, [experience.preset]);

  // Lighting preset updates
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    if (lighting === 'golden') {
      refs.scene.background = new THREE.Color('#272226');
      refs.fog.color.set('#272226');
      refs.fog.density = 0.022;
      refs.keyLight.color.set('#FFD8A6');
      refs.keyLight.intensity = 2.4;
      refs.keyLight.position.set(16, 11, 12);
      refs.hemi.color.set('#B8CCF0');
      refs.hemi.groundColor.set('#5E4B38');
      refs.hemi.intensity = 0.72;
      refs.rim.intensity = 0.75;
    } else if (lighting === 'day') {
      refs.scene.background = new THREE.Color('#7CA2C8');
      refs.fog.color.set('#96B4D1');
      refs.fog.density = 0.016;
      refs.keyLight.color.set('#FFF8EB');
      refs.keyLight.intensity = 2.75;
      refs.keyLight.position.set(14, 24, 14);
      refs.hemi.color.set('#DCEBFF');
      refs.hemi.groundColor.set('#6E6455');
      refs.hemi.intensity = 0.9;
      refs.rim.intensity = 0.55;
    } else {
      refs.scene.background = new THREE.Color('#090B10');
      refs.fog.color.set('#090B10');
      refs.fog.density = 0.026;
      refs.keyLight.color.set('#FFC97A');
      refs.keyLight.intensity = 1.15;
      refs.keyLight.position.set(-10, 7, 14);
      refs.hemi.color.set('#3A4E7A');
      refs.hemi.groundColor.set('#1F1912');
      refs.hemi.intensity = 0.45;
      refs.rim.intensity = 0.9;
    }
    refs.requestRender();
  }, [lighting]);

  useEffect(() => {
    const refs = sceneRefs.current;
    const controls = controlsRef.current;
    if (controls) {
      controls.autoRotate = autoRotate;
      refs?.requestRender();
    }
  }, [autoRotate]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.monument.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material.wireframe = wireframe;
      }
    });
    refs.requestRender();
  }, [wireframe]);

  const jumpPreset = (p: CameraPreset) => {
    const refs = sceneRefs.current;
    if (!refs) return;
    if (p === 'establishing') {
      _targetPos.set(14.5, 9.2, 15.5);
      _targetLook.set(0, 3.0, 0);
    } else if (p === 'aerial') {
      _targetPos.set(0.5, 22, 11);
      _targetLook.set(0, 1.5, 0);
    } else if (p === 'detail') {
      _targetPos.set(6.8, 5.2, 7.2);
      _targetLook.set(0, 3.8, 0);
    } else {
      _targetPos.set(0.1, 4.2, 18.5);
      _targetLook.set(0, 3.2, 0);
    }
    transitionRef.current.active = true;
    refs.requestRender();
  };

  return (
    <div className="border border-slate-200/85 bg-white/[0.06] backdrop-blur-xl overflow-hidden">
      {/* Relative WebGL Viewport with collapsible bottom dock */}
      <div className="relative w-full h-[460px] sm:h-[520px] bg-white/85">
        {webglReady ? (
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-8 text-center text-[#A1A1AA] text-sm">
            WebGL 3D rendering is unavailable on this browser. Switch to the Overview tab for archival photography and citations.
          </div>
        )}

        {/* Minimal top-left title badge */}
        <div className="pointer-events-none absolute top-4 left-4 bg-white/85 backdrop-blur-md border border-slate-200/85 rounded-2xl px-3.5 py-2">
          <p className="text-[10px] font-mono tracking-wider text-blue-700">
            3D Reconstruction · {experience.periodLabel}
          </p>
          <p className="font-display text-lg font-medium text-[#FFFFFF] leading-tight mt-0.5">
            {experience.title}
          </p>
        </div>

        {/* Collapsible bottom control dock */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[min(92vw,760px)] flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="mb-1.5 inline-flex items-center gap-1 px-3 py-1 bg-white/85 backdrop-blur-md border border-slate-200/85 rounded-t-xl text-[11px] font-medium text-[#FFFFFF] hover:bg-sky-500/80 cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            {dockOpen ? 'Hide controls' : 'Show controls'}
          </button>

          {dockOpen && (
            <div className="w-full bg-white/85 backdrop-blur-md border border-slate-200/85 rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shadow-lg">
              <div className="flex flex-wrap items-center gap-1">
                {(['establishing', 'aerial', 'detail', 'elevation'] as CameraPreset[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => jumpPreset(p)}
                    className="px-2.5 py-1.5 rounded-xl text-[#E5E0D5] hover:bg-slate-900/[0.05] hover:text-[#0B1020] capitalize cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 border-l border-slate-200/85 pl-2">
                <button
                  type="button"
                  onClick={() => setLighting('golden')}
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl cursor-pointer ${
                    lighting === 'golden' ? 'bg-white/25 text-[#0B1020] border border-slate-200/85' : 'text-slate-600 hover:bg-slate-900/[0.05] border border-transparent'
                  }`}
                >
                  <Sunset className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLighting('day')}
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl cursor-pointer ${
                    lighting === 'day' ? 'bg-white/25 text-[#0B1020] border border-slate-200/85' : 'text-slate-600 hover:bg-slate-900/[0.05] border border-transparent'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLighting('night')}
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl cursor-pointer ${
                    lighting === 'night' ? 'bg-white/25 text-[#0B1020] border border-slate-200/85' : 'text-slate-600 hover:bg-slate-900/[0.05] border border-transparent'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1 border-l border-slate-200/85 pl-2">
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  aria-label="Toggle auto-rotate"
                  className="p-1.5 rounded-xl text-[#E5E0D5] hover:bg-slate-900/[0.05] cursor-pointer"
                >
                  {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setWireframe((v) => !v)}
                  aria-label="Toggle wireframe inspection"
                  className={`p-1.5 rounded-xl cursor-pointer ${
                    wireframe ? 'bg-white/25 text-[#0B1020] border border-slate-200/85' : 'text-slate-600 hover:bg-slate-900/[0.05] border border-transparent'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpPreset('establishing')}
                  aria-label="Reset camera"
                  className="p-1.5 rounded-xl text-[#E5E0D5] hover:bg-slate-900/[0.05] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Provenance & disclaimer footer */}
      <div className="px-5 py-3 border-t border-slate-200/85 bg-white/[0.06] backdrop-blur-xl flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <span>
          Interactive WebGL study · Drag to orbit, scroll to zoom · {formatStatusLabel(experience.verificationStatus)}
        </span>
        <button
          type="button"
          onClick={() => setShowProvenance((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[#1D4ED8] font-medium hover:underline cursor-pointer"
        >
          <Info className="w-3.5 h-3.5" />
          {showProvenance ? 'Hide provenance' : 'Model provenance'}
        </button>
      </div>

      {showProvenance && (
        <div className="px-5 py-4 border-t border-slate-200/85 bg-white/[0.05] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-800">
          <div>
            <p className="text-slate-500 font-medium">Reconstruction method</p>
            <p className="mt-1">{experience.model.reconstructionMethod}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Creator &amp; license</p>
            <p className="mt-1">{experience.model.creator} · {experience.model.license}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Estimated accuracy</p>
            <p className="mt-1">{experience.model.estimatedAccuracy}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Known uncertainties</p>
            <p className="mt-1">{experience.model.knownUncertainties || 'Illustrative architectural proportions.'}</p>
          </div>
        </div>
      )}
    </div>
  );
}
