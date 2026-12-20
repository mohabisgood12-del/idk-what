import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Maximize2, Minimize2, Pause, Play, RotateCcw, Sun, Moon, Sunset } from 'lucide-react';
import { api, type DistrictGeometryDTO, type OsmPolygonFeatureDTO } from '../lib/api.ts';

type LightingPreset = 'day' | 'dusk' | 'night';

interface DistrictModel3DProps {
  lat: number;
  lng: number;
  placeName: string;
  isDay?: boolean;
  isTr?: boolean;
}

interface SharedMaterials {
  bldgLow: THREE.MeshStandardMaterial;
  bldgMid: THREE.MeshStandardMaterial;
  bldgTall: THREE.MeshStandardMaterial;
  landmark: THREE.MeshStandardMaterial;
  park: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  road: THREE.MeshStandardMaterial;
  edgeLine: THREE.LineBasicMaterial;
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildExtrudedPolygon(
  pts: [number, number][],
  height: number,
  scale: number,
  clipRadius: number,
): THREE.ExtrudeGeometry | null {
  if (pts.length < 3) return null;
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  if (Math.hypot(cx * scale, cz * scale) > clipRadius) return null;

  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0] * scale, -pts[0][1] * scale);
  for (let i = 1; i < pts.length; i += 1) {
    shape.lineTo(pts[i][0] * scale, -pts[i][1] * scale);
  }
  shape.closePath();

  try {
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(height * scale, 0.08),
      bevelEnabled: false,
      curveSegments: 1,
    });
    geom.rotateX(-Math.PI / 2);
    return geom;
  } catch {
    return null;
  }
}

function clearGroupGeometries(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry?.dispose();
      }
    });
  }
}

function buildProceduralDistrict(
  cityGroup: THREE.Group,
  lat: number,
  lng: number,
  materials: SharedMaterials,
) {
  const seed = Math.abs(Math.round((lat * 10000 + lng * 7919) * 13));
  const rand = seededRand(seed);

  for (let i = -3; i <= 3; i += 1) {
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 17.5), materials.road);
    r1.position.set(i * 2.35, 0.03, 0);
    cityGroup.add(r1);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.04, 0.28), materials.road);
    r2.position.set(0, 0.03, i * 2.35);
    cityGroup.add(r2);
  }

  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.12, 32), materials.park);
  plaza.position.set(0, 0.06, 0);
  plaza.receiveShadow = true;
  cityGroup.add(plaza);

  const hallBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 1.5), materials.landmark);
  hallBase.position.set(0, 0.48, 0);
  hallBase.castShadow = true;
  hallBase.receiveShadow = true;
  cityGroup.add(hallBase);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.66, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    materials.landmark,
  );
  dome.position.set(0, 0.84, 0);
  dome.castShadow = true;
  cityGroup.add(dome);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.7, 10), materials.landmark);
  spire.position.set(0, 1.65, 0);
  cityGroup.add(spire);

  for (let gx = -4; gx <= 4; gx += 1) {
    for (let gz = -4; gz <= 4; gz += 1) {
      if (Math.abs(gx) <= 0 && Math.abs(gz) <= 0) continue;
      const px = gx * 2.05 + (rand() - 0.5) * 0.25;
      const pz = gz * 2.05 + (rand() - 0.5) * 0.25;
      const dist = Math.hypot(px, pz);
      if (dist > 9.4) continue;

      if (rand() < 0.14) {
        const park = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 1.45), materials.park);
        park.position.set(px, 0.04, pz);
        park.receiveShadow = true;
        cityGroup.add(park);
        continue;
      }

      const subCount = 1 + Math.floor(rand() * 2);
      for (let b = 0; b < subCount; b += 1) {
        const w = 0.58 + rand() * 0.62;
        const d = 0.58 + rand() * 0.62;
        const falloff = Math.max(0.25, 1 - dist / 11);
        const h = (0.4 + rand() * 1.95) * (0.45 + falloff * 0.95);
        const mat = h > 1.75 ? materials.bldgTall : h > 0.95 ? materials.bldgMid : materials.bldgLow;
        const geo = new THREE.BoxGeometry(w, h, d);
        const mesh = new THREE.Mesh(geo, mat);
        const ox = subCount === 2 ? (b === 0 ? -0.36 : 0.36) : 0;
        const oz = subCount === 2 ? (rand() - 0.5) * 0.3 : 0;
        mesh.position.set(px + ox, h / 2 + 0.04, pz + oz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        cityGroup.add(mesh);

        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), materials.edgeLine);
        edges.position.copy(mesh.position);
        cityGroup.add(edges);
      }
    }
  }
}

