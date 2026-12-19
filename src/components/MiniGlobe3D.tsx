import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const LANDMARK_NODES: { lat: number; lng: number }[] = [
  { lat: 41.0, lng: 29.0 },   // Istanbul
  { lat: 41.9, lng: 12.5 },   // Rome
  { lat: 48.8, lng: 2.3 },    // Paris
  { lat: 30.0, lng: 31.1 },   // Giza
  { lat: 35.0, lng: 135.8 },  // Kyoto
  { lat: 40.7, lng: -74.0 },  // New York
  { lat: -13.5, lng: -72.0 }, // Cusco
  { lat: -33.8, lng: 151.2 }, // Sydney
  { lat: 39.9, lng: 32.8 },   // Ankara
  { lat: 51.5, lng: -0.1 },   // London
  { lat: 25.2, lng: 55.3 },   // Dubai
  { lat: 1.35, lng: 103.8 },  // Singapore
];

function latLngToVec3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

export function MiniGlobe3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 380;
    const height = container.clientHeight || 380;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.3, 4.9);

    scene.add(new THREE.AmbientLight(0x94a3b8, 0.7));
    const key = new THREE.DirectionalLight(0xe0f2fe, 1.8);
    key.position.set(4, 4, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rim.position.set(-5, -1, -3);
    scene.add(rim);

    const world = new THREE.Group();
    scene.add(world);

    // Translucent dark sapphire glass core
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 48, 48),
      new THREE.MeshPhysicalMaterial({
        color: 0x0f1f3d,
        roughness: 0.25,
        metalness: 0.2,
        transparent: true,
        opacity: 0.78,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
      }),
    );
    world.add(core);

    // Architectural geodesic wireframe latitude/longitude lattice
    const wire = new THREE.Mesh(
      new THREE.SphereGeometry(1.525, 28, 18),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.16,
      }),
    );
    world.add(wire);

    // Subtle glowing orbital equator ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.008, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.32 }),
    );
    ring.rotation.x = Math.PI / 2.4;
    ring.rotation.y = 0.22;
    scene.add(ring);

    // Crisp illuminated coordinate nodes
    const nodeGeo = new THREE.SphereGeometry(0.042, 12, 12);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const haloGeo = new THREE.SphereGeometry(0.09, 12, 12);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 });

    const points: THREE.Vector3[] = [];
    for (const loc of LANDMARK_NODES) {
      const p = latLngToVec3(loc.lat, loc.lng, 1.54);
      points.push(p);
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      node.position.copy(p);
      world.add(node);
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.copy(p);
      world.add(halo);
    }

    // Planetary geodesic arcs linking major global hubs across 6 continents
    const arcPairs: [number, number][] = [
      [0, 1],  // Istanbul - Rome
      [2, 5],  // Paris - New York
      [5, 6],  // New York - Cusco
      [3, 10], // Giza - Dubai
      [10, 11], // Dubai - Singapore
      [11, 4], // Singapore - Kyoto
      [4, 7],  // Kyoto - Sydney
      [9, 2],  // London - Paris
    ];
    const arcMat = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.36 });
    for (const [aIdx, bIdx] of arcPairs) {
      const a = points[aIdx];
      const b = points[bIdx];
      if (!a || !b) continue;
      const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(2.02);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(32));
      world.add(new THREE.Line(lineGeo, arcMat));
    }

    world.rotation.y = -2.0;
    world.rotation.x = 0.32;

    let dragging = false;
    let prevX = 0;
    let prevY = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      world.rotation.y += (e.clientX - prevX) * 0.007;
      world.rotation.x = Math.max(-0.8, Math.min(0.8, world.rotation.x + (e.clientY - prevY) * 0.005));
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 380;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!dragging) world.rotation.y += 0.0022;
      ring.rotation.z += 0.0012;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="w-full h-[300px] sm:h-[360px] flex items-center justify-center">
        <div className="w-52 h-52 rounded-full glass-panel flex items-center justify-center text-sky-200 font-mono text-xs tracking-widest uppercase">
          Global Atlas
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      title="Sürükleyerek döndürün"
      className="w-full h-[300px] sm:h-[360px] lg:h-[400px] cursor-grab active:cursor-grabbing select-none"
    />
  );
}
