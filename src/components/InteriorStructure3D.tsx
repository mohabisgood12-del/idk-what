import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { LocationDetailDTO } from '../../shared/contracts.ts';

export type ViewMode3D2D = '3d' | '2d';
export type ShapeMode = 'layers' | 'cutaway' | 'whole';
export type CameraAnglePreset = 'iso' | 'front' | 'top' | 'inside';

export interface InteriorPartMeta {
  id: string;
  label: string;
  labelTr: string;
  material: string;
  color: string;
  isOuterShell?: boolean;
}

interface BuiltLayer {
  meta: InteriorPartMeta;
  group: THREE.Group;
  baseY: number;
  explodeY: number;
  cutawayOffset: THREE.Vector3;
  materials: THREE.MeshStandardMaterial[];
  baseEmissive: number[];
}

export type ArchetypeId =
  | 'dome-sanctuary'
  | 'pyramid-tomb'
  | 'amphitheater'
  | 'classical-temple'
  | 'mausoleum'
  | 'tower'
  | 'fortress'
  | 'aqueduct'
  | 'palace';

export function detectArchetype(detail: Pick<LocationDetailDTO, 'slug' | 'officialName' | 'category'>): ArchetypeId {
  const s = `${detail.slug} ${detail.officialName} ${detail.category}`.toLowerCase();
  if (s.includes('pyramid') || s.includes('giza') || s.includes('ziggurat')) return 'pyramid-tomb';
  if (s.includes('colosseum') || s.includes('amphitheat') || s.includes('arena') || s.includes('epidaurus')) return 'amphitheater';
  if (s.includes('taj') || s.includes('mausoleum') || s.includes('tomb')) return 'mausoleum';
  if (s.includes('parthenon') || s.includes('acropolis') || s.includes('temple') || s.includes('pantheon')) return 'classical-temple';
  if (s.includes('eiffel') || s.includes('tower') || s.includes('minaret') || s.includes('beacon')) return 'tower';
  if (s.includes('aqueduct') || s.includes('bridge') || s.includes('pont')) return 'aqueduct';
  if (s.includes('fortress') || s.includes('castle') || s.includes('citadel') || s.includes('wall') || s.includes('kale') || s.includes('alhambra')) return 'fortress';
  if (s.includes('mosque') || s.includes('church') || s.includes('hagia') || s.includes('sophia') || s.includes('cathedral') || s.includes('basilica') || s.includes('cami')) return 'dome-sanctuary';
  return 'palace';
}

