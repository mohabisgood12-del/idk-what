import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Orbit, Pause, Play, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AuthContext.tsx';

interface PlanetSpec {
  id: string;
  nameTr: string;
  nameEn: string;
  color: number;
  radius: number;
  orbit: number;
  speed: number;
  ring?: boolean;
  distanceAu: string;
  orbitalPeriod: string;
  diameterKm: string;
  moons: string;
  factTr: string;
  factEn: string;
}

const PLANETS: PlanetSpec[] = [
  { id: 'mercury', nameTr: 'Merkür', nameEn: 'Mercury', color: 0xa8a29e, radius: 0.28, orbit: 3.4, speed: 1.45, distanceAu: '0.39 AU', orbitalPeriod: '88 days', diameterKm: '4,879 km', moons: '0', factTr: 'Güneş’e en yakın ve en hızlı dönen kayalık gezegen.', factEn: 'Closest and fastest-orbiting rocky planet.' },
  { id: 'venus', nameTr: 'Venüs', nameEn: 'Venus', color: 0xfde68a, radius: 0.48, orbit: 4.8, speed: 1.05, distanceAu: '0.72 AU', orbitalPeriod: '225 days', diameterKm: '12,104 km', moons: '0', factTr: 'Kalın karbondioksit atmosferiyle en sıcak gezegendir.', factEn: 'Hottest planet due to a dense CO2 greenhouse atmosphere.' },
  { id: 'earth', nameTr: 'Dünya', nameEn: 'Earth', color: 0x38bdf8, radius: 0.52, orbit: 6.4, speed: 0.85, distanceAu: '1.00 AU', orbitalPeriod: '365.25 days', diameterKm: '12,742 km', moons: '1', factTr: 'Bilinen tek yaşam ve sıvı okyanus barındıran gezegen.', factEn: 'Only known world with liquid surface oceans and life.' },
  { id: 'mars', nameTr: 'Mars', nameEn: 'Mars', color: 0xf87171, radius: 0.36, orbit: 8.1, speed: 0.68, distanceAu: '1.52 AU', orbitalPeriod: '687 days', diameterKm: '6,779 km', moons: '2', factTr: 'Güneş Sistemi’nin en yüksek dağı Olympus Mons’a ev sahipliği yapar.', factEn: 'Home to Olympus Mons, the tallest volcano in the solar system.' },
  { id: 'jupiter', nameTr: 'Jüpiter', nameEn: 'Jupiter', color: 0xfdba74, radius: 1.25, orbit: 11.2, speed: 0.42, distanceAu: '5.20 AU', orbitalPeriod: '11.9 years', diameterKm: '139,820 km', moons: '95', factTr: 'En büyük gaz devi; Büyük Kırmızı Leke yüzyıllardır sürer.', factEn: 'Largest gas giant; the Great Red Spot has raged for centuries.' },
  { id: 'saturn', nameTr: 'Satürn', nameEn: 'Saturn', color: 0xfef08a, radius: 1.02, orbit: 14.8, speed: 0.32, ring: true, distanceAu: '9.58 AU', orbitalPeriod: '29.4 years', diameterKm: '116,460 km', moons: '146', factTr: 'Buz ve kayadan oluşan görkemli halka sistemiyle tanınır.', factEn: 'Famed for its sweeping system of icy planetary rings.' },
  { id: 'uranus', nameTr: 'Uranüs', nameEn: 'Uranus', color: 0x67e8f9, radius: 0.72, orbit: 18.0, speed: 0.23, distanceAu: '19.2 AU', orbitalPeriod: '84 years', diameterKm: '50,724 km', moons: '28', factTr: '98 derece yatık ekseni nedeniyle yan yatmış gibi döner.', factEn: 'Rotates nearly on its side with an axial tilt of 98 degrees.' },
  { id: 'neptune', nameTr: 'Neptün', nameEn: 'Neptune', color: 0x60a5fa, radius: 0.7, orbit: 21.0, speed: 0.18, distanceAu: '30.1 AU', orbitalPeriod: '165 years', diameterKm: '49,244 km', moons: '16', factTr: 'Güneş’e en uzak buz devi; saatte 2.000 km’yi aşan rüzgarlar.', factEn: 'Outermost ice giant hosting supersonic winds over 2,000 km/h.' },
];