export function DistrictModel3D({
  lat,
  lng,
  placeName,
  isDay = true,
  isTr = true,
}: DistrictModel3DProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const cityGroupRef = useRef<THREE.Group | null>(null);
  const materialsRef = useRef<SharedMaterials | null>(null);
  const autoRotateRef = useRef(true);
  const lightsRef = useRef<{
    hemi: THREE.HemisphereLight;
    sun: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    scene: THREE.Scene;
    beacon: THREE.Mesh;
  } | null>(null);

  const [geomData, setGeomData] = useState<DistrictGeometryDTO | null>(null);
  const [geomStatus, setGeomStatus] = useState<'loading' | 'osm' | 'concept'>('loading');
  const [autoRotate, setAutoRotate] = useState(true);
  const [lighting, setLighting] = useState<LightingPreset>(isDay ? 'day' : 'night');
  const [fullscreen, setFullscreen] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  autoRotateRef.current = autoRotate;

  useEffect(() => {
    setLighting(isDay ? 'day' : 'dusk');
  }, [isDay]);

  // Fetch real OpenStreetMap building polygons for this exact district
  useEffect(() => {
    let active = true;
    setGeomStatus('loading');
    api
      .worldGeometry(lat, lng)
      .then((res) => {
        if (!active) return;
        setGeomData(res);
        setGeomStatus(res.source === 'osm' && res.buildings.length >= 6 ? 'osm' : 'concept');
      })
      .catch(() => {
        if (!active) return;
        setGeomData(null);
        setGeomStatus('concept');
      });
    return () => {
      active = false;
    };
  }, [lat, lng]);

  // Initialize Three.js WebGL renderer once (never tear down when geomData arrives!)
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return undefined;

    const width = Math.max(host.clientWidth || 640, 240);
    const height = Math.max(host.clientHeight || 460, 240);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    setWebglFailed(false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.BasicShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const onLost = (ev: Event) => {
      ev.preventDefault();
      setWebglFailed(true);
    };
    const onRestored = () => {
      setWebglFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.017);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 160);
    camera.position.set(17, 13.5, 18.5);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.75;
    controls.minDistance = 8;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.target.set(0, 0.8, 0);
    controls.update();
    controlsRef.current = controls;

    const hemi = new THREE.HemisphereLight(0xcbe5ff, 0x1e293b, 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(18, 26, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 70;
    const d = 14;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rim.position.set(-16, 10, -14);
    scene.add(rim);

    // Machined architectural circular plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(11.3, 12.1, 1.1, 64),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.35 }),
    );
    plinth.position.y = -0.58;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(10.85, 10.85, 0.08, 64),
      new THREE.MeshStandardMaterial({ color: 0x162033, roughness: 0.82, metalness: 0.12 }),
    );
    deck.position.y = -0.01;
    deck.receiveShadow = true;
    scene.add(deck);

    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(10.95, 0.045, 12, 80),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.02;
    scene.add(trimRing);

    const tickMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
    const majorTickMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let i = 0; i < 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      const isMajor = i % 9 === 0;
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(isMajor ? 0.09 : 0.035, 0.02, isMajor ? 0.55 : 0.26),
        isMajor ? majorTickMat : tickMat,
      );
      tick.position.set(Math.sin(a) * 11.45, 0.01, Math.cos(a) * 11.45);
      tick.rotation.y = a;
      scene.add(tick);
    }

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 5.2, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 }),
    );
    beacon.position.y = 2.6;
    scene.add(beacon);

    const beaconTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
    );
    beaconTip.position.y = 5.2;
    scene.add(beaconTip);

    const materials: SharedMaterials = {
      bldgLow: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.68, metalness: 0.14 }),
      bldgMid: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.58, metalness: 0.18 }),
      bldgTall: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.3 }),
      landmark: new THREE.MeshStandardMaterial({
        color: 0xfcd34d,
        emissive: 0x78350f,
        emissiveIntensity: 0.22,
        roughness: 0.32,
        metalness: 0.55,
      }),
      park: new THREE.MeshStandardMaterial({ color: 0x1e4d3b, roughness: 0.9, metalness: 0.05 }),
      water: new THREE.MeshStandardMaterial({
        color: 0x0c4a6e,
        emissive: 0x0369a1,
        emissiveIntensity: 0.12,
        roughness: 0.18,
        metalness: 0.65,
      }),
      road: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9, metalness: 0.1 }),
      edgeLine: new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18 }),
    };

    const cityGroup = new THREE.Group();
    scene.add(cityGroup);

    cityGroupRef.current = cityGroup;
    materialsRef.current = materials;
    lightsRef.current = { hemi, sun, rim, scene, beacon };

    // Populate initial procedural diorama right away so user sees instant 3D!
    buildProceduralDistrict(cityGroup, lat, lng, materials);

    const applySize = () => {
      if (!host) return;
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w < 40 || h < 40) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(applySize) : null;
    observer?.observe(host);
    window.addEventListener('resize', applySize);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', applySize);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      clearGroupGeometries(cityGroup);
      controls.dispose();
      Object.values(materials).forEach((m) => m.dispose());
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      cityGroupRef.current = null;
      materialsRef.current = null;
      lightsRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
    };
    // Keep WebGL context alive permanently while mounted
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap only the building meshes when lat/lng or real OSM geometry updates
  useEffect(() => {
    const cityGroup = cityGroupRef.current;
    const materials = materialsRef.current;
    if (!cityGroup || !materials) return;

    clearGroupGeometries(cityGroup);

    const scale = 10.2 / (geomData?.radiusM || 300);
    if (geomData && geomData.source === 'osm' && geomData.buildings.length >= 6) {
      const heavyScene = geomData.buildings.length > 90;
      const addFeatures = (features: OsmPolygonFeatureDTO[], isFlat = false) => {
        for (const f of features) {
          const geo = buildExtrudedPolygon(f.pts, isFlat ? 0.8 : f.height * 1.4, scale, 10.4);
          if (!geo) continue;
          const mat =
            f.kind === 'water'
              ? materials.water
              : f.kind === 'park'
                ? materials.park
                : f.kind === 'landmark'
                  ? materials.landmark
                  : f.height >= 26
                    ? materials.bldgTall
                    : f.height >= 14
                      ? materials.bldgMid
                      : materials.bldgLow;
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.y = f.kind === 'water' ? 0.02 : f.kind === 'park' ? 0.03 : 0.04;
          mesh.castShadow = !isFlat && (!heavyScene || f.kind === 'landmark');
          mesh.receiveShadow = !heavyScene || isFlat;
          cityGroup.add(mesh);

          if (!isFlat && (!heavyScene || f.kind === 'landmark')) {
            const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), materials.edgeLine);
            edges.position.copy(mesh.position);
            cityGroup.add(edges);
          }
        }
      };

      addFeatures(geomData.water, true);
      addFeatures(geomData.parks, true);
      addFeatures(geomData.buildings, false);
    } else {
      buildProceduralDistrict(cityGroup, lat, lng, materials);
    }
  }, [lat, lng, geomData]);

  // Apply lighting preset dynamically
  useEffect(() => {
    const l = lightsRef.current;
    if (!l) return;
    if (lighting === 'day') {
      l.scene.background = new THREE.Color(0x0d1729);
      l.scene.fog = new THREE.FogExp2(0x0d1729, 0.015);
      l.hemi.color.setHex(0xe0f2fe);
      l.hemi.intensity = 1.05;
      l.sun.color.setHex(0xfff7ed);
      l.sun.intensity = 2.0;
      l.sun.position.set(18, 28, 14);
      l.rim.color.setHex(0x38bdf8);
      l.rim.intensity = 0.7;
    } else if (lighting === 'dusk') {
      l.scene.background = new THREE.Color(0x0f1526);
      l.scene.fog = new THREE.FogExp2(0x0f1526, 0.018);
      l.hemi.color.setHex(0xfed7aa);
      l.hemi.intensity = 0.65;
      l.sun.color.setHex(0xfb923c);
      l.sun.intensity = 1.45;
      l.sun.position.set(-20, 10, 12);
      l.rim.color.setHex(0x60a5fa);
      l.rim.intensity = 1.1;
    } else {
      l.scene.background = new THREE.Color(0x060b16);
      l.scene.fog = new THREE.FogExp2(0x060b16, 0.02);
      l.hemi.color.setHex(0x334155);
      l.hemi.intensity = 0.45;
      l.sun.color.setHex(0x93c5fd);
      l.sun.intensity = 0.75;
      l.sun.position.set(12, 22, -10);
      l.rim.color.setHex(0x38bdf8);
      l.rim.intensity = 1.45;
    }
  }, [lighting]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  const handleReset = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(17, 13.5, 18.5);
      controlsRef.current.target.set(0, 0.8, 0);
      controlsRef.current.update();
    }
  };

  const handleFullscreen = () => {
    const el = wrapperRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setFullscreen(true)).catch(() => undefined);
    } else {
      document.exitFullscreen?.().then(() => setFullscreen(false)).catch(() => undefined);
    }
  };

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  if (webglFailed) {
    return (
      <div className="glass-panel rounded-[2rem] h-[420px] sm:h-[520px] border border-slate-200/85 flex flex-col items-center justify-center p-8 text-center space-y-4 bg-[radial-gradient(circle_at_center,_rgba(56,189,248,0.16),_rgba(11,18,32,0.95)_70%)]">
        <div className="w-16 h-16 rounded-3xl bg-sky-400/15 border border-sky-300/30 flex items-center justify-center">
          <Box className="w-8 h-8 text-[#1D4ED8]" />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h3 className="font-display text-xl font-semibold text-[#0B1020]">{placeName}</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isTr
              ? 'Bu tarayıcıda WebGL 3B motoru başlatılamadı veya grafik belleği doldu. 3B Harita sekmesini deneyebilir ya da yeniden yükleyebilirsiniz.'
              : 'WebGL 3D rendering could not be initialized on this browser. Try switching to the 3D Map tab or reloading.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="glass-button-primary px-5 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
        >
          {isTr ? 'Sayfayı Yenile' : 'Reload Page'}
        </button>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className="relative glass-panel rounded-[2rem] overflow-hidden h-[420px] sm:h-[520px] border border-slate-200/85"
    >
      <div ref={canvasHostRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-left: Model badge */}
      <div className="absolute top-4 left-4 glass-nav rounded-2xl px-3.5 py-2 flex items-center gap-2.5 max-w-[62%]">
        <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8] shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#0B1020] truncate">{placeName}</p>
          <p className="font-mono text-[10px] text-slate-600 tabular-nums">
            {geomStatus === 'loading'
              ? (isTr ? 'Gerçek OSM 3B binalar yükleniyor…' : 'Loading real OSM 3D geometry…')
              : geomStatus === 'osm'
                ? (isTr
                  ? `Gerçek OSM 3B Maket · ${geomData?.buildingCount ?? 0} yapı`
                  : `Real OSM 3D Model · ${geomData?.buildingCount ?? 0} buildings`)
                : (isTr ? 'Konsept 3B Mimari Maket (Three.js)' : 'Concept 3D Architectural Diorama')}
          </p>
        </div>
      </div>

      {/* Top-right: Lighting toggle */}
      <div className="absolute top-4 right-4 flex items-center gap-1 glass-nav rounded-2xl p-1">
        {(
          [
            { id: 'day', icon: Sun, title: isTr ? 'Gündüz' : 'Day' },
            { id: 'dusk', icon: Sunset, title: isTr ? 'Gün batımı' : 'Dusk' },
            { id: 'night', icon: Moon, title: isTr ? 'Gece' : 'Night' },
          ] as { id: LightingPreset; icon: typeof Sun; title: string }[]
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              title={item.title}
              onClick={() => setLighting(item.id)}
              className={`p-1.5 rounded-xl cursor-pointer transition-colors ${
                lighting === item.id ? 'bg-white text-[#0B1220]' : 'text-slate-800 hover:bg-slate-900/[0.05]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          );
        })}
      </div>

      {/* Bottom-left: Orbit Controls */}
      <div className="absolute bottom-4 left-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className={`glass-nav inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-medium cursor-pointer transition-colors ${
            autoRotate ? 'bg-sky-400/25 text-blue-800 border-sky-300/40' : 'text-white hover:bg-slate-900/[0.05]'
          }`}
        >
          {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {autoRotate ? (isTr ? 'Durdur' : 'Pause') : (isTr ? 'Döndür' : 'Rotate')}
        </button>

        <button
          type="button"
          onClick={handleReset}
          title={isTr ? 'Kamerayı sıfırla' : 'Reset camera'}
          className="glass-nav p-2 rounded-2xl text-[#0B1020] hover:bg-slate-900/[0.05] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={handleFullscreen}
          title={isTr ? 'Tam ekran' : 'Fullscreen'}
          className="glass-nav p-2.5 rounded-full text-[#0B1020] hover:bg-slate-900/[0.05] cursor-pointer"
        >
          {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Bottom-right: Subtle Legend */}
      <div className="hidden sm:flex items-center gap-3 absolute bottom-4 right-4 glass-nav rounded-full px-3.5 py-1.5 text-[10px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
          {isTr ? 'Yapı' : 'Building'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-300" />
          {isTr ? 'Önemli Eser' : 'Landmark'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-700" />
          {isTr ? 'Park' : 'Park'}
        </span>
      </div>
    </div>
  );
}