function makeTexture(hex: string, strength = 18, lined = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 256, 256);
    const img = ctx.getImageData(0, 0, 256, 256);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.sin(i * 0.019) * 0.55 + (Math.random() - 0.5)) * strength;
      d[i] = Math.min(255, Math.max(0, d[i] + n));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
    if (lined) {
      ctx.strokeStyle = 'rgba(0,0,0,0.09)';
      ctx.lineWidth = 1;
      for (let y = 0; y < 256; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
      for (let y = 0; y < 256; y += 32) {
        const offset = (y / 32) % 2 === 0 ? 0 : 32;
        for (let x = offset; x < 256; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 32);
          ctx.stroke();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMat(
  hex: string,
  roughness: number,
  metalness: number,
  cache: Map<string, THREE.CanvasTexture>,
  lined = true,
  doubleSide = false,
): THREE.MeshStandardMaterial {
  const key = `${hex}|${lined ? 1 : 0}`;
  let tex = cache.get(key);
  if (!tex) {
    tex = makeTexture(hex, metalness > 0.4 ? 10 : 20, lined);
    cache.set(key, tex);
  }
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex,
    roughness,
    metalness,
    envMapIntensity: 0.95,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    transparent: false,
  });
}

function buildAssembly(archetype: ArchetypeId, cache: Map<string, THREE.CanvasTexture>): {
  root: THREE.Group;
  layers: BuiltLayer[];
} {
  const root = new THREE.Group();
  const layers: BuiltLayer[] = [];

  const add = (
    meta: InteriorPartMeta,
    explodeY: number,
    cutawayOffset: [number, number, number],
    builder: (g: THREE.Group, pushMat: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial) => void,
  ) => {
    const g = new THREE.Group();
    const materials: THREE.MeshStandardMaterial[] = [];
    const baseEmissive: number[] = [];
    const pushMat = (m: THREE.MeshStandardMaterial) => {
      materials.push(m);
      baseEmissive.push(m.emissiveIntensity);
      return m;
    };
    builder(g, pushMat);
    root.add(g);
    layers.push({
      meta,
      group: g,
      baseY: g.position.y,
      explodeY,
      cutawayOffset: new THREE.Vector3(...cutawayOffset),
      materials,
      baseEmissive,
    });
  };

  if (archetype === 'pyramid-tomb') {
    add(
      { id: 'bedrock', label: 'Subterranean Bedrock', labelTr: 'Ana Kaya ve Alt Oda', material: 'Limestone plateau', color: '#78716C' },
      -1.45,
      [0, 0, 0],
      (g, pm) => {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.55, 5.6), pm(makeMat('#8A7F72', 0.92, 0.02, cache)));
        slab.position.y = -1.65;
        const subChamber = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.7), pm(makeMat('#3D352E', 0.85, 0.05, cache, false)));
        subChamber.position.set(0, -1.5, 0.15);
        g.add(slab, subChamber);
      },
    );
    add(
      { id: 'chambers', label: 'Granite Chambers & Grand Gallery', labelTr: 'Granit Odalar ve Büyük Galeri', material: 'Aswan red granite', color: '#9A3412' },
      0.0,
      [0, 0.15, 0],
      (g, pm) => {
        const granite = pm(makeMat('#B45A3C', 0.58, 0.08, cache, false));
        const gold = pm(makeMat('#D4A349', 0.25, 0.85, cache, false));
        // Descending shaft
        const desc = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 2.3), granite);
        desc.rotation.x = 0.45;
        desc.position.set(0, -0.78, 1.05);
        // Queen's chamber
        const queen = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.65), granite);
        queen.position.set(0, -0.58, -0.05);
        // Grand Gallery
        const gallery = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 1.7), granite);
        gallery.rotation.x = -0.46;
        gallery.position.set(0, -0.1, 0.28);
        // King's chamber + sarcophagus
        const king = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 0.85), granite);
        king.position.set(-0.22, 0.32, -0.25);
        const sarcophagus = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.2), gold);
        sarcophagus.position.set(-0.32, 0.14, -0.25);
        g.add(desc, queen, gallery, king, sarcophagus);
      },
    );
    add(
      { id: 'core', label: 'Stepped Limestone Core', labelTr: 'Basamaklı Kireçtaşı Çekirdek', material: 'Quarried nummulitic stone', color: '#C6A97B', isOuterShell: true },
      0.85,
      [0, 0, -1.6],
      (g, pm) => {
        const coreMat = pm(makeMat('#C9AB7E', 0.88, 0.02, cache));
        const tiers = [
          { w: 4.5, h: 0.62, y: -1.06 },
          { w: 3.6, h: 0.62, y: -0.44 },
          { w: 2.7, h: 0.62, y: 0.18 },
          { w: 1.85, h: 0.58, y: 0.78 },
        ];
        tiers.forEach((t) => {
          const b = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w * 0.5), coreMat);
          b.position.set(0, t.y, -t.w * 0.25);
          g.add(b);
        });
      },
    );
    add(
      { id: 'casing', label: 'Outer Tura Casing', labelTr: 'Dış Beyaz Kireçtaşı Kaplama', material: 'Polished white limestone', color: '#E7E0D2', isOuterShell: true },
      1.65,
      [1.8, 0.2, 1.5],
      (g, pm) => {
        const casing = pm(makeMat('#EDE6D6', 0.48, 0.04, cache, true, true));
        const shell = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.25, 4, 1, true, 0, Math.PI * 1.48), casing);
        shell.rotation.y = Math.PI / 4;
        shell.position.y = 0.26;
        g.add(shell);
      },
    );
    add(
      { id: 'capstone', label: 'Electrum Pyramidion', labelTr: 'Altın Zirve Taşı', material: 'Gold-silver electrum', color: '#D9A760' },
      2.55,
      [0, 0.8, 0],
      (g, pm) => {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.56, 4), pm(makeMat('#E3B65E', 0.18, 0.92, cache, false)));
        cap.rotation.y = Math.PI / 4;
        cap.position.y = 1.98;
        g.add(cap);
      },
    );
    return { root, layers };
  }

  if (archetype === 'amphitheater') {
    add(
      { id: 'base', label: 'Travertine Ring Foundation', labelTr: 'Traverten Temel Halkası', material: 'Roman opus caementicium', color: '#A8A29E' },
      -1.45,
      [0, 0, 0],
      (g, pm) => {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.9, 0.45, 40), pm(makeMat('#8E867B', 0.9, 0.03, cache)));
        base.scale.set(1.18, 1, 0.88);
        base.position.y = -1.45;
        g.add(base);
      },
    );
    add(
      { id: 'hypogeum', label: 'Hypogeum Tunnels & Lifts', labelTr: 'Yeraltı Tünelleri ve Asansörler', material: 'Brick corridors & hoists', color: '#9A3412' },
      -0.35,
      [0, 0, 0],
      (g, pm) => {
        const brick = pm(makeMat('#A8583B', 0.82, 0.04, cache));
        for (let r = 0.55; r <= 1.35; r += 0.4) {
          const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.55, 28, 1, true), brick);
          wall.material.side = THREE.DoubleSide;
          wall.scale.set(1.18, 1, 0.88);
          wall.position.y = -0.95;
          g.add(wall);
        }
        for (let i = 0; i < 6; i += 1) {
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.48, 0.08), brick);
          spoke.rotation.y = (i / 6) * Math.PI;
          spoke.position.y = -0.95;
          g.add(spoke);
        }
      },
    );
    add(
      { id: 'arena', label: 'Arena Floor & Sand', labelTr: 'Ahşap Arena Zemini', material: 'Timber planks & river sand', color: '#D6B88C' },
      0.35,
      [0, 0.15, 0],
      (g, pm) => {
        const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.12, 32), pm(makeMat('#DFC7A0', 0.86, 0.01, cache, false)));
        floor.scale.set(1.18, 1, 0.88);
        floor.position.y = -0.55;
        g.add(floor);
      },
    );
    add(
      { id: 'cavea', label: 'Stepped Seating Tiers (Cavea)', labelTr: 'Basamaklı Seyirci Tribünleri', material: 'Marble & concrete wedges', color: '#C8BFA8', isOuterShell: true },
      1.05,
      [0, 0, -1.2],
      (g, pm) => {
        const marble = pm(makeMat('#D2C8B6', 0.65, 0.03, cache, true, true));
        [1.75, 2.05, 2.35].forEach((r, i) => {
          const tier = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.25, r, 0.38, 36, 1, true, Math.PI * 0.2, Math.PI * 1.6), marble);
          tier.scale.set(1.18, 1, 0.88);
          tier.position.y = -0.32 + i * 0.34;
          g.add(tier);
        });
      },
    );
    add(
      { id: 'facade', label: 'Outer Arched Arcade Wall', labelTr: 'Dış Kemerli Cephe Duvarı', material: 'Tivoli travertine stone', color: '#D9C5A3', isOuterShell: true },
      1.8,
      [0, 0.25, -1.8],
      (g, pm) => {
        const trav = pm(makeMat('#D8C4A4', 0.62, 0.04, cache, true, true));
        const outer = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.62, 1.42, 42, 1, true, Math.PI * 0.32, Math.PI * 1.36), trav);
        outer.scale.set(1.18, 1, 0.88);
        outer.position.y = 0.22;
        g.add(outer);
      },
    );
    add(
      { id: 'crown', label: 'Attic Ring & Velarium Masts', labelTr: 'Üst Taç ve Gölgelik Direkleri', material: 'Travertine & cedar poles', color: '#9A6324' },
      2.55,
      [0, 0.65, 0],
      (g, pm) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(2.52, 0.11, 10, 48), pm(makeMat('#CBB795', 0.55, 0.05, cache)));
        ring.rotation.x = Math.PI / 2;
        ring.scale.set(1.18, 0.88, 1);
        ring.position.y = 0.98;
        g.add(ring);
        const mastMat = pm(makeMat('#7D5A3B', 0.8, 0.05, cache, false));
        for (let i = 0; i < 16; i += 1) {
          const a = (i / 16) * Math.PI * 2;
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.65, 6), mastMat);
          m.position.set(Math.cos(a) * 2.52 * 1.18, 1.32, Math.sin(a) * 2.52 * 0.88);
          g.add(m);
        }
      },
    );
    return { root, layers };
  }

  if (archetype === 'classical-temple') {
    add(
      { id: 'stylobate', label: 'Stepped Marble Stylobate', labelTr: 'Basamaklı Mermer Platform', material: 'Pentelic marble', color: '#A8A29E' },
      -1.4,
      [0, 0, 0],
      (g, pm) => {
        const m = pm(makeMat('#D2CEC4', 0.58, 0.04, cache));
        const s1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 3.2), m);
        s1.position.y = -1.35;
        const s2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.25, 2.85), m);
        s2.position.y = -1.1;
        g.add(s1, s2);
      },
    );
    add(
      { id: 'cella', label: 'Inner Cella Sanctuary & Statue', labelTr: 'İç Kutsal Oda ve Heykel', material: 'Marble walls & gilded bronze', color: '#B45309' },
      -0.1,
      [0, 0, 0],
      (g, pm) => {
        const m = pm(makeMat('#CFC6B6', 0.6, 0.04, cache));
        const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 0.22), m);
        back.position.set(0, -0.22, -0.68);
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 1.5), m);
        sideL.position.set(-1.55, -0.22, 0);
        const sideR = sideL.clone();
        sideR.position.x = 1.55;
        const statue = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.05, 12), pm(makeMat('#E3B65E', 0.2, 0.9, cache, false)));
        statue.position.set(-0.2, -0.45, -0.1);
        g.add(back, sideL, sideR, statue);
      },
    );
    add(
      { id: 'peristyle', label: 'Fluted Doric Columns', labelTr: 'Yivli Dor Sütunları', material: 'Stacked marble drums', color: '#E5DFD3', isOuterShell: true },
      0.85,
      [0, 0, 1.2],
      (g, pm) => {
        const m = pm(makeMat('#E7E0D2', 0.45, 0.04, cache));
        for (let i = -3; i <= 3; i += 1) {
          const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 1.58, 16), m);
          cf.position.set(i * 0.68, -0.2, 1.22);
          const cb = cf.clone();
          cb.position.z = -1.22;
          g.add(cf, cb);
        }
        for (let j = -1; j <= 1; j += 1) {
          const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 1.58, 16), m);
          cl.position.set(-2.32, -0.2, j * 0.72);
          const cr = cl.clone();
          cr.position.x = 2.32;
          g.add(cl, cr);
        }
      },
    );
    add(
      { id: 'frieze', label: 'Carved Entablature & Frieze', labelTr: 'Oymalı Friz ve Baştaban', material: 'Sculpted marble beams', color: '#D4CBB8' },
      1.65,
      [0, 0.35, 0],
      (g, pm) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.42, 2.7), pm(makeMat('#D8CFBC', 0.55, 0.04, cache)));
        beam.position.y = 0.8;
        g.add(beam);
      },
    );
    add(
      { id: 'roof', label: 'Pediment Roof & Timber Coffers', labelTr: 'Üçgen Alınlık ve Ahşap Çatı', material: 'Cedar truss & marble tiles', color: '#8B6B4A', isOuterShell: true },
      2.5,
      [0, 0.9, 0],
      (g, pm) => {
        const shape = new THREE.Shape();
        shape.moveTo(-1.42, 0);
        shape.lineTo(1.42, 0);
        shape.lineTo(0, 0.76);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 5.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
        const roof = new THREE.Mesh(geo, pm(makeMat('#DDD4C4', 0.52, 0.05, cache)));
        roof.rotation.y = Math.PI / 2;
        roof.position.set(-2.55, 1.02, 0);
        g.add(roof);
      },
    );
    return { root, layers };
  }

  if (archetype === 'mausoleum') {
    add(
      { id: 'plinth', label: 'Red Sandstone Plinth', labelTr: 'Kızıl Kumtaşı Kaide', material: 'Agra sandstone', color: '#9A4A3A' },
      -1.45,
      [0, 0, 0],
      (g, pm) => {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 5.6), pm(makeMat('#9D5646', 0.82, 0.03, cache)));
        plinth.position.y = -1.5;
        g.add(plinth);
      },
    );
    add(
      { id: 'terrace', label: 'White Marble Terrace', labelTr: 'Beyaz Mermer Teras', material: 'Makrana marble', color: '#E8E4DC' },
      -0.65,
      [0, 0, 0],
      (g, pm) => {
        const ter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.34, 4.8), pm(makeMat('#ECE8E0', 0.38, 0.05, cache)));
        ter.position.y = -1.12;
        g.add(ter);
      },
    );
    add(
      { id: 'cenotaphs', label: 'Inner Octagonal Chamber & Tombs', labelTr: 'İç Sekizgen Oda ve Sandukalar', material: 'Inlaid marble & jasper', color: '#D4A349' },
      0.15,
      [0, 0.05, 0],
      (g, pm) => {
        const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.15, 8, 1, true), pm(makeMat('#D8D2C6', 0.4, 0.05, cache, false, true)));
        chamber.position.y = -0.35;
        const gold = pm(makeMat('#D9A760', 0.22, 0.85, cache, false));
        const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.56), gold);
        t1.position.set(-0.22, -0.82, 0);
        const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.48), gold);
        t2.position.set(0.22, -0.84, 0);
        g.add(chamber, t1, t2);
      },
    );
    add(
      { id: 'walls', label: 'Vaulted Iwan Facade', labelTr: 'Eyvanlı Dış Mermer Gövde', material: 'Carved marble arches', color: '#F0ECE4', isOuterShell: true },
      0.95,
      [0, 0, -1.6],
      (g, pm) => {
        const m = pm(makeMat('#F1EDE6', 0.35, 0.05, cache, true, true));
        const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.48, 0.25), m);
        back.position.set(0, -0.18, -1.18);
        const left = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.48, 2.35), m);
        left.position.set(-1.18, -0.18, 0);
        const right = left.clone();
        right.position.x = 1.18;
        g.add(back, left, right);
      },
    );
    add(
      { id: 'minarets', label: 'Four Corner Minarets', labelTr: 'Dört Köşe Minare', material: 'Marble shafts tilted outward', color: '#DFD9CE' },
      1.35,
      [0, 0, 0],
      (g, pm) => {
        const m = pm(makeMat('#EBE6DC', 0.4, 0.04, cache));
        const corners: [number, number][] = [[-2.05, -2.05], [2.05, -2.05], [-2.05, 2.05], [2.05, 2.05]];
        corners.forEach(([x, z]) => {
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 2.35, 14), m);
          shaft.position.set(x, 0.15, z);
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), m);
          cap.position.set(x, 1.38, z);
          g.add(shaft, cap);
        });
      },
    );
    add(
      { id: 'inner-dome', label: 'Inner Structural Brick Dome', labelTr: 'İç Taşıyıcı Tuğla Kubbe', material: 'Hollow brick shell', color: '#9A4A3A' },
      1.85,
      [0, 0.45, 0],
      (g, pm) => {
        const inner = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), pm(makeMat('#B06B54', 0.78, 0.04, cache, true, true)));
        inner.position.y = 0.56;
        g.add(inner);
      },
    );
    add(
      { id: 'outer-dome', label: 'Outer Marble Onion Dome', labelTr: 'Dış Soğan Kubbe ve Alem', material: 'Double-shell Makrana marble', color: '#F5F2EC', isOuterShell: true },
      2.65,
      [1.2, 0.85, -1.0],
      (g, pm) => {
        const domeMat = pm(makeMat('#F4F1EB', 0.28, 0.06, cache));
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.55, 28), domeMat);
        drum.position.y = 0.85;
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.06, 36, 24), domeMat);
        dome.scale.set(1, 0.92, 1);
        dome.position.y = 1.48;
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.62, 12), pm(makeMat('#E3B65E', 0.2, 0.92, cache, false)));
        finial.position.y = 2.68;
        g.add(drum, dome, finial);
      },
    );
    return { root, layers };
  }

  if (archetype === 'tower') {
    add(
      { id: 'piers', label: 'Masonry Foundation Piers', labelTr: 'Kâgir Temel Ayakları', material: 'Limestone & hydraulic concrete', color: '#78716C' },
      -1.45,
      [0, 0, 0],
      (g, pm) => {
        const m = pm(makeMat('#8D877E', 0.85, 0.05, cache));
        [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]].forEach(([x, z]) => {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.75), m);
          p.position.set(x, -1.65, z);
          g.add(p);
        });
      },
    );
    add(
      { id: 'legs', label: 'Curved Lower Lattice Legs', labelTr: 'Eğimli Alt Demir Ayaklar', material: 'Puddled wrought iron', color: '#6E5A4E' },
      -0.35,
      [0, 0, 0],
      (g, pm) => {
        const iron = pm(makeMat('#725E51', 0.42, 0.72, cache, false));
        [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]].forEach(([cx, cz]) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, 1.5, 8), iron);
          leg.position.set(cx * 0.9, -0.82, cz * 0.9);
          leg.rotation.z = cx > 0 ? 0.22 : -0.22;
          leg.rotation.x = cz > 0 ? -0.22 : 0.22;
          g.add(leg);
        });
      },
    );
    add(
      { id: 'deck1', label: 'First Deck & Elevator Core', labelTr: 'Birinci Kat ve Asansör Çekirdeği', material: 'Riveted iron girders', color: '#9A6324' },
      0.55,
      [0, 0.1, 0],
      (g, pm) => {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 2.35), pm(makeMat('#8A715D', 0.38, 0.75, cache, false)));
        deck.position.y = -0.05;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 1.35, 10), pm(makeMat('#D4A349', 0.3, 0.85, cache, false)));
        shaft.position.y = 0.65;
        g.add(deck, shaft);
      },
    );
    add(
      { id: 'middle', label: 'Middle Tapered Truss Shaft', labelTr: 'Orta Kafes Gövde', material: 'Cross-braced iron beams', color: '#7D685A', isOuterShell: true },
      1.35,
      [1.1, 0.2, 0],
      (g, pm) => {
        const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.92, 1.48, 4, 1, true), pm(makeMat('#6F5D50', 0.44, 0.74, cache, true, true)));
        mid.rotation.y = Math.PI / 4;
        mid.position.y = 0.78;
        g.add(mid);
      },
    );
    add(
      { id: 'spire', label: 'Upper Spire & Antenna', labelTr: 'Üst Kule ve Anten', material: 'Steel mast & summit deck', color: '#D9A760' },
      2.35,
      [0, 0.75, 0],
      (g, pm) => {
        const deck2 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 1.18), pm(makeMat('#8A715D', 0.36, 0.75, cache, false)));
        deck2.position.y = 1.56;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.75, 4), pm(makeMat('#6D5B4E', 0.4, 0.76, cache, false)));
        spire.rotation.y = Math.PI / 4;
        spire.position.y = 2.48;
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.65, 8), pm(makeMat('#D9A760', 0.25, 0.9, cache, false)));
        ant.position.y = 3.55;
        g.add(deck2, spire, ant);
      },
    );
    return { root, layers };
  }

  if (archetype === 'aqueduct') {
    add(
      { id: 'cutwaters', label: 'Cutwater Riverbed Footings', labelTr: 'Suyaran Temel Ayakları', material: 'Stepped ashlar blocks', color: '#78716C' },
      -1.35,
      [0, 0, 0],
      (g, pm) => {
        const m = pm(makeMat('#8B8376', 0.88, 0.02, cache));
        [-2.0, 0, 2.0].forEach((x) => {
          const f = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 0.55, 6), m);
          f.position.set(x, -1.35, 0);
          g.add(f);
        });
      },
    );
    add(
      { id: 'piers', label: 'Lower Load-Bearing Piers', labelTr: 'Alt Taşıyıcı Kemer Ayakları', material: 'Dry-fitted limestone', color: '#C6B497' },
      -0.3,
      [0, 0, 0],
      (g, pm) => {
        const m = pm(makeMat('#C9B79C', 0.72, 0.03, cache));
        [-2.0, 0, 2.0].forEach((x) => {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.45, 1.1), m);
          p.position.set(x, -0.4, 0);
          g.add(p);
        });
        [-1.0, 1.0].forEach((x) => {
          const arch = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.16, 10, 24, Math.PI), m);
          arch.position.set(x, 0.05, 0);
          g.add(arch);
        });
      },
    );
    add(
      { id: 'upper-arcade', label: 'Upper Arched Tier', labelTr: 'Üst Kemerli Sıra', material: 'Wedged stone voussoirs', color: '#D7C7AC', isOuterShell: true },
      0.85,
      [0, 0.25, -0.9],
      (g, pm) => {
        const m = pm(makeMat('#DACBB2', 0.65, 0.03, cache));
        for (let i = -2; i <= 2; i += 1) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.92, 0.72), m);
          p.position.set(i * 1.15, 0.72, 0);
          g.add(p);
        }
        const spandrel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 0.78), m);
        spandrel.position.y = 1.25;
        g.add(spandrel);
      },
    );
    add(
      { id: 'specus', label: 'Water Channel (Specus)', labelTr: 'Su Kanalı ve Yalıtım', material: 'Opus signinum lime plaster', color: '#2563EB' },
      1.95,
      [0, 0.75, 0],
      (g, pm) => {
        const wall = pm(makeMat('#B89B7A', 0.68, 0.04, cache));
        const water = pm(makeMat('#3B82F6', 0.12, 0.25, cache, false));
        const base = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.2, 0.92), wall);
        base.position.y = 1.48;
        const stream = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.18, 0.56), water);
        stream.position.y = 1.64;
        g.add(base, stream);
      },
    );
    return { root, layers };
  }

  if (archetype === 'fortress') {
    add(
      { id: 'bedrock', label: 'Rock Glacis & Cistern', labelTr: 'Kaya Temel ve Sarnıç', material: 'Cut bedrock & mortar', color: '#78716C' },
      -1.4,
      [0, 0, 0],
      (g, pm) => {
        const rock = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.55, 5.2), pm(makeMat('#7D766D', 0.92, 0.02, cache)));
        rock.position.y = -1.5;
        const well = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.42, 16), pm(makeMat('#3B82F6', 0.16, 0.2, cache, false)));
        well.position.set(0, -1.25, 0);
        g.add(rock, well);
      },
    );
    add(
      { id: 'keep', label: 'Inner Courtyard Keep & Floors', labelTr: 'İç Kale Kulesi ve Odalar', material: 'Timber floors & stone vault', color: '#9A6324' },
      0.1,
      [0, 0.1, 0],
      (g, pm) => {
        const stone = pm(makeMat('#B8AC99', 0.72, 0.04, cache));
        const wood = pm(makeMat('#8D6239', 0.8, 0.04, cache, false));
        const keep = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.95, 1.55), stone);
        keep.position.y = -0.25;
        const floor = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.14, 1.62), wood);
        floor.position.y = 0.02;
        g.add(keep, floor);
      },
    );
    add(
      { id: 'walls', label: 'Battered Curtain Walls', labelTr: 'Eğimli Dış Sur Duvarları', material: 'Thick rubble-core masonry', color: '#C2B6A2', isOuterShell: true },
      1.05,
      [0, 0, -1.5],
      (g, pm) => {
        const m = pm(makeMat('#C4B8A4', 0.78, 0.03, cache));
        const back = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.32, 0.35), m);
        back.position.set(0, -0.58, -1.9);
        const left = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.32, 3.8), m);
        left.position.set(-1.95, -0.58, 0);
        const right = left.clone();
        right.position.x = 1.95;
        g.add(back, left, right);
      },
    );
    add(
      { id: 'towers', label: 'Watch Towers & Battlements', labelTr: 'Gözetleme Kuleleri ve Burçlar', material: 'Ashlar limestone turrets', color: '#D4A349' },
      2.1,
      [0, 0.55, 0],
      (g, pm) => {
        const m = pm(makeMat('#D2C7B5', 0.68, 0.04, cache));
        [[-2.0, -2.0], [2.0, -2.0], [-2.0, 2.0], [2.0, 2.0]].forEach(([x, z]) => {
          const t = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.85, 12), m);
          t.position.set(x, -0.22, z);
          const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.44, 0.25, 12), m);
          crown.position.set(x, 0.78, z);
          g.add(t, crown);
        });
      },
    );
    return { root, layers };
  }

  // Default: dome-sanctuary (Hagia Sophia / mosques / churches) & palace
  if (archetype === 'dome-sanctuary') {
    add(
      { id: 'foundation', label: 'Bedrock & Cistern Foundation', labelTr: 'Ana Kaya ve Sarnıç Temeli', material: 'Limestone & hydraulic mortar', color: '#78716C' },
      -1.55,
      [0, 0, 0],
      (g, pm) => {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.48, 5.3), pm(makeMat('#8E867B', 0.9, 0.02, cache)));
        plinth.position.y = -1.65;
        g.add(plinth);
      },
    );
    add(
      { id: 'piers', label: 'Four Massive Load Piers', labelTr: 'Dört Ana Taşıyıcı Fil Ayağı', material: 'Dressed ashlar & lead joints', color: '#A8A29E' },
      -0.65,
      [0, 0, 0],
      (g, pm) => {
        const m = pm(makeMat('#C2B5A2', 0.74, 0.05, cache));
        [[-1.28, -1.28], [1.28, -1.28], [-1.28, 1.28], [1.28, 1.28]].forEach(([x, z]) => {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.72, 0.66), m);
          p.position.set(x, -0.58, z);
          g.add(p);
        });
      },
    );
    add(
      { id: 'interior', label: 'Inner Sanctuary & Chandelier', labelTr: 'İç Mermer Mekân ve Avize', material: 'Proconnesian marble & bronze', color: '#D4A349' },
      0.1,
      [0, 0.05, 0],
      (g, pm) => {
        const floor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 3.4), pm(makeMat('#E5DFD3', 0.35, 0.06, cache, false)));
        floor.position.y = -1.35;
        const gold = pm(makeMat('#E3B65E', 0.2, 0.9, cache, false));
        const chand = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 10, 28), gold);
        chand.rotation.x = Math.PI / 2;
        chand.position.y = -0.35;
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.45, 6), gold);
        chain.position.y = 0.38;
        g.add(floor, chand, chain);
      },
    );
    add(
      { id: 'semidomes', label: 'Pendentives & Semi-Domes', labelTr: 'Pandantifler ve Yarım Kubbeler', material: 'Brick & pozzolana mortar', color: '#C28268', isOuterShell: true },
      0.95,
      [0, 0.2, -1.35],
      (g, pm) => {
        const m = pm(makeMat('#C9896E', 0.72, 0.04, cache, true, true));
        const h1 = new THREE.Mesh(new THREE.SphereGeometry(1.12, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), m);
        h1.position.set(-1.35, 0.28, 0);
        const h2 = h1.clone();
        h2.position.x = 1.35;
        g.add(h1, h2);
      },
    );
    add(
      { id: 'drum', label: '40-Window Clerestory Ring', labelTr: 'Kırk Pencereli Kubbe Kasnağı', material: 'Arched clerestory openings', color: '#E2B46A' },
      1.7,
      [0, 0.45, 0],
      (g, pm) => {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.54, 0.42, 40, 1, true), pm(makeMat('#E3D5BD', 0.56, 0.05, cache, true, true)));
        ring.position.y = 0.62;
        g.add(ring);
      },
    );
    add(
      { id: 'dome', label: 'Ribbed Main Dome & Finial', labelTr: 'Ana Kubbe ve Alem', material: 'Hollow Rhodian brick & lead', color: '#64748B', isOuterShell: true },
      2.55,
      [0, 0.85, -1.1],
      (g, pm) => {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.52, 36, 20, 0, Math.PI * 1.45, 0, Math.PI / 2), pm(makeMat('#6F7C8C', 0.48, 0.35, cache, true, true)));
        dome.rotation.y = Math.PI * 0.68;
        dome.position.y = 0.78;
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.65, 10), pm(makeMat('#E3B65E', 0.18, 0.92, cache, false)));
        finial.position.y = 2.55;
        g.add(dome, finial);
      },
    );
    return { root, layers };
  }

  // Palace / library / general courtyard structure
  add(
    { id: 'podium', label: 'Stone Podium & Sub-Vaults', labelTr: 'Taş Kaide ve Alt Mahzenler', material: 'Dressed limestone base', color: '#78716C' },
    -1.45,
    [0, 0, 0],
    (g, pm) => {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.52, 4.4), pm(makeMat('#8E867B', 0.86, 0.03, cache)));
      pod.position.y = -1.45;
      g.add(pod);
    },
  );
  add(
    { id: 'hall', label: 'Inner Hall & Reflecting Pool', labelTr: 'İç Salon ve Avlu Havuzu', material: 'Marble floor & inlaid arches', color: '#3B82F6' },
    -0.25,
    [0, 0.05, 0],
    (g, pm) => {
      const floor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 3.6), pm(makeMat('#E5DFD3', 0.42, 0.05, cache, false)));
      floor.position.y = -1.1;
      const pool = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 1.0), pm(makeMat('#3B82F6', 0.12, 0.28, cache, false)));
      pool.position.y = -0.99;
      g.add(floor, pool);
    },
  );
  add(
    { id: 'colonnade', label: 'Peristyle Courtyard Columns', labelTr: 'İç Avlu Sütun Dizisi', material: 'Carved marble columns', color: '#E2D9C8' },
    0.75,
    [0, 0.2, 0],
    (g, pm) => {
      const col = pm(makeMat('#E6DEC8', 0.48, 0.04, cache));
      for (let i = -2; i <= 2; i += 1) {
        const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.4, 14), col);
        c1.position.set(i * 0.85, -0.25, 1.2);
        const c2 = c1.clone();
        c2.position.z = -1.2;
        g.add(c1, c2);
      }
    },
  );
  add(
    { id: 'walls', label: 'Gallery Wings & Facade', labelTr: 'Galeri Kanatları ve Cephe', material: 'Ashlar stone walls', color: '#D4CBB8', isOuterShell: true },
    1.55,
    [0, 0.25, -1.4],
    (g, pm) => {
      const m = pm(makeMat('#D8CEBA', 0.65, 0.04, cache));
      const back = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.45, 0.26), m);
      back.position.set(0, -0.25, -1.65);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.45, 3.2), m);
      l.position.set(-2.18, -0.25, -0.1);
      const r = l.clone();
      r.position.x = 2.18;
      g.add(back, l, r);
    },
  );
  add(
    { id: 'roof', label: 'Vaulted Roof & Cornice', labelTr: 'Tonozlu Çatı ve Korniş', material: 'Timber truss & terracotta', color: '#9A4A3A', isOuterShell: true },
    2.45,
    [0, 0.9, 0],
    (g, pm) => {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.28, 3.85), pm(makeMat('#B06B54', 0.72, 0.04, cache)));
      roof.position.y = 0.68;
      g.add(roof);
    },
  );
  return { root, layers };
}

