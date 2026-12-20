import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Layers, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import type { ExplodedStructureDef } from '../data/structuresData.ts';
import { useApp } from '../context/AuthContext.tsx';

interface LayerGroupMeta {
  id: string;
  group: THREE.Group;
  baseY: number;
  explodeY: number;
  explodeRadial: number;
  radialParts: { obj: THREE.Object3D; dirX: number; dirZ: number }[];
  materials: THREE.MeshStandardMaterial[];
  baseEmissive: number[];
}

function createProceduralGrainTexture(baseHex: string, grainStrength = 18): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    const img = ctx.getImageData(0, 0, 256, 256);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.sin(i * 0.017) * 0.5 + (Math.random() - 0.5)) * grainStrength;
      d[i] = Math.min(255, Math.max(0, d[i] + n));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
    // Subtle masonry course lines
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMat(
  colorHex: string,
  roughness: number,
  metalness: number,
  texMap: Map<string, THREE.CanvasTexture>,
): THREE.MeshStandardMaterial {
  let tex = texMap.get(colorHex);
  if (!tex) {
    tex = createProceduralGrainTexture(colorHex, metalness > 0.4 ? 10 : 20);
    texMap.set(colorHex, tex);
  }
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex,
    roughness,
    metalness,
    envMapIntensity: 1.0,
  });
}