export function SolarSystemPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';

  const hostRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const pausedRef = useRef(false);

  const [selected, setSelected] = useState<PlanetSpec>(PLANETS[2]);
  const [paused, setPaused] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  pausedRef.current = paused;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const width = Math.max(host.clientWidth || 720, 260);
    const height = Math.max(host.clientHeight || 520, 260);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const onLost = (ev: Event) => {
      ev.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050914);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.2, 260);
    camera.position.set(0, 21, 32);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 8;
    controls.maxDistance = 68;
    controlsRef.current = controls;

    // Lights
    scene.add(new THREE.AmbientLight(0x334155, 0.6));
    const sunLight = new THREE.PointLight(0xfff7ed, 3.2, 120, 0.2);
    scene.add(sunLight);

    // Sun
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    );
    scene.add(sun);

    const sunHalo = new THREE.Mesh(
      new THREE.SphereGeometry(2.75, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.16, side: THREE.BackSide }),
    );
    scene.add(sunHalo);

    // Background stars
    const starPos = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i += 1) {
      const r = 65 + Math.random() * 60;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPos[i * 3 + 2] = r * Math.cos(phi);
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starsGeo, new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.25 })));

    // Planets & Orbit Rings
    const planetMeshes: { mesh: THREE.Mesh; spec: PlanetSpec; angle: number }[] = [];
    for (let i = 0; i < PLANETS.length; i += 1) {
      const spec = PLANETS[i];
      const ringGeo = new THREE.RingGeometry(spec.orbit - 0.04, spec.orbit + 0.04, 96);
      const orbitRing = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: 0x334155, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }),
      );
      orbitRing.rotation.x = Math.PI / 2;
      scene.add(orbitRing);

      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(spec.radius, 24, 24),
        new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.65, metalness: 0.08 }),
      );
      mesh.userData = { planetId: spec.id };

      if (spec.ring) {
        const satRing = new THREE.Mesh(
          new THREE.RingGeometry(spec.radius * 1.35, spec.radius * 2.2, 48),
          new THREE.MeshBasicMaterial({ color: 0xfef9c3, side: THREE.DoubleSide, transparent: true, opacity: 0.65 }),
        );
        satRing.rotation.x = Math.PI / 2.4;
        mesh.add(satRing);
      }

      scene.add(mesh);
      planetMeshes.push({ mesh, spec, angle: i * 0.92 });
    }

    // Raycaster click to select planet
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(planetMeshes.map((p) => p.mesh), false);
      if (hits.length > 0) {
        const id = hits[0].object.userData?.planetId as string | undefined;
        const found = PLANETS.find((p) => p.id === id);
        if (found) setSelected(found);
      }
    };
    renderer.domElement.addEventListener('click', onClick);

    const onResize = () => {
      if (!host) return;
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w < 40 || h < 40) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const obs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    obs?.observe(host);

    let rafId = 0;
    let last = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!pausedRef.current) {
        for (const p of planetMeshes) {
          p.angle += p.spec.speed * dt * 0.45;
          p.mesh.position.set(Math.cos(p.angle) * p.spec.orbit, 0, Math.sin(p.angle) * p.spec.orbit);
          p.mesh.rotation.y += dt * 0.4;
        }
      }
      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      obs?.disconnect();
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  const resetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 21, 32);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-14 space-y-6">
      <section className="glass-panel rounded-[2rem] px-6 sm:px-8 py-7 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-teal-300 flex items-center gap-2">
            <Orbit className="w-3.5 h-3.5" />
            {isTr ? 'İnteraktif 3B Yörünge' : 'Interactive 3D Orbits'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
            {isTr ? '3B Güneş Sistemi Gezgini' : '3D Solar System Explorer'}
          </h1>
          <p className="text-sm text-slate-300">
            {isTr
              ? 'Sürükleyerek döndürün, yakınlaştırın ve herhangi bir gezegene tıklayarak gerçek verilerini görün.'
              : 'Orbit, zoom, and click any planet to inspect its real astronomical telemetry.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            className="glass-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-semibold cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? (isTr ? 'Devam Et' : 'Resume') : (isTr ? 'Duraklat' : 'Pause')}
          </button>
          <button
            type="button"
            onClick={resetCamera}
            className="glass-btn-secondary p-2.5 rounded-2xl cursor-pointer"
            title={isTr ? 'Sıfırla' : 'Reset'}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 glass-panel rounded-[2rem] overflow-hidden h-[440px] sm:h-[520px] border border-white/15">
          {webglFailed ? (
            <div className="h-full flex items-center justify-center p-6 text-sm text-slate-300 text-center">
              {isTr ? 'Bu cihazda 3B WebGL motoru kullanılamıyor.' : 'WebGL 3D rendering is unavailable on this device.'}
            </div>
          ) : (
            <div ref={hostRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
          )}
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span
                className="w-5 h-5 rounded-full shrink-0 border border-white/30"
                style={{ backgroundColor: `#${selected.color.toString(16).padStart(6, '0')}` }}
              />
              <h2 className="font-display text-2xl font-semibold text-white">
                {isTr ? selected.nameTr : selected.nameEn}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {isTr ? selected.factTr : selected.factEn}
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-white/10">
              <div>
                <p className="text-slate-400">{isTr ? 'Uzaklık' : 'Distance'}</p>
                <p className="font-mono text-white mt-0.5">{selected.distanceAu}</p>
              </div>
              <div>
                <p className="text-slate-400">{isTr ? 'Yörünge Süresi' : 'Orbital Period'}</p>
                <p className="font-mono text-white mt-0.5">{selected.orbitalPeriod}</p>
              </div>
              <div>
                <p className="text-slate-400">{isTr ? 'Çap' : 'Diameter'}</p>
                <p className="font-mono text-white mt-0.5">{selected.diameterKm}</p>
              </div>
              <div>
                <p className="text-slate-400">{isTr ? 'Bilinen Uydu' : 'Known Moons'}</p>
                <p className="font-mono text-white mt-0.5">{selected.moons}</p>
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-4 grid grid-cols-2 gap-2">
            {PLANETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelected(p)}
                className={`px-3 py-2 rounded-2xl text-xs font-medium text-left flex items-center gap-2 cursor-pointer border transition-colors ${
                  selected.id === p.id
                    ? 'bg-white/15 border-sky-300/50 text-white'
                    : 'bg-white/5 border-white/8 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: `#${p.color.toString(16).padStart(6, '0')}` }}
                />
                {isTr ? p.nameTr : p.nameEn}
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