export interface InteriorStructure3DProps {
  detail: Pick<LocationDetailDTO, 'slug' | 'officialName' | 'category'>;
  playing: boolean;
  speed: number; // 0.5 | 1 | 2
  shapeMode: ShapeMode;
  viewMode: ViewMode3D2D;
  anglePreset: CameraAnglePreset;
  selectedPartId: string | null;
  onPartsReady?: (parts: InteriorPartMeta[]) => void;
  className?: string;
}

export function InteriorStructure3D({
  detail,
  playing,
  speed,
  shapeMode,
  viewMode,
  anglePreset,
  selectedPartId,
  onPartsReady,
  className = '',
}: InteriorStructure3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const archetype = useMemo(() => detectArchetype(detail), [detail]);

  const controlRef = useRef({
    playing,
    speed,
    shapeMode,
    viewMode,
    anglePreset,
    selectedPartId,
    rotY: 0.58,
    rotX: 0.28,
    targetRotY: 0.58,
    targetRotX: 0.28,
    targetZoom: 8.6,
    zoom: 8.6,
    explodeT: 0.85,
    cutawayT: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    controlRef.current.playing = playing;
    controlRef.current.speed = speed;
    controlRef.current.shapeMode = shapeMode;
    controlRef.current.viewMode = viewMode;
    controlRef.current.selectedPartId = selectedPartId;
  }, [playing, speed, shapeMode, viewMode, selectedPartId]);

  useEffect(() => {
    controlRef.current.anglePreset = anglePreset;
    if (anglePreset === 'front') {
      controlRef.current.targetRotY = 0;
      controlRef.current.targetRotX = 0.06;
      controlRef.current.targetZoom = 8.4;
    } else if (anglePreset === 'top') {
      controlRef.current.targetRotY = 0;
      controlRef.current.targetRotX = 1.25;
      controlRef.current.targetZoom = 8.8;
    } else if (anglePreset === 'inside') {
      controlRef.current.targetRotY = 0.12;
      controlRef.current.targetRotX = 0.08;
      controlRef.current.targetZoom = 4.5;
    } else {
      controlRef.current.targetRotY = 0.58;
      controlRef.current.targetRotX = 0.28;
      controlRef.current.targetZoom = 8.6;
    }
  }, [anglePreset]);

  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglReady(false);
      return;
    }

    const w = host.clientWidth || 720;
    const h = host.clientHeight || 460;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const aspect = w / Math.max(h, 1);
    const perspCam = new THREE.PerspectiveCamera(38, aspect, 0.1, 100);
    const orthoSize = 4.15;
    const orthoCam = new THREE.OrthographicCamera(
      -orthoSize * aspect,
      orthoSize * aspect,
      orthoSize,
      -orthoSize,
      0.1,
      100,
    );

    const hemi = new THREE.HemisphereLight(0xfefbf5, 0x2d3240, 1.05);
    const key = new THREE.DirectionalLight(0xfff5e4, 2.2);
    key.position.set(7, 10, 8);
    const rim = new THREE.DirectionalLight(0xbfd4f5, 0.85);
    rim.position.set(-7, 5, -6);
    scene.add(hemi, key, rim);

    const texCache = new Map<string, THREE.CanvasTexture>();
    const { root, layers } = buildAssembly(archetype, texCache);
    scene.add(root);
    onPartsReady?.(layers.map((l) => l.meta));

    // Soft reference floor grid for architectural precision
    const grid = new THREE.GridHelper(9, 12, 0xb48a54, 0x8b909a);
    grid.position.y = -2.25;
    const gm = grid.material as THREE.Material;
    gm.transparent = true;
    gm.opacity = 0.22;
    scene.add(grid);

    const onDown = (e: PointerEvent) => {
      controlRef.current.dragging = true;
      controlRef.current.lastX = e.clientX;
      controlRef.current.lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!controlRef.current.dragging) return;
      const dx = e.clientX - controlRef.current.lastX;
      const dy = e.clientY - controlRef.current.lastY;
      controlRef.current.lastX = e.clientX;
      controlRef.current.lastY = e.clientY;
      controlRef.current.targetRotY += dx * 0.008;
      controlRef.current.targetRotX = Math.max(-0.15, Math.min(1.42, controlRef.current.targetRotX + dy * 0.006));
      controlRef.current.rotY = controlRef.current.targetRotY;
      controlRef.current.rotX = controlRef.current.targetRotX;
    };
    const onUp = () => {
      controlRef.current.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      controlRef.current.targetZoom = Math.max(3.6, Math.min(14, controlRef.current.targetZoom + e.deltaY * 0.005));
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const nw = host.clientWidth || w;
      const nh = host.clientHeight || h;
      const na = nw / Math.max(nh, 1);
      perspCam.aspect = na;
      perspCam.updateProjectionMatrix();
      orthoCam.left = -orthoSize * na;
      orthoCam.right = orthoSize * na;
      orthoCam.top = orthoSize;
      orthoCam.bottom = -orthoSize;
      orthoCam.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(host);

    let raf = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const c = controlRef.current;

      if (c.playing) {
        elapsed += dt * c.speed;
        if (!c.dragging && c.viewMode === '3d') {
          c.targetRotY += dt * 0.34 * c.speed;
        }
      }

      // Smooth interpolation for angles & zoom
      c.rotY += (c.targetRotY - c.rotY) * 0.1;
      c.rotX += (c.targetRotX - c.rotX) * 0.1;
      c.zoom += (c.targetZoom - c.zoom) * 0.1;

      const targetExplode =
        c.shapeMode === 'layers'
          ? c.playing
            ? 0.58 + Math.sin(elapsed * 1.1) * 0.38
            : 0.92
          : 0;
      const targetCutaway = c.shapeMode === 'cutaway' ? 1 : 0;

      c.explodeT += (targetExplode - c.explodeT) * 0.08;
      c.cutawayT += (targetCutaway - c.cutawayT) * 0.09;

      root.rotation.y = c.viewMode === '2d' ? 0 : c.rotY;
      root.rotation.x = c.viewMode === '2d' ? 0 : c.rotX * 0.18;

      const cam = c.viewMode === '2d' ? orthoCam : perspCam;
      if (c.viewMode === '2d') {
        orthoCam.position.set(0, 0.25, 10);
        orthoCam.lookAt(0, 0.2, 0);
        grid.visible = false;
      } else {
        const yOff = Math.sin(c.rotX) * c.zoom * 0.72 + 1.1;
        const zOff = Math.cos(c.rotX) * c.zoom;
        perspCam.position.set(0, yOff, zOff);
        perspCam.lookAt(0, 0.25, 0);
        grid.visible = true;
      }

      for (const layer of layers) {
        const isSel = c.selectedPartId === layer.meta.id;
        const hasSel = Boolean(c.selectedPartId);
        layer.group.position.set(
          layer.cutawayOffset.x * c.cutawayT,
          layer.baseY + layer.explodeY * c.explodeT + layer.cutawayOffset.y * c.cutawayT,
          layer.cutawayOffset.z * c.cutawayT,
        );

        const dim = hasSel && !isSel ? 0.26 : layer.meta.isOuterShell && c.shapeMode === 'cutaway' ? 0.62 : 1.0;
        layer.materials.forEach((m, i) => {
          m.transparent = dim < 0.99;
          m.opacity = dim;
          m.emissive.setHex(isSel ? 0xd9a760 : 0x000000);
          m.emissiveIntensity = isSel ? 0.28 : layer.baseEmissive[i];
        });
      }

      renderer.render(scene, cam);
    };

    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      pmrem.dispose();
      texCache.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
    };
  }, [archetype]);

  if (!webglReady) {
    return (
      <div className={`flex items-center justify-center text-sm text-stone-500 ${className}`}>
        3D preview unavailable in this browser.
      </div>
    );
  }

  return <div ref={hostRef} className={`w-full h-full cursor-grab active:cursor-grabbing ${className}`} />;
}