function buildStructureMeshes(
  def: ExplodedStructureDef,
  texMap: Map<string, THREE.CanvasTexture>,
): { root: THREE.Group; layers: LayerGroupMeta[] } {
  const root = new THREE.Group();
  const layers: LayerGroupMeta[] = [];

  const registerLayer = (
    idx: number,
    build: (g: THREE.Group, mat: THREE.MeshStandardMaterial, addRadial: (obj: THREE.Object3D, x: number, z: number) => void) => void,
    roughness = 0.72,
    metalness = 0.06,
  ) => {
    const spec = def.layers[idx];
    if (!spec) return;
    const g = new THREE.Group();
    const mat = makeMat(spec.color, roughness, metalness, texMap);
    const radialParts: { obj: THREE.Object3D; dirX: number; dirZ: number }[] = [];
    build(g, mat, (obj, x, z) => {
      radialParts.push({ obj, dirX: x, dirZ: z });
    });
    const mats: THREE.MeshStandardMaterial[] = [];
    g.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material instanceof THREE.MeshStandardMaterial && !mats.includes(mesh.material)) {
          mats.push(mesh.material);
        }
      }
    });
    root.add(g);
    layers.push({
      id: spec.id,
      group: g,
      baseY: 0,
      explodeY: spec.explodeY,
      explodeRadial: spec.explodeRadial ?? 0,
      radialParts,
      materials: mats,
      baseEmissive: mats.map((m) => m.emissiveIntensity),
    });
  };

  if (def.id === 'hagia-sophia') {
    registerLayer(0, (g, m) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 4.6), m);
      base.position.y = -1.6;
      g.add(base);
    }, 0.88, 0.02);

    registerLayer(1, (g, m) => {
      const pos: [number, number][] = [[-1.35, -1.2], [1.35, -1.2], [-1.35, 1.2], [1.35, 1.2]];
      for (const [x, z] of pos) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.6, 0.85), m);
        pier.position.set(x, -0.58, z);
        g.add(pier);
      }
    }, 0.78, 0.05);

    registerLayer(2, (g, m) => {
      const sideMat = makeMat('#C4A484', 0.65, 0.08, texMap);
      const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.25, 3.6), m);
      wallL.position.set(-2.25, -0.75, 0);
      const wallR = wallL.clone();
      wallR.position.x = 2.25;
      g.add(wallL, wallR);
      for (let i = -1; i <= 1; i += 1) {
        const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.2, 14), sideMat);
        c1.position.set(-1.35, -0.78, i * 0.52);
        const c2 = c1.clone();
        c2.position.x = 1.35;
        g.add(c1, c2);
      }
    }, 0.62, 0.08);

    registerLayer(3, (g, m) => {
      const pendentive = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 3.0), m);
      pendentive.position.y = 0.28;
      g.add(pendentive);
      const semi1 = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), m);
      semi1.position.set(0, -0.05, 1.35);
      semi1.scale.set(1.05, 0.82, 0.82);
      const semi2 = semi1.clone();
      semi2.position.z = -1.35;
      g.add(semi1, semi2);
    }, 0.7, 0.06);

    registerLayer(4, (g, m) => {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.48, 0.45, 32), makeMat('#EDE2D4', 0.58, 0.08, texMap));
      drum.position.y = 0.7;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.42, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2), m);
      dome.position.y = 0.9;
      dome.scale.y = 0.72;
      g.add(drum, dome);
    }, 0.48, 0.38);

    registerLayer(5, (g, m, addRadial) => {
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.68, 12), m);
      finial.position.y = 2.15;
      g.add(finial);
      const minMat = makeMat('#E5DDD2', 0.6, 0.08, texMap);
      const spireMat = makeMat('#4A5A6B', 0.32, 0.75, texMap);
      const corners: [number, number][] = [[-2.45, -1.95], [2.45, -1.95], [-2.45, 1.95], [2.45, 1.95]];
      for (const [cx, cz] of corners) {
        const minGroup = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 3.6, 14), minMat);
        shaft.position.set(cx, 0.35, cz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.85, 14), spireMat);
        cap.position.set(cx, 2.55, cz);
        minGroup.add(shaft, cap);
        g.add(minGroup);
        addRadial(minGroup, Math.sign(cx), Math.sign(cz));
      }
    }, 0.25, 0.85);
  } else if (def.id === 'giza-pyramid') {
    registerLayer(0, (g, m) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 5.6), m);
      slab.position.y = -1.55;
      g.add(slab);
    }, 0.92, 0.02);

    registerLayer(1, (g, m) => {
      for (let i = 0; i < 4; i += 1) {
        const w = 4.0 - i * 0.65;
        const step = new THREE.Mesh(new THREE.BoxGeometry(w, 0.52, w), m);
        step.position.y = -1.08 + i * 0.52;
        g.add(step);
      }
    }, 0.85, 0.02);

    registerLayer(2, (g, m) => {
      const chamber = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 0.9), m);
      chamber.position.set(0, -0.1, 0);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.24, 1.05), m);
      beam.position.set(0, 0.4, 0);
      g.add(chamber, beam);
    }, 0.65, 0.12);

    registerLayer(3, (g, m) => {
      const casing = new THREE.Mesh(new THREE.ConeGeometry(3.22, 2.75, 4), m);
      casing.rotation.y = Math.PI / 4;
      casing.position.y = 0.02;
      g.add(casing);
      casing.material = m;
      m.transparent = true;
      m.opacity = 0.84;
    }, 0.36, 0.08);

    registerLayer(4, (g, m) => {
      const apex = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.64, 4), m);
      apex.rotation.y = Math.PI / 4;
      apex.position.y = 1.65;
      g.add(apex);
    }, 0.2, 0.92);
  } else if (def.id === 'colosseum') {
    registerLayer(0, (g, m) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.95, 0.38, 40), m);
      base.scale.set(1.18, 1, 0.88);
      base.position.y = -1.52;
      g.add(base);
    }, 0.9, 0.02);

    registerLayer(1, (g, m) => {
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.78, 0.28, 36), m);
      floor.scale.set(1.18, 1, 0.88);
      floor.position.y = -1.16;
      g.add(floor);
    }, 0.82, 0.04);

    registerLayer(2, (g, m) => {
      m.side = THREE.DoubleSide;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 0.68, 40, 1, true), m);
      ring.scale.set(1.18, 1, 0.88);
      ring.position.y = -0.68;
      const thick = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.14, 10, 48), m);
      thick.rotation.x = Math.PI / 2;
      thick.scale.set(1.18, 0.88, 1);
      thick.position.y = -0.36;
      g.add(ring, thick);
    }, 0.72, 0.05);

    registerLayer(3, (g, m) => {
      m.side = THREE.DoubleSide;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.48, 0.62, 40, 1, true), m);
      ring.scale.set(1.18, 1, 0.88);
      ring.position.y = 0.02;
      g.add(ring);
    }, 0.7, 0.05);

    registerLayer(4, (g, m) => {
      m.side = THREE.DoubleSide;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.38, 0.58, 40, 1, true), m);
      ring.scale.set(1.18, 1, 0.88);
      ring.position.y = 0.65;
      g.add(ring);
    }, 0.68, 0.05);

    registerLayer(5, (g, m) => {
      const crown = new THREE.Mesh(new THREE.TorusGeometry(2.28, 0.11, 10, 48), m);
      crown.rotation.x = Math.PI / 2;
      crown.scale.set(1.18, 0.88, 1);
      crown.position.y = 1.05;
      g.add(crown);
      const mastMat = makeMat('#8B6B4A', 0.8, 0.05, texMap);
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.62, 6), mastMat);
        mast.position.set(Math.cos(a) * 2.28 * 1.18, 1.35, Math.sin(a) * 2.28 * 0.88);
        g.add(mast);
      }
    }, 0.55, 0.15);
  } else if (def.id === 'parthenon') {
    registerLayer(0, (g, m) => {
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 3.3), m);
      s1.position.y = -1.35;
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.24, 2.95), m);
      s2.position.y = -1.11;
      g.add(s1, s2);
    }, 0.62, 0.05);

    registerLayer(1, (g, m) => {
      const cella = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.55, 1.45), m);
      cella.position.y = -0.22;
      g.add(cella);
    }, 0.54, 0.05);

    registerLayer(2, (g, m) => {
      for (let i = -3; i <= 3; i += 1) {
        const colF = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 1.6, 16), m);
        colF.position.set(i * 0.68, -0.2, 1.24);
        const colB = colF.clone();
        colB.position.z = -1.24;
        g.add(colF, colB);
      }
      for (let j = -1; j <= 1; j += 1) {
        const colL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 1.6, 16), m);
        colL.position.set(-2.3, -0.2, j * 0.72);
        const colR = colL.clone();
        colR.position.x = 2.3;
        g.add(colL, colR);
      }
    }, 0.48, 0.08);

    registerLayer(3, (g, m) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.42, 2.75), m);
      beam.position.y = 0.8;
      g.add(beam);
    }, 0.52, 0.1);

    registerLayer(4, (g, m) => {
      const shape = new THREE.Shape();
      shape.moveTo(-1.45, 0);
      shape.lineTo(1.45, 0);
      shape.lineTo(0, 0.78);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 5.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
      const roof = new THREE.Mesh(geo, m);
      roof.rotation.y = Math.PI / 2;
      roof.position.set(-2.55, 1.02, 0);
      g.add(roof);
    }, 0.45, 0.12);
  } else if (def.id === 'taj-mahal') {
    registerLayer(0, (g, m) => {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.42, 5.8), m);
      plinth.position.y = -1.52;
      g.add(plinth);
    }, 0.82, 0.04);

    registerLayer(1, (g, m) => {
      const terrace = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.36, 4.9), m);
      terrace.position.y = -1.14;
      g.add(terrace);
    }, 0.34, 0.08);

    registerLayer(2, (g, m) => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.55, 2.65), m);
      body.position.y = -0.18;
      g.add(body);
      const archMat = makeMat('#69605B', 0.78, 0.05, texMap);
      const dirs: [number, number, number][] = [[0, 0, 1.34], [0, 0, -1.34], [1.34, 0, 0], [-1.34, 0, 0]];
      for (const [x, , z] of dirs) {
        const arch = new THREE.Mesh(new THREE.BoxGeometry(x ? 0.08 : 0.95, 1.05, z ? 0.08 : 0.95), archMat);
        arch.position.set(x, -0.35, z);
        g.add(arch);
      }
    }, 0.3, 0.08);

    registerLayer(3, (g, m, addRadial) => {
      const corners: [number, number][] = [[-2.15, -2.15], [2.15, -2.15], [-2.15, 2.15], [2.15, 2.15]];
      for (const [cx, cz] of corners) {
        const minGroup = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 2.5, 14), m);
        shaft.position.set(cx, 0.25, cz);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), m);
        cap.position.set(cx, 1.55, cz);
        minGroup.add(shaft, cap);
        g.add(minGroup);
        addRadial(minGroup, Math.sign(cx), Math.sign(cz));
      }
    }, 0.32, 0.08);

    registerLayer(4, (g, m) => {
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.76, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), m);
      inner.position.y = 0.6;
      g.add(inner);
    }, 0.6, 0.05);

    registerLayer(5, (g, m) => {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.55, 28), m);
      drum.position.y = 0.85;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.06, 36, 24), m);
      dome.scale.set(1, 0.92, 1);
      dome.position.y = 1.48;
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.62, 12), makeMat('#E5BE67', 0.2, 0.9, texMap));
      finial.position.y = 2.68;
      g.add(drum, dome, finial);
    }, 0.24, 0.1);
  } else {
    // Eiffel Tower
    registerLayer(0, (g, m) => {
      const corners: [number, number][] = [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]];
      for (const [cx, cz] of corners) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.75), m);
        p.position.set(cx, -1.7, cz);
        g.add(p);
      }
    }, 0.88, 0.08);

    registerLayer(1, (g, m) => {
      const corners: [number, number][] = [[-1.08, -1.08], [1.08, -1.08], [-1.08, 1.08], [1.08, 1.08]];
      for (const [cx, cz] of corners) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 1.45, 8), m);
        leg.position.set(cx * 0.92, -0.82, cz * 0.92);
        leg.rotation.z = cx > 0 ? 0.22 : -0.22;
        leg.rotation.x = cz > 0 ? -0.22 : 0.22;
        g.add(leg);
      }
    }, 0.46, 0.68);

    registerLayer(2, (g, m) => {
      const deck1 = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.22, 2.35), m);
      deck1.position.y = -0.05;
      g.add(deck1);
    }, 0.4, 0.72);

    registerLayer(3, (g, m) => {
      const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.98, 1.25, 4), m);
      mid.rotation.y = Math.PI / 4;
      mid.position.y = 0.68;
      const deck2 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.2, 1.18), m);
      deck2.position.y = 1.32;
      g.add(mid, deck2);
    }, 0.42, 0.72);

    registerLayer(4, (g, m) => {
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.48, 1.65, 4), m);
      spire.rotation.y = Math.PI / 4;
      spire.position.y = 2.22;
      g.add(spire);
    }, 0.38, 0.76);

    registerLayer(5, (g, m) => {
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), m);
      cup.position.y = 3.1;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.85, 10), m);
      mast.position.y = 3.6;
      g.add(cup, mast);
    }, 0.24, 0.88);
  }

  return { root, layers };
}

