import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Pause, Play, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PHOTOREALISTIC_MONUMENTS, type PhotorealisticMonument } from '../data/photorealisticMonuments.ts';
import { useApp } from '../context/AuthContext.tsx';

function detectWebGLSupport(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    return true;
  } catch {
    return false;
  }
}

export function PhotorealisticOrbit3D({
  initialIndex = 0,
  onAskAI,
  compact = false,
}: {
  initialIndex?: number;
  onAskAI?: (prompt: string) => void;
  compact?: boolean;
}) {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const [selectedIdx, setSelectedIdx] = useState(initialIndex);
  const [playing, setPlaying] = useState(true);
  const [activeLayerIdx, setActiveLayerIdx] = useState(0);
  const [webglReady, setWebglReady] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playingRef = useRef(playing);
  const monumentRef = useRef<PhotorealisticMonument>(PHOTOREALISTIC_MONUMENTS[selectedIdx]);
  const layerIdxRef = useRef(activeLayerIdx);

  playingRef.current = playing;
  monumentRef.current = PHOTOREALISTIC_MONUMENTS[selectedIdx];
  layerIdxRef.current = activeLayerIdx;

  // Auto-cycle monuments and highlight layers with ZERO slider interaction needed
  useEffect(() => {
    if (!playing) return;
    const layerTimer = window.setInterval(() => {
      setActiveLayerIdx((prev) => (prev + 1) % monumentRef.current.layers.length);
    }, 3400);
    const monTimer = window.setInterval(() => {
      setSelectedIdx((prev) => (prev + 1) % PHOTOREALISTIC_MONUMENTS.length);
      setActiveLayerIdx(0);
    }, 10500);
    return () => {
      window.clearInterval(layerTimer);
      window.clearInterval(monTimer);
    };
  }, [playing]);

  // Real Three.js Photorealistic Multi-Layer Depth Orbit Stage
  useEffect(() => {
    if (!detectWebGLSupport()) {
      setWebglReady(false);
      return;
    }
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 460);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onLost = (ev: Event) => {
      ev.preventDefault();
      setWebglReady(false);
    };
    const onRestored = () => setWebglReady(true);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 640) / (container.clientHeight || 460),
      0.1,
      100,
    );
    camera.position.set(0, 0.35, 7.6);

    // Three-point luminous gallery lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.45);
    keyLight.position.set(5, 6, 7);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.9);
    rimLight.position.set(-5, 2, -4);
    scene.add(rimLight);

    // Layered photorealistic monument stage
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const loader = new THREE.TextureLoader();
    const loadTex = (url: string) => {
      const tex = loader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      return tex;
    };

    const initialTex = loadTex(monumentRef.current.photo);

    // Main curved architectural glass slab displaying the real photograph
    const heroGeo = new THREE.PlaneGeometry(5.6, 3.15, 24, 14);
    const pos = heroGeo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      pos.setZ(i, -0.045 * x * x);
    }
    heroGeo.computeVertexNormals();

    const heroMat = new THREE.MeshStandardMaterial({
      map: initialTex,
      roughness: 0.28,
      metalness: 0.08,
    });
    const heroMesh = new THREE.Mesh(heroGeo, heroMat);
    stageGroup.add(heroMesh);

    // Frosted glass frame backing for realistic depth separation
    const backingGeo = new THREE.PlaneGeometry(5.96, 3.5, 24, 1);
    const bPos = backingGeo.attributes.position;
    for (let i = 0; i < bPos.count; i += 1) {
      const x = bPos.getX(i);
      bPos.setZ(i, -0.045 * x * x - 0.14);
    }
    backingGeo.computeVertexNormals();
    const backingMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.05,
      transparent: true,
      opacity: 0.55,
      clearcoat: 1.0,
    });
    stageGroup.add(new THREE.Mesh(backingGeo, backingMat));

    // Parallax depth veil slice — real cropped photograph layer floating forward
    const midGeo = new THREE.PlaneGeometry(4.8, 2.55, 16, 8);
    const midMat = new THREE.MeshStandardMaterial({
      map: initialTex,
      roughness: 0.22,
      metalness: 0.12,
      transparent: true,
      opacity: 0.28,
    });
    const midSlice = new THREE.Mesh(midGeo, midMat);
    midSlice.position.z = 0.36;
    stageGroup.add(midSlice);

    // Subtle specular architectural shadow plane beneath stage
    const floorGeo = new THREE.CircleGeometry(3.8, 48);
    const floorMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.05;
    stageGroup.add(floor);

    // Luminous drifting atmospheric particles
    const moteCount = 64;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i += 1) {
      motePositions[i * 3] = (Math.random() - 0.5) * 9.5;
      motePositions[i * 3 + 1] = (Math.random() - 0.5) * 5.2;
      motePositions[i * 3 + 2] = (Math.random() - 0.5) * 4.5 + 0.5;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0x1d4ed8,
      size: 0.045,
      transparent: true,
      opacity: 0.28,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    let lastPhotoUrl = monumentRef.current.photo;
    let targetPtrX = 0;
    let targetPtrY = 0;
    let curPtrX = 0;
    let curPtrY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      targetPtrX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      targetPtrY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    };
    container.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let rafId = 0;
    let elapsedOrbit = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (playingRef.current) elapsedOrbit += dt;

      // Hot-swap texture seamlessly whenever monument changes
      if (monumentRef.current.photo !== lastPhotoUrl) {
        lastPhotoUrl = monumentRef.current.photo;
        const nextTex = loadTex(lastPhotoUrl);
        heroMat.map = nextTex;
        heroMat.needsUpdate = true;
        midMat.map = nextTex;
        midMat.needsUpdate = true;
      }

      curPtrX += (targetPtrX - curPtrX) * 0.05;
      curPtrY += (targetPtrY - curPtrY) * 0.05;

      // Continuous autonomous cinematic 3D camera orbit — zero slider needed!
      const orbitAngle = Math.sin(elapsedOrbit * 0.42) * 0.34;
      const bobY = Math.sin(elapsedOrbit * 0.65) * 0.22;
      const breathingDepth = 0.28 + (Math.sin(elapsedOrbit * 0.9) * 0.5 + 0.5) * 0.34;

      camera.position.x = Math.sin(orbitAngle) * 2.15 + curPtrX * 0.65;
      camera.position.y = 0.24 + bobY - curPtrY * 0.35;
      camera.position.z = 6.9 + Math.cos(orbitAngle * 1.4) * 0.45;
      camera.lookAt(0, 0, 0);

      stageGroup.rotation.y = Math.sin(elapsedOrbit * 0.36) * 0.14;
      stageGroup.rotation.x = Math.cos(elapsedOrbit * 0.28) * 0.035;
      midSlice.position.z = breathingDepth + layerIdxRef.current * 0.14;

      motes.rotation.y = elapsedOrbit * 0.04;
      motes.position.y = Math.sin(elapsedOrbit * 0.3) * 0.14;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      container.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      renderer.dispose();
      heroGeo.dispose();
      backingGeo.dispose();
      midGeo.dispose();
      floorGeo.dispose();
      moteGeo.dispose();
    };
  }, []);

  const current = PHOTOREALISTIC_MONUMENTS[selectedIdx];
  const activeLayer = current.layers[activeLayerIdx] ?? current.layers[0];

  return (
    <div className="glass-panel rounded-[32px] p-5 sm:p-8 overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide mb-1.5">
            {isTr ? 'Otomatik 3B Fotogerçekçi Sahne' : 'Autonomous 3D Photorealistic Stage'}
          </p>
          <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0B1020] leading-tight">
            {isTr ? current.nameTr : current.name}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {current.city}, {current.country} · <span className="font-mono tabular-nums">{current.year}</span> · {current.material}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="glass-button h-10 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? (isTr ? 'Duraklat' : 'Auto-Orbit On') : (isTr ? 'Devam Et' : 'Paused')}</span>
          </button>
          <button
            type="button"
            onClick={() => onAskAI?.(isTr ? current.surprisePromptTr : current.surprisePrompt)}
            className="glass-button-primary h-10 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isTr ? 'AI’a Sor' : 'Ask Guide'}</span>
          </button>
        </div>
      </div>

      <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-12' : 'lg:grid-cols-12'} gap-6 items-stretch`}>
        {/* Real 3D Photorealistic Camera Orbit Stage */}
        <div className="lg:col-span-8 relative rounded-[24px] overflow-hidden bg-gradient-to-br from-[#EAF0F8] via-[#F7F9FC] to-[#E6ECF5] dark:from-[#0C1426] dark:via-[#111C34] dark:to-[#0A1120] border border-slate-200/80 dark:border-white/10 min-h-[340px] sm:min-h-[430px]">
          {webglReady ? (
            <div ref={containerRef} className="w-full h-full min-h-[340px] sm:min-h-[430px]" />
          ) : (
            <div className="relative w-full h-full min-h-[340px] sm:min-h-[430px] overflow-hidden">
              <img
                src={current.photo}
                alt={isTr ? current.nameTr : current.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover animate-ken-burns"
              />
            </div>
          )}

          {/* Subtle floating layer caption synced automatically */}
          <div className="absolute bottom-4 left-4 right-4 z-10 pointer-events-none">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${current.id}-${activeLayerIdx}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.35 }}
                className="max-w-md rounded-2xl bg-white/86 dark:bg-[#0D1526]/88 backdrop-blur-xl border border-white/95 dark:border-white/15 p-3.5 shadow-[0_12px_32px_rgba(15,23,42,0.12)]"
              >
                <div className="text-[11px] font-semibold text-[#1E40AF] dark:text-[#60A5FA] mb-0.5">
                  {activeLayer.material}
                </div>
                <div className="font-display text-sm font-bold text-[#0B1020]">
                  {isTr ? activeLayer.nameTr : activeLayer.name}
                </div>
                <div className="text-xs text-slate-600 leading-relaxed mt-0.5">
                  {isTr ? activeLayer.detailTr : activeLayer.detail}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Auto-cycling architectural layer breakdown */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            {current.layers.map((layer, idx) => {
              const isAct = idx === activeLayerIdx;
              return (
                <button
                  key={layer.name}
                  type="button"
                  onClick={() => {
                    setActiveLayerIdx(idx);
                    setPlaying(false);
                  }}
                  className={`w-full text-left rounded-2xl p-4 transition-all cursor-pointer border ${
                    isAct
                      ? 'bg-white border-[#1E40AF]/40 shadow-[0_10px_28px_rgba(30,64,175,0.10)] dark:bg-white/12 dark:border-[#60A5FA]/45'
                      : 'bg-white/55 border-slate-200/70 hover:bg-white/85 dark:bg-white/5 dark:border-white/10 dark:hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#0B1020]">
                      {isTr ? layer.nameTr : layer.name}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      0{idx + 1}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">
                    {isTr ? layer.detailTr : layer.detail}
                  </p>
                </button>
              );
            })}
          </div>

          <Link
            to={`/locations/${current.slug}`}
            className="glass-button h-11 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-2"
          >
            <span>{isTr ? 'Tam Arşiv Dosyası' : 'Open Full Monument Dossier'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Monument photo switcher strip */}
      <div className="mt-6 flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
        {PHOTOREALISTIC_MONUMENTS.map((m, idx) => {
          const active = idx === selectedIdx;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedIdx(idx);
                setActiveLayerIdx(0);
              }}
              className={`inline-flex items-center gap-2.5 p-1.5 pr-4 rounded-full border transition-all shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0B1020] text-white border-[#0B1020] shadow-md dark:bg-[#60A5FA] dark:text-[#070B14] dark:border-[#60A5FA]'
                  : 'bg-white/75 text-[#0B1020] border-slate-200/80 hover:bg-white dark:bg-white/8 dark:text-slate-100 dark:border-white/10 dark:hover:bg-white/15'
              }`}
            >
              <img
                src={m.photo}
                alt={isTr ? m.nameTr : m.name}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover shrink-0"
              />
              <span className="text-xs font-semibold whitespace-nowrap">
                {isTr ? m.nameTr : m.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