export function ExplodedStructure3D({
  structure,
  onExplodeMilestone,
  compact = false,
}: {
  structure: ExplodedStructureDef;
  onExplodeMilestone?: (structureId: string) => void;
  compact?: boolean;
}) {
  const { lang } = useApp();
  const isTr = lang === 'tr';

  const hostRef = useRef<HTMLDivElement | null>(null);
  const [explodePct, setExplodePct] = useState(32);
  const [autoPlay, setAutoPlay] = useState(true);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);

  const stateRef = useRef({
    targetExplode: 0.32,
    currentExplode: 0.32,
    autoPlay: true,
    selectedLayerId: null as string | null,
    rotY: 0.45,
    rotX: 0.22,
    dragging: false,
    lastX: 0,
    lastY: 0,
    phase: 0.65,
    milestoneSent: false,
  });

  useEffect(() => {
    stateRef.current.targetExplode = explodePct / 100;
    if (explodePct >= 80 && !stateRef.current.milestoneSent) {
      stateRef.current.milestoneSent = true;
      onExplodeMilestone?.(structure.id);
    }
  }, [explodePct, onExplodeMilestone, structure.id]);

  useEffect(() => {
    stateRef.current.autoPlay = autoPlay;
  }, [autoPlay]);

  useEffect(() => {
    stateRef.current.selectedLayerId = selectedLayerId;
  }, [selectedLayerId]);

  useEffect(() => {
    setSelectedLayerId(null);
    stateRef.current.milestoneSent = false;
  }, [structure.id]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 1.35, 11.2);
    camera.lookAt(0, 0.35, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Museum studio three-point lighting
    scene.add(new THREE.HemisphereLight(0xdcebff, 0x1e293b, 0.95));
    const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.1);
    keyLight.position.set(6, 9, 7);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(-7, 4, -6);
    scene.add(rimLight);

    // Subtle concentric studio floor grid ring
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.0, 64),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        opacity: 0.22,
        transparent: true,
        side: THREE.DoubleSide,
      }),
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = -2.2;
    scene.add(floorRing);

    const texMap = new Map<string, THREE.CanvasTexture>();
    const { root, layers } = buildStructureMeshes(structure, texMap);
    scene.add(root);

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = stateRef.current;
      if (s.autoPlay && !s.dragging) {
        s.phase += dt * 0.55;
        s.targetExplode = 0.5 + Math.sin(s.phase) * 0.46;
        s.rotY += dt * 0.24;
      }

      s.currentExplode += (s.targetExplode - s.currentExplode) * Math.min(1, dt * 6.5);
      const ex = s.currentExplode;

      for (const layer of layers) {
        const isSelected = s.selectedLayerId === layer.id;
        const focusBoost = isSelected ? 0.35 : 0;
        const targetY = layer.explodeY * ex + (isSelected ? focusBoost : 0);
        layer.group.position.y += (targetY - layer.group.position.y) * Math.min(1, dt * 7);

        if (layer.explodeRadial > 0) {
          for (const rp of layer.radialParts) {
            rp.obj.position.x = rp.dirX * layer.explodeRadial * ex;
            rp.obj.position.z = rp.dirZ * layer.explodeRadial * ex;
          }
        }

        layer.materials.forEach((mat, mi) => {
          const dimmed = s.selectedLayerId !== null && !isSelected;
          const targetOpacity = dimmed ? 0.22 : mat.transparent ? 0.88 : 1;
          if (dimmed || mat.opacity < 0.99) {
            mat.transparent = true;
            mat.opacity += (targetOpacity - mat.opacity) * Math.min(1, dt * 8);
          }
          mat.emissive.set(isSelected ? structure.accent : '#000000');
          const targetEmissive = isSelected ? 0.38 : layer.baseEmissive[mi];
          mat.emissiveIntensity += (targetEmissive - mat.emissiveIntensity) * Math.min(1, dt * 8);
        });
      }

      root.rotation.y += (s.rotY - root.rotation.y) * Math.min(1, dt * 8);
      root.rotation.x += (s.rotX - root.rotation.x) * Math.min(1, dt * 8);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      stateRef.current.dragging = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return;
      const dx = e.clientX - stateRef.current.lastX;
      const dy = e.clientY - stateRef.current.lastY;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      stateRef.current.rotY += dx * 0.008;
      stateRef.current.rotX = Math.max(-0.45, Math.min(0.85, stateRef.current.rotX + dy * 0.006));
    };
    const onPointerUp = () => {
      stateRef.current.dragging = false;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((mm) => mm.dispose());
          else mesh.material.dispose();
        }
      });
      texMap.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
    };
  }, [structure]);

  const activeLayer =
    structure.layers.find((l) => l.id === selectedLayerId) ?? structure.layers[structure.layers.length - 1];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* 3D Interactive Stage */}
      <div className="lg:col-span-7 glass-panel rounded-[2.5rem] p-4 sm:p-6 flex flex-col justify-between gap-4 relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 z-10">
          <div>
            <p className="text-xs font-medium text-[#1D4ED8]">
              {isTr ? structure.locationTr : structure.locationEn} · {structure.era} · {structure.heightLabel}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020]">
              {isTr ? structure.nameTr : structure.nameEn}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoPlay((v) => !v)}
              className="glass-button h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {autoPlay ? <Pause className="w-3.5 h-3.5 text-[#1D4ED8]" /> : <Play className="w-3.5 h-3.5 text-[#1D4ED8]" />}
              {autoPlay ? (isTr ? 'Durdur' : 'Pause') : (isTr ? 'Otomatik' : 'Auto Explode')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedLayerId(null);
                setAutoPlay(false);
                setExplodePct(0);
                stateRef.current.rotY = 0.45;
                stateRef.current.rotX = 0.22;
              }}
              title={isTr ? 'Birleştir' : 'Reset'}
              className="glass-button h-9 w-9 inline-flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* WebGL Canvas */}
        <div
          ref={hostRef}
          className={`w-full cursor-grab active:cursor-grabbing rounded-3xl bg-gradient-to-br from-[#EEF3FA]/80 via-[#F8FAFC]/80 to-[#E8EEF6]/80 dark:from-[#0C1426] dark:via-[#111C34] dark:to-[#0A1120] border border-slate-200/60 dark:border-white/10 ${compact ? 'h-[320px] sm:h-[380px]' : 'h-[380px] sm:h-[460px]'}`}
          aria-label={`${structure.nameEn} interactive 3D exploded model`}
        />

        {/* Cupertino Tactile Scrubber */}
        <div className="space-y-2 z-10 pt-2 border-t border-slate-200/85 dark:border-white/10">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Layers className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#60A5FA]" />
              {isTr ? 'Katman Ayrıştırma Sürgüsü' : 'Explode Layers'}
            </span>
            <span className="font-mono text-[#0B1020] tabular-nums">{explodePct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={explodePct}
            onChange={(e) => {
              setAutoPlay(false);
              setExplodePct(Number(e.target.value));
            }}
            aria-label="Explode view amount"
            className="apple-scrubber w-full"
          />
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>{isTr ? 'Tamamen Birleşik' : 'Assembled'}</span>
            <span>{isTr ? 'Döndürmek için sürükleyin' : 'Drag to orbit'}</span>
            <span>{isTr ? 'Açık Katmanlar' : 'Exploded'}</span>
          </div>
        </div>
      </div>

      {/* Material & Structural Breakdown List */}
      <div className="lg:col-span-5 glass-panel rounded-[2.5rem] p-5 sm:p-6 flex flex-col gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#1E40AF] dark:text-[#60A5FA] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24]" />
            {isTr ? 'Neden ve Neyden Yapıldı?' : 'Material Breakdown'}
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            {isTr ? structure.summaryTr : structure.summaryEn}
          </p>
        </div>

        <div className="space-y-2 flex-1 overflow-y-auto pe-1">
          {structure.layers.map((layer) => {
            const active = selectedLayerId === layer.id;
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => {
                  setSelectedLayerId(active ? null : layer.id);
                  if (!active && explodePct < 55) {
                    setAutoPlay(false);
                    setExplodePct(78);
                  }
                }}
                className={`w-full text-start rounded-2xl p-3.5 border transition-all cursor-pointer ${
                  active
                    ? 'bg-white border-[#1E40AF]/45 shadow-md dark:bg-white/12 dark:border-[#60A5FA]/50'
                    : 'bg-white/60 border-slate-200/80 hover:bg-white/90 dark:bg-white/5 dark:border-white/10 dark:hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-slate-200/85 dark:border-white/20"
                    style={{ backgroundColor: layer.color }}
                  />
                  <span className="text-xs font-semibold text-[#0B1020] truncate">
                    {isTr ? layer.nameTr : layer.nameEn}
                  </span>
                </div>
                <p className="text-[11px] text-[#1E40AF] dark:text-[#60A5FA] mt-1 ps-5.5">
                  {isTr ? layer.materialTr : layer.materialEn}
                </p>
                {active && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mt-1.5 ps-5.5">
                    {isTr ? layer.roleTr : layer.roleEn}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-200/85 dark:border-white/10 space-y-1">
          <p className="text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24]">
            {isTr ? 'Mühendislik Sırrı' : 'Engineering Insight'}
          </p>
          <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
            {isTr ? activeLayer.factTr : activeLayer.factEn}
          </p>
        </div>
      </div>
    </div>
  );
}
