import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Box,
  ChevronDown,
  ChevronRight,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  FileText,
  Grid,
  Layers,
  Maximize2,
  Minimize2,
  Plane,
  RotateCcw,
  RotateCw,
  Search,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  findComponentForSlide,
  matchesKeyword,
  MD80_COMPONENTS,
  MD80_ZONES,
} from '../data/md80ModelData.js';
import { stripRichHtml } from '../utils/richText.js';

function detectLowSpecHardware() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4) return true;
  if (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4) {
    return true;
  }
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl') || probe.getContext('experimental-webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const r = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|software|basic render|mesa|intel\(r\) hd graphics [234]/i.test(r)) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return true;
      }
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    return true;
  }
  return false;
}

const CAMERA_PRESETS = {
  persp: { label: 'Persp', pos: [21, 9.5, 21], target: [-0.5, 0.4, 0] },
  front: { label: 'Frente', pos: [29, 2.2, 0.01], target: [0, 0.4, 0] },
  side: { label: 'Lado', pos: [0, 2.2, 31], target: [-0.5, 0.6, 0] },
  top: { label: 'Superior', pos: [0, 34, 0.01], target: [-0.5, 0, 0] },
  tail: { label: 'Cola', pos: [-28, 5.5, 11], target: [-8, 1.4, 0] },
};

function buildLoftedAirfoil(
  rootLE,
  rootTE,
  rootThick,
  tipLE,
  tipTE,
  tipThick,
  { symmetric = false, axis = 'y', spanSegs = 12, chordSegs = 14 } = {}
) {
  const halfT = (s) =>
    2.95 *
    (0.2969 * Math.sqrt(s) -
      0.126 * s -
      0.3516 * s * s +
      0.2843 * s * s * s -
      0.1036 * s * s * s * s);
  const camber = (s, thick) =>
    symmetric ? 0 : thick * 0.16 * Math.sin(Math.PI * Math.pow(s, 0.8));

  // Closed loop around airfoil perimeter: LE (s=0) -> top -> TE (s=1) -> bottom -> LE (s=0)
  const loopS = [];
  const loopSign = [];
  for (let i = 0; i <= chordSegs; i++) {
    loopS.push(i / chordSegs);
    loopSign.push(1);
  }
  for (let i = chordSegs - 1; i >= 1; i--) {
    loopS.push(i / chordSegs);
    loopSign.push(-1);
  }
  const ringCount = loopS.length;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iu = 0; iu <= spanSegs; iu++) {
    const u = iu / spanSegs;
    const leX = rootLE[0] + (tipLE[0] - rootLE[0]) * u;
    const leY = rootLE[1] + (tipLE[1] - rootLE[1]) * u;
    const leZ = rootLE[2] + (tipLE[2] - rootLE[2]) * u;
    const teX = rootTE[0] + (tipTE[0] - rootTE[0]) * u;
    const teY = rootTE[1] + (tipTE[1] - rootTE[1]) * u;
    const teZ = rootTE[2] + (tipTE[2] - rootTE[2]) * u;
    const thick = rootThick + (tipThick - rootThick) * u;

    for (let iv = 0; iv < ringCount; iv++) {
      const s = loopS[iv];
      const sign = loopSign[iv];
      let px = leX + (teX - leX) * s;
      let py = leY + (teY - leY) * s;
      let pz = leZ + (teZ - leZ) * s;
      const offset = camber(s, thick) + sign * thick * halfT(s);
      if (axis === 'z') pz += offset;
      else py += offset;
      positions.push(px, py, pz);
      uvs.push(s, u);
    }
  }

  for (let iu = 0; iu < spanSegs; iu++) {
    const rowA = iu * ringCount;
    const rowB = (iu + 1) * ringCount;
    for (let iv = 0; iv < ringCount; iv++) {
      const ivNext = (iv + 1) % ringCount;
      const a = rowA + iv;
      const b = rowB + iv;
      const c = rowB + ivNext;
      const d = rowA + ivNext;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Cap root (iu=0) and tip (iu=spanSegs) faces using centroid fan
  const capRing = (ringStartIdx, reverse) => {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let i = 0; i < ringCount; i++) {
      cx += positions[(ringStartIdx + i) * 3];
      cy += positions[(ringStartIdx + i) * 3 + 1];
      cz += positions[(ringStartIdx + i) * 3 + 2];
    }
    const centerIdx = positions.length / 3;
    positions.push(cx / ringCount, cy / ringCount, cz / ringCount);
    uvs.push(0.5, 0.5);
    for (let i = 0; i < ringCount; i++) {
      const next = (i + 1) % ringCount;
      if (reverse) indices.push(centerIdx, ringStartIdx + next, ringStartIdx + i);
      else indices.push(centerIdx, ringStartIdx + i, ringStartIdx + next);
    }
  };
  capRing(0, true);
  capRing(spanSegs * ringCount, false);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  if (ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    return;
  }
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
  ctx.fill();
}

function createFuselageCanvasTexture(ecoMode = false) {
  const W = ecoMode ? 1024 : 2048;
  const H = ecoMode ? 512 : 1024;
  const sc = W / 2048;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Base glossy white upper fuselage paint
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical fuselage station panel lines across cylinder height (cy maps x from -9.5 at 0 to +9.5 at H)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = Math.max(1, 1.5 * sc);
  for (let i = 1; i < 24; i++) {
    const cy = (i / 24) * H;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(W, cy);
    ctx.stroke();
  }

  // Helper: map physical X [-9.5..+9.5] to canvas Y [0..H]
  const xToCy = (x) => ((x + 9.5) / 19) * H;

  // Draw cheatlines along both waterlines (Starboard near cx=0, Port near cx=W)
  const drawStripeAt = (cx, w, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(cx - w / 2, 0, w, H);
  };
  // Starboard waterline (cx ≈ 0..0.06W) & Port waterline (cx ≈ 0.94W..W)
  [1, -1].forEach((side) => {
    const edge = side === 1 ? 0 : W;
    const dir = side;
    drawStripeAt(edge + dir * (W * 0.008), W * 0.018, '#0052A5'); // Royal blue
    drawStripeAt(edge + dir * (W * 0.022), W * 0.009, '#0093E9'); // Sky blue
    drawStripeAt(edge + dir * (W * 0.03), W * 0.005, '#F59E0B'); // Gold accent
  });

  // 28 rounded passenger windows + forward/aft cabin doors & overwing exits per side
  const drawSideDetails = (side) => {
    // Windows centered at y ≈ +0.62 m above waterline (arc u ≈ 0.135 on starboard, 0.865 on port)
    const winU = side === 1 ? 0.135 : 0.865;
    const winCx = winU * W;
    const winW = W * 0.052; // ~30 cm tall vertically along fuselage arc
    const winH = H * 0.017; // ~32 cm fore-aft width along cabin

    for (let k = 0; k < 28; k++) {
      const wx = 7.4 - k * 0.54;
      const cy = xToCy(wx);
      // Crisp metallic outer bezel
      ctx.fillStyle = '#CBD5E1';
      drawRoundedRect(ctx, winCx - winW * 0.58, cy - winH * 0.58, winW * 1.16, winH * 1.16, 6 * sc);
      // Deep blue-black tinted passenger window glass + subtle specular highlight
      ctx.fillStyle = '#070E1A';
      drawRoundedRect(ctx, winCx - winW * 0.44, cy - winH * 0.44, winW * 0.88, winH * 0.88, 5 * sc);
      ctx.fillStyle = 'rgba(148, 197, 255, 0.22)';
      ctx.fillRect(winCx + winW * 0.14, cy - winH * 0.34, winW * 0.16, winH * 0.68);
    }

    // Forward boarding door & aft service/airstair door outlines
    [8.65, -8.35].forEach((dx) => {
      const cy = xToCy(dx);
      const dw = W * 0.145;
      const dh = H * 0.052;
      const dCx = (side === 1 ? 0.115 : 0.885) * W;
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = Math.max(1.5, 3.5 * sc);
      ctx.strokeRect(dCx - dw / 2, cy - dh / 2, dw, dh);
      // Door porthole window
      ctx.fillStyle = '#09111E';
      drawRoundedRect(ctx, winCx - winW * 0.38, cy - winH * 0.38, winW * 0.76, winH * 0.76, 5 * sc);
    });

    // Overwing emergency exit outlines
    [-0.1, -0.95].forEach((ex) => {
      const cy = xToCy(ex);
      const ew = W * 0.095;
      const eh = H * 0.03;
      const eCx = (side === 1 ? 0.125 : 0.875) * W;
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = Math.max(1.2, 2.5 * sc);
      ctx.strokeRect(eCx - ew / 2, cy - eh / 2, ew, eh);
    });

    // Bold Aeropostal & MD-80 livery titles above cabin windows (scaled for 54 px/m vs 395 px/m UV aspect)
    ctx.save();
    const titleCx = (side === 1 ? 0.215 : 0.785) * W;
    const titleCy = xToCy(5.0);
    ctx.translate(titleCx, titleCy);
    ctx.rotate(side === 1 ? Math.PI / 2 : -Math.PI / 2);
    ctx.scale(0.18, 1.0);
    ctx.fillStyle = '#040A5B';
    ctx.font = `800 ${Math.round(92 * sc)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AEROPOSTAL', 0, 0);
    ctx.restore();

    ctx.save();
    const regCx = (side === 1 ? 0.198 : 0.802) * W;
    const regCy = xToCy(-7.4);
    ctx.translate(regCx, regCy);
    ctx.rotate(side === 1 ? Math.PI / 2 : -Math.PI / 2);
    ctx.scale(0.18, 1.0);
    ctx.fillStyle = '#334155';
    ctx.font = `700 ${Math.round(46 * sc)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MD-80 · YV', 0, 0);
    ctx.restore();
  };

  drawSideDetails(1);
  drawSideDetails(-1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = ecoMode ? 1 : 8;
  return tex;
}

function createBellyCanvasTexture(ecoMode = false) {
  const W = ecoMode ? 512 : 1024;
  const H = ecoMode ? 256 : 512;
  const sc = W / 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Brushed metallic aluminum lower fuselage skin
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#CBD5E1');
  grad.addColorStop(0.5, '#94A3B8');
  grad.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
  ctx.lineWidth = Math.max(1, 1.5 * sc);
  for (let i = 1; i < 20; i++) {
    const cy = (i / 20) * H;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(W, cy);
    ctx.stroke();
  }
  // E&E Bay hatch & cargo door outlines on underside
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
  ctx.lineWidth = Math.max(1, 2 * sc);
  ctx.strokeRect(W * 0.42, H * 0.72, W * 0.16, H * 0.11);
  ctx.strokeRect(W * 0.2, H * 0.25, W * 0.14, H * 0.08);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = ecoMode ? 1 : 4;
  return tex;
}

function createDetailMaterials() {
  return {
    chromeMat: new THREE.MeshStandardMaterial({
      color: '#E2E8F0',
      metalness: 0.85,
      roughness: 0.2,
    }),
    darkMetalMat: new THREE.MeshStandardMaterial({
      color: '#334155',
      metalness: 0.65,
      roughness: 0.35,
    }),
    bezelMat: new THREE.MeshStandardMaterial({
      color: '#0F172A',
      metalness: 0.4,
      roughness: 0.55,
    }),
    screenPfdMat: new THREE.MeshStandardMaterial({
      color: '#0284C7',
      emissive: '#0369A1',
      emissiveIntensity: 0.65,
      roughness: 0.2,
    }),
    screenNdMat: new THREE.MeshStandardMaterial({
      color: '#10B981',
      emissive: '#047857',
      emissiveIntensity: 0.55,
      roughness: 0.2,
    }),
    copperMat: new THREE.MeshStandardMaterial({
      color: '#D97706',
      metalness: 0.8,
      roughness: 0.28,
    }),
    ceramicMat: new THREE.MeshStandardMaterial({
      color: '#F1F5F9',
      metalness: 0.1,
      roughness: 0.25,
    }),
    whiteStripeMat: new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#FFFFFF',
      emissiveIntensity: 0.12,
      roughness: 0.4,
    }),
    orangeBoxMat: new THREE.MeshStandardMaterial({
      color: '#F97316',
      emissive: '#EA580C',
      emissiveIntensity: 0.28,
      metalness: 0.25,
      roughness: 0.35,
    }),
  };
}

function createComponentGeometry(comp, material, dm, ecoMode = false) {
  const group = new THREE.Group();
  const addPart = (geom, pos = [0, 0, 0], rot = [0, 0, 0], mat = material, explodeSide = 0) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.userData.componentId = comp.id;
    m.userData.basePos = [pos[0], pos[1], pos[2]];
    if (explodeSide !== 0) m.userData.explodeSide = explodeSide;
    group.add(m);
    return m;
  };

  switch (comp.shapeType) {
    case 'radar': {
      // Parabolic Lathe dish + gimbal yoke + feed horn + R/T transceiver
      const dishPts = [];
      for (let i = 0; i <= 10; i++) {
        const r = (i / 10) * 0.66;
        const y = 0.24 * r * r;
        dishPts.push(new THREE.Vector2(r, y));
      }
      addPart(new THREE.LatheGeometry(dishPts, 28), [-0.08, 0, 0], [0, 0, -Math.PI / 2], dm.chromeMat);
      addPart(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 28), [0.06, 0, 0], [0, 0, Math.PI / 2]);
      // Waveguide feed horn struts & emitter
      addPart(new THREE.CylinderGeometry(0.05, 0.08, 0.48, 12), [0.24, 0, 0], [0, 0, Math.PI / 2], dm.copperMat);
      // Gimbal bracket + rear R/T box
      addPart(new THREE.BoxGeometry(0.14, 0.65, 0.9), [-0.26, 0, 0], [0, 0, 0], dm.darkMetalMat);
      addPart(new THREE.BoxGeometry(0.55, 0.46, 0.52), [-0.58, -0.06, 0]);
      break;
    }
    case 'pitot': {
      // L-shaped Pitot probes + AoA vanes + flush static plates (L/R) + swept RAT probe
      [-1, 1].forEach((side) => {
        // Pitot strut + forward horizontal tube
        addPart(new THREE.BoxGeometry(0.14, 0.06, 0.28), [0.05, 0.06, side * 1.1], [0, 0, 0], dm.chromeMat);
        addPart(new THREE.CylinderGeometry(0.035, 0.05, 0.62, 12), [0.35, 0.06, side * 1.24], [0, 0, Math.PI / 2]);
        addPart(new THREE.CylinderGeometry(0.025, 0.035, 0.16, 12), [0.72, 0.06, side * 1.24], [0, 0, Math.PI / 2], dm.chromeMat);
        // AoA Stall Vane
        addPart(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 14), [-0.45, -0.05, side * 1.12], [Math.PI / 2, 0, 0], dm.darkMetalMat);
        addPart(new THREE.BoxGeometry(0.24, 0.08, 0.16), [-0.48, -0.05, side * 1.22], [0, 0, 0.08]);
        // Flush static port plate flush with nose skin (z = ±1.44) + 4 static port orifices
        addPart(new THREE.BoxGeometry(0.42, 0.22, 0.04), [-0.95, 0.12, side * 1.44], [0, 0, 0], dm.chromeMat);
        [-0.1, 0.1].forEach((dx) => {
          [-0.045, 0.045].forEach((dy) => {
            addPart(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 8), [-0.95 + dx, 0.12 + dy, side * 1.465], [Math.PI / 2, 0, 0], dm.bezelMat);
          });
        });
      });
      // Swept RAT probe under right forward nose
      addPart(new THREE.CylinderGeometry(0.035, 0.05, 0.45, 12), [-0.2, -0.58, 0.42], [0, 0, Math.PI / 3.5]);
      break;
    }
    case 'cockpit-panel': {
      // Main instrument panel backing + 4 glowing EFIS displays + center gauges + standby ADI
      addPart(new THREE.BoxGeometry(0.26, 0.56, 1.92), [-0.06, 0, 0], [0, 0, -0.14], dm.bezelMat);
      [-1, 1].forEach((side) => {
        // Outer PFD + Inner ND frames & displays
        addPart(new THREE.BoxGeometry(0.08, 0.26, 0.26), [0.06, 0.12, side * 0.66], [0, 0, -0.14], dm.darkMetalMat);
        addPart(new THREE.BoxGeometry(0.03, 0.2, 0.2), [0.1, 0.12, side * 0.66], [0, 0, -0.14], dm.screenPfdMat);
        addPart(new THREE.BoxGeometry(0.08, 0.26, 0.26), [0.06, -0.15, side * 0.66], [0, 0, -0.14], dm.darkMetalMat);
        addPart(new THREE.BoxGeometry(0.03, 0.2, 0.2), [0.1, -0.15, side * 0.66], [0, 0, -0.14], dm.screenNdMat);
        // Altimeter & Airspeed gauges
        addPart(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 16), [0.07, 0.08, side * 0.42], [0, 0, Math.PI / 2], material);
      });
      // Center Engine gauges + Standby ADI
      addPart(new THREE.BoxGeometry(0.1, 0.44, 0.52), [0.05, -0.02, 0], [0, 0, -0.14], material);
      addPart(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 16), [0.09, 0.14, -0.12], [0, 0, Math.PI / 2], dm.chromeMat);
      addPart(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 16), [0.09, 0.14, 0.12], [0, 0, Math.PI / 2], dm.chromeMat);
      break;
    }
    case 'pedestal': {
      // Glareshield FGCP with rotary selector knobs
      addPart(new THREE.BoxGeometry(0.28, 0.18, 1.56), [0.56, 0.48, 0], [0, 0, -0.1], material);
      [-0.5, -0.18, 0.18, 0.5].forEach((zOff) => {
        addPart(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 12), [0.42, 0.48, zOff], [0, 0, Math.PI / 2], dm.chromeMat);
      });
      // Center Pedestal housing + twin MCDUs + throttle quadrant + ACP panels
      addPart(new THREE.BoxGeometry(1.15, 0.36, 0.54), [0, -0.18, 0], [0, 0, 0.1], dm.bezelMat);
      [-0.14, 0.14].forEach((zOff) => {
        addPart(new THREE.BoxGeometry(0.28, 0.05, 0.2), [0.36, 0.05, zOff], [0, 0, 0.1], dm.screenNdMat);
        // Autothrottle thrust levers
        addPart(new THREE.BoxGeometry(0.05, 0.28, 0.04), [0.08, 0.12, zOff * 0.55], [0, 0, -0.25], dm.chromeMat);
        addPart(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 12), [0.12, 0.25, zOff * 0.55], [Math.PI / 2, 0, 0], material);
      });
      addPart(new THREE.BoxGeometry(0.36, 0.06, 0.46), [-0.3, -0.02, 0], [0, 0, 0.1], material);
      break;
    }
    case 'overhead': {
      // Angled overhead panel frame + FDEP thumbwheels + annunciator matrix + switch strips
      addPart(new THREE.BoxGeometry(1.22, 0.12, 0.92), [0, 0, 0], [0, 0, -0.18], dm.bezelMat);
      addPart(new THREE.BoxGeometry(0.32, 0.06, 0.72), [0.35, -0.07, 0], [0, 0, -0.18], material);
      addPart(new THREE.BoxGeometry(0.36, 0.06, 0.68), [-0.08, -0.13, 0], [0, 0, -0.18], dm.darkMetalMat);
      addPart(new THREE.BoxGeometry(0.24, 0.06, 0.44), [-0.42, -0.19, 0], [0, 0, -0.18], dm.copperMat);
      break;
    }
    case 'lru-box': {
      // Dual ATR / ARINC 600 LRU computers on rack shelf with front handles & status indicators
      addPart(new THREE.BoxGeometry(1.78, 0.06, 0.72), [0.46, -0.32, 0], [0, 0, 0], dm.darkMetalMat);
      [0, 0.92].forEach((xOff) => {
        addPart(new THREE.BoxGeometry(0.84, 0.54, 0.48), [xOff, 0, 0], [0, 0, 0], material);
        // Front faceplate & extractor handle
        addPart(new THREE.BoxGeometry(0.05, 0.48, 0.44), [xOff, 0, 0.25], [0, 0, 0], dm.darkMetalMat);
        addPart(new THREE.BoxGeometry(0.32, 0.05, 0.08), [xOff, -0.14, 0.3], [0, 0, 0], dm.chromeMat);
        addPart(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 14), [xOff - 0.18, 0.12, 0.29], [Math.PI / 2, 0, 0], dm.ceramicMat);
      });
      break;
    }
    case 'lru-rack': {
      // Multi-shelf avionics radio rack bay with stacked transceivers
      addPart(new THREE.BoxGeometry(1.65, 0.88, 0.68), [0, 0, 0], [0, 0, 0], dm.darkMetalMat);
      [-0.22, 0.22].forEach((yOff) => {
        [-0.45, 0.02, 0.48].forEach((xOff) => {
          addPart(new THREE.BoxGeometry(0.4, 0.34, 0.58), [xOff, yOff, 0.06], [0, 0, 0], material);
          addPart(new THREE.BoxGeometry(0.32, 0.05, 0.06), [xOff, yOff - 0.08, 0.38], [0, 0, 0], dm.chromeMat);
        });
      });
      break;
    }
    case 'antennas': {
      // Swept VHF-1/2/3 blade antennas (ExtrudeGeometry) + dorsal/ventral TCAS domes + ATC/DME L-band stubs
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.35, 0);
      bladeShape.lineTo(0.28, 0);
      bladeShape.lineTo(0.08, 0.48);
      bladeShape.lineTo(-0.22, 0.48);
      bladeShape.closePath();
      const bladeGeom = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.05, bevelEnabled: false });

      addPart(bladeGeom, [1.85, -0.04, -0.025], [0, 0, 0], material); // Dorsal VHF-1
      addPart(bladeGeom, [-1.35, -0.02, -0.025], [0, 0, 0], material); // Dorsal VHF-3
      // Dorsal directional TCAS teardrop dome
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12), material);
      dome.scale.set(1.5, 0.38, 0.95);
      dome.position.set(0.35, -0.02, 0);
      dome.userData.componentId = comp.id;
      group.add(dome);
      // Ventral VHF-2 blade + Ventral TCAS teardrop dome + ATC/DME shark-fin stubs
      addPart(bladeGeom, [0.9, -3.45, -0.025], [Math.PI, 0, 0], material);
      const ventralDome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 12), material);
      ventralDome.scale.set(1.45, 0.35, 0.9);
      ventralDome.position.set(-0.5, -3.42, 0);
      ventralDome.userData.componentId = comp.id;
      group.add(ventralDome);
      addPart(new THREE.BoxGeometry(0.22, 0.24, 0.05), [2.2, -3.52, 0], [0, 0, -0.25], material);
      addPart(new THREE.BoxGeometry(0.22, 0.24, 0.05), [-1.8, -3.52, 0], [0, 0, -0.25], material);
      break;
    }
    case 'nav-antennas': {
      // VOR/LOC fin blades on upper T-Tail vertical stabilizer + ADF teardrop canoe + Marker Beacon + ventral LRRA plates
      const vorShape = new THREE.Shape();
      vorShape.moveTo(-0.32, 0);
      vorShape.lineTo(0.26, 0);
      vorShape.lineTo(0.06, 0.42);
      vorShape.lineTo(-0.24, 0.42);
      vorShape.closePath();
      const vorGeom = new THREE.ExtrudeGeometry(vorShape, { depth: 0.06, bevelEnabled: false });
      // Local coords relative to comp.pos = [-2.2, 0, 0] -> world x ≈ -14.0, y = 5.15
      addPart(vorGeom, [-11.8, 5.15, 0.22], [Math.PI / 2, 0, 0], material);
      addPart(vorGeom, [-11.8, 5.15, -0.22], [-Math.PI / 2, 0, 0], material);
      // Ventral ADF Loop/Sense aerodynamic canoe fairing
      const adfCanoe = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 12), material);
      adfCanoe.scale.set(2.3, 0.34, 0.72);
      adfCanoe.position.set(3.4, -1.72, 0);
      adfCanoe.userData.componentId = comp.id;
      group.add(adfCanoe);
      // Ventral flush Marker Beacon (75 MHz) dielectric plate
      addPart(new THREE.BoxGeometry(0.52, 0.06, 0.28), [5.2, -1.68, 0], [0, 0, 0], dm.ceramicMat);
      // Dual ventral LRRA Radio Altimeter flat aperture plates (Tx/Rx)
      addPart(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 18), [0.2, -1.7, 0], [0, 0, 0], material);
      addPart(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 18), [-0.8, -1.7, 0], [0, 0, 0], material);
      break;
    }
    case 'sensor': {
      // Keel beam flange + machined triaxial accelerometer housing + L/R cylindrical hydraulic brake transducers
      addPart(new THREE.BoxGeometry(1.1, 0.14, 0.55), [0, 0.22, 0], [0, 0, 0], dm.darkMetalMat);
      addPart(new THREE.BoxGeometry(0.58, 0.42, 0.54), [0.15, -0.04, 0], [0, 0, 0], material);
      addPart(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12), [0.48, -0.04, 0], [0, 0, Math.PI / 2], dm.chromeMat);
      [-0.48, 0.48].forEach((zOff) => {
        addPart(new THREE.CylinderGeometry(0.14, 0.14, 0.48, 16), [-0.55, -0.06, zOff], [0, 0, Math.PI / 2], material);
        addPart(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 12), [-0.84, -0.06, zOff], [0, 0, Math.PI / 2], dm.copperMat);
      });
      break;
    }
    case 'wing-pair': {
      // Dual wing hydraulic/servo actuator cylinders with chrome piston rods + synchro housings
      [-1, 1].forEach((side) => {
        // Inboard spoiler/aileron actuator assembly
        addPart(new THREE.CylinderGeometry(0.18, 0.18, 1.35, 16), [0, 0, side * 5.1], [0, side * -0.45, Math.PI / 2], material, side);
        addPart(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 12), [-0.55, 0, side * 5.35], [0, side * -0.45, Math.PI / 2], dm.chromeMat, side);
        // Outboard servo + Surface Position Synchro
        addPart(new THREE.CylinderGeometry(0.15, 0.15, 1.1, 16), [-1.85, 0.04, side * 9.8], [0, side * -0.45, Math.PI / 2], material, side);
        addPart(new THREE.BoxGeometry(0.45, 0.26, 0.45), [-1.2, 0.08, side * 7.6], [0, side * -0.45, 0], dm.darkMetalMat, side);
      });
      break;
    }
    case 'flux-valves': {
      // Non-ferrous wingtip magnetic Flux Valves (1 & 2) with 400 Hz coil rings & brass/chrome mount flanges
      [-1, 1].forEach((side) => {
        const z = side * 13.1;
        addPart(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 18), [0, 0.05, z], [0, 0, 0], material, side);
        addPart(new THREE.TorusGeometry(0.26, 0.045, 10, 20), [0, 0.06, z], [Math.PI / 2, 0, 0], dm.copperMat, side);
        addPart(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 18), [0, 0.16, z], [0, 0, 0], dm.chromeMat, side);
      });
      break;
    }
    case 'wingtip-pair': {
      // Compact mount brackets + sleek P-static trailing-edge discharger wicks aligned with +2.3 deg dihedral
      [-1, 1].forEach((side) => {
        for (let k = 0; k < 4; k++) {
          const z = side * (10.2 + k * 1.15);
          const x = -0.32 - k * 0.22;
          const y = -0.06 + k * 0.048;
          addPart(new THREE.BoxGeometry(0.12, 0.04, 0.07), [x + 0.24, y, z], [0, 0, 0], dm.darkMetalMat, side);
          addPart(new THREE.CylinderGeometry(0.012, 0.02, 0.55, 8), [x - 0.05, y, z], [0, 0, Math.PI / 2], material, side);
        }
        // Horizontal stabilizer tip wicks (stay anchored to T-tail elevation when wings explode laterally)
        addPart(new THREE.BoxGeometry(0.11, 0.04, 0.07), [-10.52, 6.49, side * 4.8], [0, 0, 0], dm.darkMetalMat);
        addPart(new THREE.CylinderGeometry(0.012, 0.02, 0.5, 8), [-10.82, 6.49, side * 4.8], [0, 0, Math.PI / 2], material);
      });
      break;
    }
    case 'engines-pair': {
      // Sculpted LatheGeometry JT8D-200 nacelles + chrome intake lip + radial turbofan blades + spinner + exhaust nozzle
      const nacPts = [
        new THREE.Vector2(0.58, 1.9),
        new THREE.Vector2(0.75, 1.65),
        new THREE.Vector2(0.82, 0.4),
        new THREE.Vector2(0.76, -1.2),
        new THREE.Vector2(0.54, -1.95),
      ];
      const segN = ecoMode ? 18 : 32;
      const fanCount = ecoMode ? 10 : 18;
      const nacGeom = new THREE.LatheGeometry(nacPts, segN);
      const bladeGeom = new THREE.BoxGeometry(0.04, 0.48, 0.09);
      [-1, 1].forEach((side) => {
        const z = side * 2.55;
        addPart(nacGeom, [0, 0, z], [0, 0, -Math.PI / 2], material, side);
        // Bright polished chrome intake lip ring
        addPart(new THREE.TorusGeometry(0.68, 0.08, ecoMode ? 8 : 14, segN), [1.85, 0, z], [0, Math.PI / 2, 0], dm.chromeMat, side);
        // Deep acoustic intake throat & radial turbofan blades + chrome spinner
        addPart(new THREE.CylinderGeometry(0.57, 0.57, 0.18, segN), [1.54, 0, z], [0, 0, Math.PI / 2], dm.bezelMat, side);
        for (let b = 0; b < fanCount; b++) {
          const ang = (b / fanCount) * Math.PI * 2;
          const bY = Math.cos(ang) * 0.31;
          const bZ = z + Math.sin(ang) * 0.31;
          addPart(bladeGeom, [1.62, bY, bZ], [ang, 0.38, 0], dm.chromeMat, side);
        }
        addPart(new THREE.ConeGeometry(0.21, 0.44, ecoMode ? 12 : 18), [1.76, 0, z], [0, 0, -Math.PI / 2], dm.chromeMat, side);
        // Thrust reverser clamshell seam ring + dark titanium exhaust nozzle & core plug
        addPart(new THREE.TorusGeometry(0.74, 0.025, 8, segN), [-1.15, 0, z], [0, Math.PI / 2, 0], dm.bezelMat, side);
        addPart(new THREE.CylinderGeometry(0.47, 0.33, 0.72, segN), [-2.08, 0, z], [0, 0, Math.PI / 2], dm.darkMetalMat, side);
        addPart(new THREE.ConeGeometry(0.18, 0.48, ecoMode ? 12 : 16), [-2.42, 0, z], [0, 0, Math.PI / 2], dm.bezelMat, side);
      });
      break;
    }
    case 'tail-box': {
      // International-orange crash-protected DFDR & CVR boxes (using per-comp material so selection pulses cleanly) + white stripe + ULB beacons
      addPart(new THREE.BoxGeometry(1.15, 0.1, 1.55), [0, -0.32, 0], [0, 0, 0], dm.darkMetalMat);
      [
        { z: -0.38, w: 0.96, h: 0.54, d: 0.62 },
        { z: 0.42, w: 0.86, h: 0.48, d: 0.56 },
      ].forEach((box) => {
        addPart(new THREE.BoxGeometry(box.w, box.h, box.d), [0, 0, box.z], [0, 0, 0], material);
        // White reflective ID stripe
        addPart(new THREE.BoxGeometry(box.w + 0.02, 0.1, box.d + 0.02), [0, 0.06, box.z], [0, 0, 0], dm.whiteStripeMat);
        // Underwater Locator Beacon (ULB) cylinder mounted horizontally on front face
        addPart(
          new THREE.CylinderGeometry(0.09, 0.09, 0.42, 16),
          [box.w / 2 + 0.08, -0.05, box.z],
          [Math.PI / 2, 0, 0],
          dm.chromeMat
        );
      });
      break;
    }
    case 'tail-antenna': {
      // Pressurized cylindrical HF Coupler + ribbed ceramic insulator + tail cone feed busbar & copper ground strap
      addPart(new THREE.CylinderGeometry(0.32, 0.32, 1.05, 20), [0.95, 0.12, 0], [0, 0, Math.PI / 2], material);
      addPart(new THREE.CylinderGeometry(0.14, 0.18, 0.55, 16), [0.15, 0.12, 0], [0, 0, Math.PI / 2], dm.ceramicMat);
      addPart(new THREE.ConeGeometry(0.36, 1.45, 20), [-0.75, 0.1, 0], [0, 0, Math.PI / 2], dm.copperMat);
      addPart(new THREE.BoxGeometry(1.1, 0.06, 0.14), [0.2, -0.25, 0.18], [0, 0, -0.1], dm.copperMat);
      break;
    }
    case 'tail-servos': {
      // Swept vertical fin Rudder/Yaw Damper cylinder actuators + T-tail jackscrew trim assembly + elevator servos
      addPart(new THREE.CylinderGeometry(0.18, 0.18, 1.4, 16), [0.2, -0.8, 0], [0, 0, 0.65], material);
      addPart(new THREE.CylinderGeometry(0.08, 0.08, 0.75, 12), [-0.25, -0.3, 0], [0, 0, 0.65], dm.chromeMat);
      // T-Tail Horizontal Stabilizer Jackscrew & dual elevator actuators
      addPart(new THREE.CylinderGeometry(0.16, 0.16, 1.25, 16), [-1.25, 1.85, 0], [0, 0, -0.2], dm.copperMat);
      [-1.15, 1.15].forEach((zOff) => {
        addPart(new THREE.CylinderGeometry(0.14, 0.14, 1.15, 14), [-1.75, 2.08, zOff], [0, 0, Math.PI / 2], material);
      });
      break;
    }
    default: {
      addPart(new THREE.BoxGeometry(0.7, 0.5, 0.7));
      break;
    }
  }

  group.position.set(comp.pos[0], comp.pos[1], comp.pos[2]);
  group.userData.componentId = comp.id;
  group.userData.zoneId = comp.zoneId;
  return group;
}

export default function Aircraft3DViewer({
  modules = [],
  initialComponentId = null,
  onJumpToSlide,
  onClose,
  closeLabel = 'Volver al Editor (Esc)',
}) {
  const mountRef = useRef(null);
  const sceneCtxRef = useRef(null);

  const initialCompObj = initialComponentId
    ? MD80_COMPONENTS.find((c) => c.id === initialComponentId) || null
    : null;

  const [selectedId, setSelectedId] = useState(initialComponentId || null);
  const [hoveredId, setHoveredId] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [shadingMode, setShadingMode] = useState(() =>
    initialCompObj && !initialCompObj.isExternal ? 'xray' : 'solid'
  ); // 'solid' | 'xray' | 'wireframe'
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [showAirframe, setShowAirframe] = useState(true);
  const [explodeFactor, setExplodeFactor] = useState(0); // 0..1 despiece universal
  const [ecoMode, setEcoMode] = useState(() => detectLowSpecHardware());
  const [webglError, setWebglError] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [hiddenZones, setHiddenZones] = useState(() => new Set());
  const [collapsedZones, setCollapsedZones] = useState(() => new Set());
  const [ataFilter, setAtaFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectorTab, setInspectorTab] = useState('specs'); // 'specs' | 'maint' | 'slides'

  const selectedComp = useMemo(
    () => MD80_COMPONENTS.find((c) => c.id === selectedId) || null,
    [selectedId]
  );

  const hoveredComp = useMemo(
    () => MD80_COMPONENTS.find((c) => c.id === hoveredId) || null,
    [hoveredId]
  );

  const selectedZone = useMemo(
    () => (selectedComp ? MD80_ZONES.find((z) => z.id === selectedComp.zoneId) : null),
    [selectedComp]
  );

  // Match related slides from live deck
  const relatedSlides = useMemo(() => {
    if (!selectedComp) return [];
    const targetMod = (modules || []).find((m) => m.moduleId === selectedComp.ataModule);
    const pool = [];
    const kws = (selectedComp.keywords || []).map((k) => k.toLowerCase());

    for (const mod of modules || []) {
      (mod.slides || []).forEach((s, idx) => {
        const directMatch = findComponentForSlide(s, mod.moduleId)?.id === selectedComp.id;
        const hay = `${s.title || ''} ${s.subtitle || ''} ${s.image?.caption || ''} ${JSON.stringify(
          s.bullets || []
        )} ${JSON.stringify(s.cards || [])} ${JSON.stringify(s.steps || [])}`
          .replace(/<[^>]+>/g, ' ')
          .toLowerCase();
        const kwHits = kws.reduce((acc, kw) => acc + (matchesKeyword(hay, kw) ? 1 : 0), 0);
        const modBonus = mod.moduleId === selectedComp.ataModule ? 2 : 0;
        if (directMatch || kwHits > 0) {
          pool.push({
            moduleId: mod.moduleId,
            moduleCode: mod.moduleCode,
            slideId: s.id,
            title: stripRichHtml(s.title || ''),
            slideNum: idx + 1,
            score: (directMatch ? 100 : 0) + kwHits * 5 + modBonus,
          });
        }
      });
    }

    if (pool.length === 0 && targetMod) {
      return (targetMod.slides || []).slice(0, 5).map((s, idx) => ({
        moduleId: targetMod.moduleId,
        moduleCode: targetMod.moduleCode,
        slideId: s.id,
        title: stripRichHtml(s.title || ''),
        slideNum: idx + 1,
        score: 1,
      }));
    }

    return pool.sort((a, b) => b.score - a.score).slice(0, 6);
  }, [selectedComp, modules]);

  // Three.js Scene initialization
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#141822');

    setWebglError(null);

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 300);
    camera.position.set(...CAMERA_PRESETS.persp.pos);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !ecoMode,
        powerPreference: ecoMode ? 'low-power' : 'high-performance',
        precision: ecoMode ? 'mediump' : 'highp',
      });
    } catch (err) {
      setWebglError(err?.message || 'WebGL no disponible en este computador.');
      return undefined;
    }
    renderer.setSize(w, h);
    renderer.setPixelRatio(ecoMode ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    // Studio IBL reflections (skipped on 4GB RAM / no-GPU Eco mode to avoid shader stalls)
    let pmrem = null;
    let envRT = null;
    if (!ecoMode) {
      try {
        pmrem = new THREE.PMREMGenerator(renderer);
        envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envRT.texture;
      } catch {
        envRT?.dispose?.();
        pmrem?.dispose?.();
        envRT = null;
        pmrem = null;
      }
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = ecoMode ? 0.14 : 0.08;
    controls.minDistance = 4;
    controls.maxDistance = 65;
    controls.target.set(...CAMERA_PRESETS.persp.target);
    controls.update();

    // Lighting (brightened hemisphere rig in Eco mode when PMREM IBL is disabled)
    const hemi = new THREE.HemisphereLight('#E0F2FE', '#1E293B', ecoMode ? 1.2 : 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFFFFF', ecoMode ? 1.45 : 1.35);
    keyLight.position.set(18, 26, 22);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#93C5FD', ecoMode ? 0.72 : 0.6);
    fillLight.position.set(-22, 10, -18);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#60A5FA', 0.4);
    rimLight.position.set(-15, -8, 12);
    scene.add(rimLight);

    // Grid & Axes + Subtle Ground Contact Shadow under MD-80
    const grid = new THREE.GridHelper(56, 28, '#334155', '#1E293B');
    grid.position.y = -2.75;
    scene.add(grid);

    const axes = new THREE.AxesHelper(4.2);
    axes.position.set(0, -2.73, 0);
    scene.add(axes);

    const cylSegs = ecoMode ? 24 : 48;
    const latheSegs = ecoMode ? 22 : 44;
    const wingSpanSegs = ecoMode ? 6 : 12;
    const wingChordSegs = ecoMode ? 8 : 14;

    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(15.5, ecoMode ? 24 : 48),
      new THREE.MeshBasicMaterial({
        color: '#050811',
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.scale.set(1.25, 0.85, 1);
    shadowDisc.position.set(-0.5, -2.74, 0);
    scene.add(shadowDisc);

    const fuselageTex = createFuselageCanvasTexture(ecoMode);
    const bellyTex = createBellyCanvasTexture(ecoMode);

    // Realistic MD-80 Airframe Materials (with userData.xrayOpacity for Solid / X-Ray / Wireframe transitions)
    const makeAirframeMat = (opts, xrayOpacity = 0.22) => {
      const m = new THREE.MeshStandardMaterial({
        ...opts,
        transparent: true,
        opacity: xrayOpacity,
        depthWrite: false,
      });
      m.userData.xrayOpacity = xrayOpacity;
      return m;
    };

    const fuselageLiveryMat = makeAirframeMat(
      { color: '#FFFFFF', map: fuselageTex, metalness: 0.16, roughness: 0.22, side: THREE.DoubleSide },
      0.26
    );
    const whitePaintMat = makeAirframeMat(
      { color: '#F8FAFC', metalness: 0.16, roughness: 0.22, side: THREE.DoubleSide },
      0.22
    );
    const bellyAluminumMat = makeAirframeMat(
      { color: '#FFFFFF', map: bellyTex, metalness: 0.72, roughness: 0.26, side: THREE.DoubleSide },
      0.2
    );
    const wingPaintMat = makeAirframeMat(
      { color: '#E2E8F0', metalness: 0.34, roughness: 0.34, side: THREE.DoubleSide },
      0.22
    );
    const leadingEdgeMat = makeAirframeMat(
      { color: '#F1F5F9', metalness: 0.88, roughness: 0.16 },
      0.28
    );
    const liveryBlueMat = makeAirframeMat(
      { color: '#0052A5', metalness: 0.22, roughness: 0.28 },
      0.34
    );
    const liveryGoldMat = makeAirframeMat(
      { color: '#F59E0B', metalness: 0.35, roughness: 0.26 },
      0.38
    );
    const windowGlassMat = makeAirframeMat(
      { color: '#09111E', metalness: 0.9, roughness: 0.1 },
      0.5
    );
    const antiGlareMat = makeAirframeMat(
      { color: '#1E293B', metalness: 0.15, roughness: 0.75 },
      0.32
    );
    const gearStrutMat = makeAirframeMat(
      { color: '#CBD5E1', metalness: 0.78, roughness: 0.26 },
      0.45
    );
    const tireMat = makeAirframeMat(
      { color: '#18181B', metalness: 0.08, roughness: 0.88 },
      0.45
    );
    const navRedMat = makeAirframeMat(
      { color: '#EF4444', emissive: '#EF4444', emissiveIntensity: 0.65, roughness: 0.2 },
      0.75
    );
    const navGreenMat = makeAirframeMat(
      { color: '#22C55E', emissive: '#22C55E', emissiveIntensity: 0.65, roughness: 0.2 },
      0.75
    );

    const airframeGroup = new THREE.Group();
    const airframeParts = [];
    const registerAirframePart = (name, group, explodeOffset) => {
      airframeGroup.add(group);
      airframeParts.push({
        name,
        group,
        basePos: group.position.clone(),
        explodeOffset: new THREE.Vector3(...explodeOffset),
      });
      return group;
    };

    // 1. Seamless Nose Ogive & Hairline Radome Panel Seam
    const noseRadomeGroup = new THREE.Group();
    const nosePts = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      const y = t * 7.0;
      const r = Math.max(0.03, 1.65 * Math.pow(Math.cos(t * (Math.PI / 2)), 0.64));
      nosePts.push(new THREE.Vector2(r, y));
    }
    const smoothNose = new THREE.Mesh(new THREE.LatheGeometry(nosePts, latheSegs), whitePaintMat);
    smoothNose.rotation.z = -Math.PI / 2;
    smoothNose.position.set(9.5, 0, 0);
    noseRadomeGroup.add(smoothNose);
    // Subtle hairline dielectric radome seam (no protruding tip bulb)
    const radomeRing = new THREE.Mesh(new THREE.TorusGeometry(0.939, 0.012, 8, latheSegs), gearStrutMat);
    radomeRing.rotation.y = Math.PI / 2;
    radomeRing.position.set(14.6, 0, 0);
    noseRadomeGroup.add(radomeRing);
    registerAirframePart('noseRadomeGroup', noseRadomeGroup, [4.6, 1.4, 0]);

    // 2. Cockpit Wraparound 6-Pane Windshield (100% flush on seamless MD-80 nose contour)
    const cockpitShellGroup = new THREE.Group();
    const glassGeom = new THREE.CylinderGeometry(1.388, 1.522, 0.9, ecoMode ? 16 : 28, 1, true, -0.96, 1.92);
    glassGeom.rotateZ(-Math.PI / 2);
    glassGeom.rotateX(-Math.PI / 2);
    const glassBand = new THREE.Mesh(glassGeom, windowGlassMat);
    glassBand.position.set(12.25, 0, 0);
    cockpitShellGroup.add(glassBand);
    // Fine metallic front/aft brow trims + 5 radially flush mullions -> crisp 6-pane cockpit windshield
    [
      { x: 12.7, r: 1.39 },
      { x: 11.8, r: 1.524 },
    ].forEach(({ x, r }) => {
      const browGeom = new THREE.TorusGeometry(r, 0.015, 6, ecoMode ? 16 : 28, 1.92);
      browGeom.rotateY(Math.PI / 2);
      browGeom.rotateX(-0.96);
      const brow = new THREE.Mesh(browGeom, leadingEdgeMat);
      brow.position.set(x, 0, 0);
      cockpitShellGroup.add(brow);
    });
    [-0.92, -0.46, 0, 0.46, 0.92].forEach((ang) => {
      const mHolder = new THREE.Group();
      mHolder.rotation.x = ang;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.028, 0.04), leadingEdgeMat);
      post.position.set(12.25, 1.455, 0);
      post.rotation.z = -0.147;
      mHolder.add(post);
      cockpitShellGroup.add(mHolder);
    });
    registerAirframePart('cockpitShellGroup', cockpitShellGroup, [1.6, 4.4, 0]);

    // 3. Upper Fuselage Shell with High-Res Aeropostal Livery, Windows & Doors Texture
    const upperFuselageGroup = new THREE.Group();
    const upperCabin = new THREE.Mesh(
      new THREE.CylinderGeometry(1.65, 1.65, 19, cylSegs, 1, false, 0, Math.PI),
      fuselageLiveryMat
    );
    upperCabin.rotation.z = Math.PI / 2;
    upperFuselageGroup.add(upperCabin);
    // Subtle dorsal beacon dome
    const dorsalBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), navRedMat);
    dorsalBeacon.scale.set(1.3, 0.7, 1.0);
    dorsalBeacon.position.set(2.5, 1.65, 0);
    upperFuselageGroup.add(dorsalBeacon);
    registerAirframePart('upperFuselageGroup', upperFuselageGroup, [0, 5.2, 0]);

    // 4. Lower Metallic Aluminum Belly, Sculpted Ellipsoid Wing Fairing & Landing Gear (anchored on grid)
    const lowerBellyGroup = new THREE.Group();
    const lowerCabin = new THREE.Mesh(
      new THREE.CylinderGeometry(1.65, 1.65, 19, cylSegs, 1, false, Math.PI, Math.PI),
      bellyAluminumMat
    );
    lowerCabin.rotation.z = Math.PI / 2;
    lowerBellyGroup.add(lowerCabin);
    // Sculpted aerodynamic ellipsoid wing-body fairing (no boxy edges)
    const bellyFairing = new THREE.Mesh(new THREE.SphereGeometry(1, ecoMode ? 16 : 28, ecoMode ? 12 : 18), wingPaintMat);
    bellyFairing.scale.set(4.9, 0.48, 1.72);
    bellyFairing.position.set(-0.5, -1.38, 0);
    lowerBellyGroup.add(bellyFairing);
    // Nose Gear with oleo shock piston, gear door & tires
    const noseUpperStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.85, 10), gearStrutMat);
    noseUpperStrut.position.set(11.6, -1.72, 0);
    lowerBellyGroup.add(noseUpperStrut);
    const noseOleo = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.65, 10), leadingEdgeMat);
    noseOleo.position.set(11.6, -2.25, 0);
    lowerBellyGroup.add(noseOleo);
    const noseDoor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.05), wingPaintMat);
    noseDoor.position.set(11.95, -1.72, 0.24);
    lowerBellyGroup.add(noseDoor);
    [-0.18, 0.18].forEach((zOff) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, ecoMode ? 14 : 20), tireMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(11.6, -2.55, zOff);
      lowerBellyGroup.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.15, 12), leadingEdgeMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(11.6, -2.55, zOff);
      lowerBellyGroup.add(hub);
    });
    // Main Landing Gear with oleo pistons, drag braces & wheel-well doors
    [-1, 1].forEach((side) => {
      const mlgStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.95, 10), gearStrutMat);
      mlgStrut.position.set(-0.5, -1.62, side * 2.4);
      lowerBellyGroup.add(mlgStrut);
      const mlgOleo = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 10), leadingEdgeMat);
      mlgOleo.position.set(-0.5, -2.18, side * 2.4);
      lowerBellyGroup.add(mlgOleo);
      const mlgDragBrace = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 8), gearStrutMat);
      mlgDragBrace.position.set(-0.22, -1.75, side * 2.4);
      mlgDragBrace.rotation.z = -0.58;
      lowerBellyGroup.add(mlgDragBrace);
      const mlgDoor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.06), wingPaintMat);
      mlgDoor.position.set(-0.5, -1.65, side * 2.65);
      lowerBellyGroup.add(mlgDoor);
      [-0.25, 0.25].forEach((zOff) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, ecoMode ? 14 : 20), tireMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(-0.5, -2.42, side * 2.4 + zOff);
        lowerBellyGroup.add(wheel);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.21, 12), leadingEdgeMat);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(-0.5, -2.42, side * 2.4 + zOff);
        lowerBellyGroup.add(hub);
      });
    });
    registerAirframePart('lowerBellyGroup', lowerBellyGroup, [0, 0, 0]);

    const makeCylinderBetween = (pA, pB, rTop, rBot, segs, mat) => {
      const vA = new THREE.Vector3(...pA);
      const vB = new THREE.Vector3(...pB);
      const dir = new THREE.Vector3().subVectors(vB, vA);
      const len = dir.length();
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, segs), mat);
      mesh.position.copy(vA).add(vB).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      return mesh;
    };

    // 5 & 6. Lofted Airfoil Swept Wings (+2.3° dihedral) with Leading Edge Slats, Flap Fairings & Nav Lights
    const buildWingGroup = (side) => {
      const wg = new THREE.Group();
      const wingGeom = buildLoftedAirfoil(
        [3.2, -0.78, side * 0.9],
        [-3.9, -0.78, side * 0.9],
        0.54,
        [-4.8, -0.22, side * 14.0],
        [-6.9, -0.22, side * 14.0],
        0.18,
        { symmetric: false, axis: 'y', spanSegs: wingSpanSegs, chordSegs: wingChordSegs }
      );
      wg.add(new THREE.Mesh(wingGeom, wingPaintMat));
      // Polished metallic leading edge slat strip aligned precisely along dihedral wing leading edge
      wg.add(
        makeCylinderBetween(
          [3.2, -0.78, side * 0.9],
          [-4.8, -0.22, side * 14.0],
          0.07,
          0.11,
          ecoMode ? 8 : 14,
          leadingEdgeMat
        )
      );
      // 3 aerodynamic flap track fairing canoes under each wing along exact dihedral curve
      [3.6, 6.2, 9.0].forEach((spanZ, k) => {
        const u = (spanZ - 0.9) / 13.1;
        const yBase = -0.78 + 0.56 * u;
        const canoe = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.65, ecoMode ? 8 : 12), wingPaintMat);
        canoe.rotation.z = -Math.PI / 2;
        canoe.position.set(-3.1 - k * 1.15, yBase - 0.24, side * spanZ);
        wg.add(canoe);
      });
      // Wingtip navigation light (Port Red / Starboard Green)
      const navLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        side === -1 ? navRedMat : navGreenMat
      );
      navLight.position.set(-4.85, -0.22, side * 14.05);
      wg.add(navLight);
      return wg;
    };
    registerAirframePart('leftWingGroup', buildWingGroup(-1), [-0.4, 0.9, -4.8]);
    registerAirframePart('rightWingGroup', buildWingGroup(1), [-0.4, 0.9, 4.8]);

    // 7. Seamless Aft Fuselage Tapered Tail Cone
    const tailConeGroup = new THREE.Group();
    const tailPts = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const y = t * 6.5;
      const r = Math.max(0.05, 1.65 * (1 - Math.pow(t, 1.15)));
      tailPts.push(new THREE.Vector2(r, y));
    }
    const smoothTail = new THREE.Mesh(new THREE.LatheGeometry(tailPts, latheSegs), whitePaintMat);
    smoothTail.rotation.z = Math.PI / 2;
    smoothTail.position.set(-9.5, 0, 0);
    tailConeGroup.add(smoothTail);
    const tailJoinRing = new THREE.Mesh(new THREE.TorusGeometry(1.652, 0.012, 8, latheSegs), gearStrutMat);
    tailJoinRing.rotation.y = Math.PI / 2;
    tailJoinRing.position.set(-9.5, 0, 0);
    tailConeGroup.add(tailJoinRing);
    registerAirframePart('tailConeGroup', tailConeGroup, [-4.2, 1.8, 0]);

    // 8. Lofted Symmetric Vertical Stabilizer Fin (clean root join) + Aeropostal Swept Tail Stripes
    const tailFinGroup = new THREE.Group();
    const finGeom = buildLoftedAirfoil(
      [-9.4, 1.35, 0],
      [-14.4, 0.45, 0],
      0.36,
      [-13.2, 6.2, 0],
      [-16.9, 6.2, 0],
      0.22,
      { symmetric: true, axis: 'z', spanSegs: wingSpanSegs, chordSegs: wingChordSegs }
    );
    tailFinGroup.add(new THREE.Mesh(finGeom, whitePaintMat));
    [-0.142, 0.142].forEach((zOff) => {
      // Tall bars rotated +0.67 rad around Z sweep parallel to the fin leading edge (-3.8, +4.85)
      const finBlue = new THREE.Mesh(new THREE.BoxGeometry(0.46, 4.2, 0.025), liveryBlueMat);
      finBlue.position.set(-12.75, 3.6, zOff);
      finBlue.rotation.z = 0.67;
      tailFinGroup.add(finBlue);
      const finGold = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.2, 0.026), liveryGoldMat);
      finGold.position.set(-13.26, 3.6, zOff);
      finGold.rotation.z = 0.67;
      tailFinGroup.add(finGold);
    });
    tailFinGroup.add(
      makeCylinderBetween([-9.4, 1.35, 0], [-13.2, 6.2, 0], 0.08, 0.12, ecoMode ? 8 : 12, leadingEdgeMat)
    );
    registerAirframePart('tailFinGroup', tailFinGroup, [-2.2, 4.6, 0]);

    // 9. Lofted T-Tail Horizontal Stabilizers + Tail Bullet Fairing
    const hStabGroup = new THREE.Group();
    [-1, 1].forEach((side) => {
      const hGeom = buildLoftedAirfoil(
        [-13.4, 6.18, side * 0.1],
        [-16.4, 6.18, side * 0.1],
        0.22,
        [-16.0, 6.18, side * 5.3],
        [-17.4, 6.18, side * 5.3],
        0.11,
        { symmetric: true, axis: 'y', spanSegs: wingSpanSegs, chordSegs: wingChordSegs }
      );
      hStabGroup.add(new THREE.Mesh(hGeom, wingPaintMat));
      hStabGroup.add(
        makeCylinderBetween(
          [-13.4, 6.18, side * 0.1],
          [-16.0, 6.18, side * 5.3],
          0.05,
          0.065,
          ecoMode ? 8 : 10,
          leadingEdgeMat
        )
      );
    });
    const tailBullet = new THREE.Mesh(new THREE.ConeGeometry(0.32, 3.9, ecoMode ? 12 : 18), whitePaintMat);
    tailBullet.rotation.z = Math.PI / 2;
    tailBullet.position.set(-14.7, 6.22, 0);
    hStabGroup.add(tailBullet);
    registerAirframePart('hStabGroup', hStabGroup, [-3.2, 6.6, 0]);

    // 10 & 11. Twin Rear Airfoil Engine Pylons (sculpted cowlings rendered cleanly by engines-jt8d)
    const buildEnginePylonGroup = (side) => {
      const eg = new THREE.Group();
      const pylonGeom = buildLoftedAirfoil(
        [-8.5, 0.55, side * 1.15],
        [-11.1, 0.55, side * 1.15],
        0.24,
        [-8.7, 0.55, side * 2.15],
        [-10.9, 0.55, side * 2.15],
        0.16,
        { symmetric: true, axis: 'y', spanSegs: wingSpanSegs, chordSegs: wingChordSegs }
      );
      eg.add(new THREE.Mesh(pylonGeom, wingPaintMat));
      return eg;
    };
    registerAirframePart('leftEngineGroup', buildEnginePylonGroup(-1), [-1.4, 1.8, -3.2]);
    registerAirframePart('rightEngineGroup', buildEnginePylonGroup(1), [-1.4, 1.8, 3.2]);

    scene.add(airframeGroup);

    // Interactive MD-80 Components Group
    const componentsGroup = new THREE.Group();
    const componentMap = new Map();
    const detailMats = createDetailMaterials();

    for (const comp of MD80_COMPONENTS) {
      const mat = new THREE.MeshStandardMaterial({
        color: comp.color,
        emissive: comp.color,
        emissiveIntensity: 0.18,
        metalness: 0.35,
        roughness: 0.32,
      });
      const grp = createComponentGeometry(comp, mat, detailMats, ecoMode);
      componentsGroup.add(grp);
      componentMap.set(comp.id, { comp, group: grp, material: mat });
    }
    scene.add(componentsGroup);

    // Highlight wireframe box helper around selected component
    const selectionRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.04, 10, 32),
      new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
    );
    selectionRing.rotation.x = Math.PI / 2;
    selectionRing.visible = false;
    scene.add(selectionRing);

    const initialComp = initialComponentId
      ? MD80_COMPONENTS.find((c) => c.id === initialComponentId) || null
      : null;

    const ctx = {
      scene,
      camera,
      renderer,
      controls,
      grid,
      axes,
      shadowDisc,
      airframeGroup,
      airframeParts,
      airframeMats: [
        fuselageLiveryMat,
        whitePaintMat,
        bellyAluminumMat,
        wingPaintMat,
        leadingEdgeMat,
        liveryBlueMat,
        liveryGoldMat,
        windowGlassMat,
        antiGlareMat,
        gearStrutMat,
        tireMat,
        navRedMat,
        navGreenMat,
      ],
      detailMats: Object.values(detailMats),
      componentMap,
      selectionRing,
      selectedIdRef: initialComponentId || null,
      hoveredIdRef: null,
      targetExplode: 0,
      currentExplode: 0,
      animTargetPos: initialComp ? new THREE.Vector3(...initialComp.cameraPos) : null,
      animTargetLook: initialComp ? new THREE.Vector3(...initialComp.cameraTarget) : null,
      needsRender: true,
    };
    sceneCtxRef.current = ctx;

    // ResizeObserver for crisp canvas sizing
    const ro = new ResizeObserver(() => {
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (cw > 0 && ch > 0) {
        camera.aspect = cw / ch;
        camera.updateProjectionMatrix();
        renderer.setSize(cw, ch);
        ctx.needsRender = true;
      }
    });
    ro.observe(container);

    // Raycaster for hover + Blender click selection (ignore drag > 5px)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getHitComponent = (ev) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const targets = [];
      componentMap.forEach(({ group }) => {
        if (group.visible) targets.push(group);
      });
      const hits = raycaster.intersectObjects(targets, true);
      for (const hit of hits) {
        let obj = hit.object;
        while (obj) {
          if (obj.userData?.componentId) return obj.userData.componentId;
          obj = obj.parent;
        }
      }
      return null;
    };

    const onPointerMove = (ev) => {
      const hitId = getHitComponent(ev);
      setHoveredId(hitId);
      setTooltipPos({ x: ev.clientX, y: ev.clientY });
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    };

    const onPointerDown = (ev) => {
      downX = ev.clientX;
      downY = ev.clientY;
    };

    const onPointerUp = (ev) => {
      if (ev.button !== 0) return;
      const dist = Math.hypot(ev.clientX - downX, ev.clientY - downY);
      if (dist > 5) return;
      const hitId = getHitComponent(ev);
      if (hitId) {
        setSelectedId(hitId);
      }
    };

    const onControlsChange = () => {
      ctx.needsRender = true;
    };
    controls.addEventListener('change', onControlsChange);

    const onVisChange = () => {
      if (!document.hidden) ctx.needsRender = true;
    };
    document.addEventListener('visibilitychange', onVisChange);

    let rafId = 0;
    const onContextLost = (ev) => {
      ev.preventDefault();
      cancelAnimationFrame(rafId);
      setWebglError('El navegador liberó el contexto WebGL (memoria gráfica limitada o ahorro de energía).');
    };
    const onContextRestored = () => {
      setWebglError(null);
      setRetryNonce((n) => n + 1);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let lastRenderMs = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;

      const now = performance.now();
      const t = now * 0.001;

      const diff = ctx.targetExplode - ctx.currentExplode;
      const exploding = Math.abs(diff) > 0.0005;
      const camAnim = Boolean(ctx.animTargetPos && ctx.animTargetLook);
      const selEntry = ctx.selectedIdRef ? componentMap.get(ctx.selectedIdRef) : null;
      const hasPulse = Boolean(selEntry && selEntry.group.visible && selectionRing.visible);
      const isMoving = ctx.needsRender || exploding || camAnim || controls.autoRotate;

      // On-demand + throttled rendering: avoids continuous 60fps GPU burn on 4GB RAM / integrated/software GPUs
      if (ecoMode) {
        if (isMoving) {
          if (now - lastRenderMs < 35) return; // ~28 FPS max during active orbit/explode
        } else if (hasPulse) {
          if (now - lastRenderMs < 140) return; // ~7 FPS gentle pulse when idle with selection
        } else {
          return;
        }
      } else if (!isMoving && !hasPulse) {
        return;
      }

      lastRenderMs = now;
      ctx.needsRender = false;

      // Smooth universal Exploded View interpolation (works in Solid, X-Ray, and Wireframe)
      if (exploding) {
        ctx.currentExplode = Math.abs(diff) < 0.002 ? ctx.targetExplode : ctx.currentExplode + diff * 0.12;
      }
      const f = ctx.currentExplode;

      for (const part of ctx.airframeParts) {
        part.group.position.copy(part.basePos).addScaledVector(part.explodeOffset, f);
      }

      componentMap.forEach(({ comp, group }) => {
        const [ox, oy, oz] = comp.explodeOffset || [0, 0, 0];
        group.position.set(comp.pos[0] + ox * f, comp.pos[1] + oy * f, comp.pos[2] + oz * f);
        if (comp.lateralExplode) {
          for (const child of group.children) {
            if (child.userData?.explodeSide && child.userData?.basePos) {
              child.position.z =
                child.userData.basePos[2] + child.userData.explodeSide * comp.lateralExplode * f;
            }
          }
        }
      });

      if (camAnim) {
        camera.position.lerp(ctx.animTargetPos, 0.1);
        controls.target.lerp(ctx.animTargetLook, 0.1);
        if (
          camera.position.distanceTo(ctx.animTargetPos) < 0.08 &&
          controls.target.distanceTo(ctx.animTargetLook) < 0.05
        ) {
          ctx.animTargetPos = null;
          ctx.animTargetLook = null;
        }
      }
      if (selEntry && selEntry.group.visible) {
        selEntry.material.emissiveIntensity = 0.85 + 0.45 * Math.sin(t * 5);
        selectionRing.position.set(
          selEntry.group.position.x,
          selEntry.group.position.y - 0.35,
          selEntry.group.position.z
        );
      }
      if (selectionRing.visible) {
        selectionRing.rotation.z += 0.025;
        const ringScale = 1.0 + 0.14 * Math.sin(t * 5);
        selectionRing.scale.set(ringScale, ringScale, 1);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisChange);
      controls.removeEventListener('change', onControlsChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      fuselageTex.dispose();
      bellyTex.dispose();
      envRT?.dispose();
      pmrem?.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss?.();
      } catch {
        // Ignore browser-specific context loss cleanup warnings
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneCtxRef.current = null;
    };
  }, [ecoMode, retryNonce]);

  // Sync visual states -> Three.js scene
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    ctx.airframeGroup.visible = showAirframe;
    ctx.grid.visible = showGrid;
    ctx.axes.visible = showAxes;
    if (ctx.shadowDisc) ctx.shadowDisc.visible = showAirframe && explodeFactor < 0.25;
    ctx.controls.autoRotate = autoRotate;
    ctx.controls.autoRotateSpeed = 1.1;
    ctx.targetExplode = explodeFactor;

    ctx.airframeMats.forEach((m) => {
      if (shadingMode === 'solid') {
        m.wireframe = false;
        m.transparent = false;
        m.opacity = 1;
        m.depthWrite = true;
      } else if (shadingMode === 'xray') {
        m.wireframe = false;
        m.transparent = true;
        m.opacity = m.userData?.xrayOpacity ?? 0.22;
        m.depthWrite = false;
      } else {
        m.wireframe = true;
        m.transparent = true;
        m.opacity = 0.36;
        m.depthWrite = false;
      }
      m.needsUpdate = true;
    });

    ctx.selectedIdRef = selectedId;
    ctx.hoveredIdRef = hoveredId;

    ctx.detailMats.forEach((m) => {
      m.wireframe = shadingMode === 'wireframe';
    });

    const hideInternalInSolid = shadingMode === 'solid' && showAirframe && explodeFactor < 0.08;

    ctx.componentMap.forEach(({ comp, group, material }) => {
      const isHiddenByZone = hiddenZones.has(comp.zoneId);
      const isConcealedInsideSolid = hideInternalInSolid && !comp.isExternal;
      group.visible = !isHiddenByZone && !isConcealedInsideSolid;
      const isSel = comp.id === selectedId;
      const isHov = comp.id === hoveredId;
      material.wireframe = shadingMode === 'wireframe';
      const useRealisticSolid = shadingMode === 'solid' && !isSel && !isHov && comp.solidColor;
      material.color.set(useRealisticSolid ? comp.solidColor : comp.color);
      material.emissiveIntensity = isSel ? 0.95 : isHov ? 0.55 : useRealisticSolid ? 0 : 0.16;
      const s = isSel ? 1.16 : isHov ? 1.07 : 1.0;
      group.scale.set(s, s, s);
    });

    if (selectedId && ctx.componentMap.has(selectedId)) {
      const { group } = ctx.componentMap.get(selectedId);
      ctx.selectionRing.visible = group.visible;
      ctx.selectionRing.position.set(group.position.x, group.position.y - 0.35, group.position.z);
    } else {
      ctx.selectionRing.visible = false;
    }
    ctx.needsRender = true;
  }, [
    shadingMode,
    showGrid,
    showAxes,
    autoRotate,
    showAirframe,
    explodeFactor,
    hiddenZones,
    selectedId,
    hoveredId,
    ecoMode,
    retryNonce,
  ]);

  // Keyboard shortcuts (Esc to close, 1/3/7/0 views, Z xray, E explode)
  useEffect(() => {
    const onKey = (e) => {
      if (e.target?.tagName === 'INPUT') return;
      if (e.key === 'Escape') onClose?.();
      else if (e.key === '1') setCameraPreset('front');
      else if (e.key === '3') setCameraPreset('side');
      else if (e.key === '7') setCameraPreset('top');
      else if (e.key === '0') setCameraPreset('persp');
      else if (e.key.toLowerCase() === 'z') {
        setShadingMode((m) => (m === 'xray' ? 'solid' : 'xray'));
      } else if (e.key.toLowerCase() === 'e') {
        setExplodeFactor((v) => (v > 0.05 ? 0 : 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const setCameraPreset = (key) => {
    const ctx = sceneCtxRef.current;
    const preset = CAMERA_PRESETS[key];
    if (!ctx || !preset) return;
    ctx.animTargetPos = new THREE.Vector3(...preset.pos);
    ctx.animTargetLook = new THREE.Vector3(...preset.target);
    ctx.needsRender = true;
  };

  const focusComponentIn3D = (comp) => {
    const ctx = sceneCtxRef.current;
    if (!ctx || !comp) return;
    setSelectedId(comp.id);
    if (!comp.isExternal && shadingMode === 'solid' && showAirframe && explodeFactor < 0.08) {
      setShadingMode('xray');
    }
    ctx.needsRender = true;
    if (hiddenZones.has(comp.zoneId)) {
      setHiddenZones((prev) => {
        const next = new Set(prev);
        next.delete(comp.zoneId);
        return next;
      });
    }
    const f = ctx.targetExplode || 0;
    const [ox, oy, oz] = comp.explodeOffset || [0, 0, 0];
    const lat = comp.lateralExplode ? comp.lateralExplode * f : 0;
    ctx.animTargetPos = new THREE.Vector3(
      comp.cameraPos[0] + ox * f,
      comp.cameraPos[1] + oy * f,
      comp.cameraPos[2] + oz * f + lat
    );
    ctx.animTargetLook = new THREE.Vector3(
      comp.cameraTarget[0] + ox * f,
      comp.cameraTarget[1] + oy * f,
      comp.cameraTarget[2] + oz * f + (comp.cameraTarget[2] > 0.5 ? lat : 0)
    );
  };

  const toggleZoneVisibility = (zoneId) => {
    setHiddenZones((prev) => {
      const next = new Set(prev);
      if (next.has(zoneId)) next.delete(zoneId);
      else next.add(zoneId);
      return next;
    });
  };

  const toggleZoneCollapse = (zoneId) => {
    setCollapsedZones((prev) => {
      const next = new Set(prev);
      if (next.has(zoneId)) next.delete(zoneId);
      else next.add(zoneId);
      return next;
    });
  };

  const filteredComponents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MD80_COMPONENTS.filter((c) => {
      if (ataFilter !== 'all' && c.ataModule !== ataFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.ata.toLowerCase().includes(q) ||
        c.station.toLowerCase().includes(q)
      );
    });
  }, [ataFilter, searchQuery]);

  return (
    <div className="viewer3d-overlay no-print">
      {/* BLENDER-STYLE TOP BAR */}
      <div className="viewer3d-topbar">
        <div className="viewer3d-brand">
          <Box size={18} color="#38BDF8" />
          <span>VISOR 3D INTERACTIVO · McDONNELL DOUGLAS MD-80</span>
          <span className="viewer3d-badge">{MD80_COMPONENTS.length} Componentes · Estilo Blender</span>
        </div>

        <div className="viewer3d-toolbar-groups">
          <div className="viewer3d-seg">
            {[
              { id: 'solid', label: 'Sólido' },
              { id: 'xray', label: 'Rayos X' },
              { id: 'wireframe', label: 'Malla' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                className={`v3d-btn ${shadingMode === m.id ? 'active' : ''}`}
                onClick={() => setShadingMode(m.id)}
              >
                <Layers size={13} /> {m.label}
              </button>
            ))}
          </div>

          <div className="viewer3d-seg viewer3d-explode-seg">
            <button
              type="button"
              className={`v3d-btn ${explodeFactor > 0.05 ? 'active' : ''}`}
              onClick={() => setExplodeFactor((v) => (v > 0.05 ? 0 : 1))}
              title="Separar / unir partes del avión en cualquier modo (tecla E)"
            >
              {explodeFactor > 0.05 ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              {explodeFactor > 0.05 ? 'Unir' : 'Despiezar'}
            </button>
            <input
              type="range"
              min="0"
              max="100"
              value={Math.round(explodeFactor * 100)}
              onChange={(e) => setExplodeFactor(Number(e.target.value) / 100)}
              className="v3d-explode-slider"
              aria-label="Separación de partes del avión"
              title={`Despiece: ${Math.round(explodeFactor * 100)}%`}
            />
            <span className="v3d-explode-pct">{Math.round(explodeFactor * 100)}%</span>
          </div>

          <div className="viewer3d-seg">
            {Object.entries(CAMERA_PRESETS).map(([k, p]) => (
              <button
                key={k}
                type="button"
                className="v3d-btn"
                onClick={() => setCameraPreset(k)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="viewer3d-seg">
            <button
              type="button"
              className={`v3d-btn ${showGrid ? 'active' : ''}`}
              onClick={() => setShowGrid((v) => !v)}
              title="Mostrar/ocultar grilla de referencia"
            >
              <Grid size={13} /> Grilla
            </button>
            <button
              type="button"
              className={`v3d-btn ${showAxes ? 'active' : ''}`}
              onClick={() => setShowAxes((v) => !v)}
              title="Mostrar/ocultar ejes XYZ"
            >
              <Compass size={13} /> Ejes
            </button>
            <button
              type="button"
              className={`v3d-btn ${autoRotate ? 'active' : ''}`}
              onClick={() => setAutoRotate((v) => !v)}
              title="Auto-rotación orbital"
            >
              <RotateCw size={13} /> Rotar
            </button>
            <button
              type="button"
              className="v3d-btn"
              onClick={() => setCameraPreset('persp')}
              title="Restablecer cámara (0)"
            >
              <RotateCcw size={13} /> Reset
            </button>
            <button
              type="button"
              className={`v3d-btn ${ecoMode ? 'active' : ''}`}
              onClick={() => setEcoMode((v) => !v)}
              title={
                ecoMode
                  ? 'Modo Eco activo (bajo consumo para PCs 4 GB RAM / sin GPU dedicada). Clic para calidad Alta.'
                  : 'Activar Modo Eco ligero para PCs de 4 GB RAM / sin GPU dedicada'
              }
            >
              <Zap size={13} /> Eco
            </button>
          </div>
        </div>

        <button type="button" className="v3d-close-btn" onClick={onClose}>
          <X size={15} /> {closeLabel}
        </button>
      </div>

      {/* MAIN BLENDER WORKSPACE */}
      <div className="viewer3d-body">
        {/* LEFT OUTLINER (ZONES & PARTS TREE) */}
        <aside className="viewer3d-outliner">
          <div className="v3d-panel-header">
            <span>OUTLINER · ZONAS & PARTES</span>
          </div>

          <div className="v3d-outliner-filters">
            <div className="v3d-search-box">
              <Search size={13} />
              <input
                type="text"
                placeholder="Buscar parte, ATA, STA..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="v3d-ata-chips">
              {[
                { id: 'all', label: 'Todos' },
                { id: 'ata31', label: 'ATA 31' },
                { id: 'ata23', label: 'ATA 23' },
                { id: 'ata34', label: 'ATA 34' },
                { id: 'ata22', label: 'ATA 22' },
              ].map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  className={`v3d-chip ${ataFilter === ch.id ? 'active' : ''}`}
                  onClick={() => setAtaFilter(ch.id)}
                >
                  {ch.label}
                </button>
              ))}
            </div>
          </div>

          <div className="v3d-outliner-tree">
            {/* Airframe toggle row */}
            <div className="v3d-tree-airframe">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Plane size={14} color="#60A5FA" />
                <span>Estructura Exterior MD-80</span>
              </div>
              <button
                type="button"
                className="v3d-eye-btn"
                onClick={() => setShowAirframe((v) => !v)}
                title={showAirframe ? 'Ocultar fuselaje' : 'Mostrar fuselaje'}
              >
                {showAirframe ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
            </div>

            {MD80_ZONES.map((zone) => {
              const zoneItems = filteredComponents.filter((c) => c.zoneId === zone.id);
              if (zoneItems.length === 0) return null;
              const isCollapsed = collapsedZones.has(zone.id);
              const isHidden = hiddenZones.has(zone.id);

              return (
                <div key={zone.id} className="v3d-zone-group">
                  <div className="v3d-zone-row">
                    <button
                      type="button"
                      className="v3d-zone-toggle"
                      onClick={() => toggleZoneCollapse(zone.id)}
                    >
                      {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                      <span
                        className="v3d-dot"
                        style={{ background: zone.color }}
                      />
                      <span className="v3d-zone-name">{zone.code}</span>
                    </button>
                    <button
                      type="button"
                      className="v3d-eye-btn"
                      onClick={() => toggleZoneVisibility(zone.id)}
                      title={isHidden ? 'Mostrar zona' : 'Ocultar zona'}
                    >
                      {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                  </div>

                  {!isCollapsed && (
                    <div className="v3d-zone-items">
                      {zoneItems.map((comp) => (
                        <button
                          key={comp.id}
                          type="button"
                          className={`v3d-part-btn ${selectedId === comp.id ? 'active' : ''}`}
                          onClick={() => focusComponentIn3D(comp)}
                        >
                          <span
                            className="v3d-dot-sm"
                            style={{ background: comp.color }}
                          />
                          <span className="v3d-part-label">{comp.shortName}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* CENTER 3D VIEWPORT */}
        <div className="viewer3d-viewport">
          <div ref={mountRef} style={{ position: 'absolute', inset: 0 }} />

          {webglError && (
            <div
              className="viewer3d-fallback"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 20,
                overflowY: 'auto',
                padding: '24px',
                background: 'linear-gradient(180deg, rgba(15,23,42,0.97), rgba(17,24,39,0.98))',
                color: '#E2E8F0',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  background: 'rgba(245, 158, 11, 0.12)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                }}
              >
                <div>
                  <strong style={{ color: '#FCD34D', fontSize: '14px' }}>
                    Mapa Interactivo 2D MD-80 (WebGL no disponible)
                  </strong>
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#CBD5E1' }}>
                    {webglError} Puedes inspeccionar los {MD80_COMPONENTS.length} equipos por zona sin usar GPU.
                  </p>
                </div>
                <button
                  type="button"
                  className="v3d-btn active"
                  onClick={() => {
                    setWebglError(null);
                    setEcoMode(true);
                    setRetryNonce((n) => n + 1);
                  }}
                >
                  <Zap size={13} /> Reintentar 3D en Modo Eco
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '12px',
                }}
              >
                {MD80_ZONES.map((zone) => {
                  const zoneComps = MD80_COMPONENTS.filter((c) => c.zoneId === zone.id);
                  return (
                    <div
                      key={zone.id}
                      style={{
                        padding: '12px',
                        borderRadius: '10px',
                        background: 'rgba(30, 41, 59, 0.72)',
                        border: '1px solid rgba(148, 163, 184, 0.2)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          marginBottom: '8px',
                          fontSize: '12px',
                          fontWeight: 700,
                          color: '#F8FAFC',
                        }}
                      >
                        <span
                          style={{
                            width: '9px',
                            height: '9px',
                            borderRadius: '50%',
                            background: zone.color,
                            flexShrink: 0,
                          }}
                        />
                        <span>{zone.code} — {zone.name}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {zoneComps.map((comp) => {
                          const isSel = selectedId === comp.id;
                          return (
                            <button
                              key={comp.id}
                              type="button"
                              onClick={() => setSelectedId(comp.id)}
                              style={{
                                textAlign: 'left',
                                padding: '6px 9px',
                                borderRadius: '6px',
                                border: `1px solid ${isSel ? comp.color : 'rgba(148,163,184,0.2)'}`,
                                background: isSel ? 'rgba(59,130,246,0.2)' : 'rgba(15,23,42,0.55)',
                                color: '#E2E8F0',
                                fontSize: '12px',
                                cursor: 'pointer',
                                display: 'flex',
                                justifyContent: 'space-between',
                                gap: '8px',
                              }}
                            >
                              <span>{comp.shortName}</span>
                              <span style={{ color: comp.color, fontSize: '11px' }}>{comp.ata}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!webglError && hoveredComp && (
            <div
              className="viewer3d-tooltip"
              style={{
                left: `${Math.min(window.innerWidth - 280, tooltipPos.x + 14)}px`,
                top: `${Math.max(60, tooltipPos.y - 36)}px`,
              }}
            >
              <span className="v3d-tt-ata">{hoveredComp.ata}</span>
              <span>{hoveredComp.shortName}</span>
            </div>
          )}

          <div className="viewer3d-hud">
            <span><strong>Clic izq + arrastrar:</strong> Orbitar</span>
            <span><strong>Clic der / Shift+Arrastrar:</strong> Paneo</span>
            <span><strong>Rueda:</strong> Zoom</span>
            <span><strong>Clic en componente:</strong> Seleccionar e inspeccionar</span>
            <span><strong>Tecla Z:</strong> Rayos X · <strong>E:</strong> Despiezar/Unir · <strong>1/3/7/0:</strong> Vistas</span>
          </div>
        </div>

        {/* RIGHT INSPECTOR MENU (CONTEXTUAL TO SELECTED COMPONENT) */}
        <aside className="viewer3d-inspector">
          {selectedComp ? (
            <>
              <div className="v3d-insp-head">
                <div className="v3d-insp-badges">
                  <span
                    className="v3d-ata-pill"
                    style={{ borderColor: selectedComp.color, color: selectedComp.color }}
                  >
                    {selectedComp.ata}
                  </span>
                  <span className="v3d-station-pill">{selectedComp.station}</span>
                </div>
                <h3>{selectedComp.name}</h3>
                {selectedZone && (
                  <div className="v3d-zone-subtitle">
                    {selectedZone.code} — {selectedZone.name}
                  </div>
                )}
                <p className="v3d-insp-summary">{selectedComp.summary}</p>

                <div className="v3d-insp-actions">
                  <button
                    type="button"
                    className="v3d-action-btn primary"
                    onClick={() => focusComponentIn3D(selectedComp)}
                  >
                    <Crosshair size={14} /> Enfocar en 3D
                  </button>
                  <button
                    type="button"
                    className="v3d-action-btn"
                    onClick={() => setShadingMode((m) => (m === 'xray' ? 'solid' : 'xray'))}
                  >
                    <Layers size={14} /> {shadingMode === 'xray' ? 'Ver Sólido' : 'Ver Rayos X'}
                  </button>
                </div>
              </div>

              <div className="v3d-insp-tabs">
                <button
                  type="button"
                  className={inspectorTab === 'specs' ? 'active' : ''}
                  onClick={() => setInspectorTab('specs')}
                >
                  <Box size={13} /> Referente / Specs
                </button>
                <button
                  type="button"
                  className={inspectorTab === 'maint' ? 'active' : ''}
                  onClick={() => setInspectorTab('maint')}
                >
                  <Wrench size={13} /> BITE & AMM
                </button>
                <button
                  type="button"
                  className={inspectorTab === 'slides' ? 'active' : ''}
                  onClick={() => setInspectorTab('slides')}
                >
                  <FileText size={13} /> Láminas ({relatedSlides.length})
                </button>
              </div>

              <div className="v3d-insp-content">
                {inspectorTab === 'specs' && (
                  <ul className="v3d-list">
                    {(selectedComp.specs || []).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}

                {inspectorTab === 'maint' && (
                  <ul className="v3d-list maint">
                    {(selectedComp.maintenance || []).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}

                {inspectorTab === 'slides' && (
                  <div className="v3d-slides-list">
                    {relatedSlides.map((rs) => (
                      <button
                        key={`${rs.moduleId}-${rs.slideId}`}
                        type="button"
                        className="v3d-slide-link"
                        onClick={() => onJumpToSlide?.(rs.moduleId, rs.slideId)}
                      >
                        <div className="v3d-slide-link-top">
                          <span>{rs.moduleCode} · Lámina #{rs.slideNum}</span>
                          <span>Ir a lámina →</span>
                        </div>
                        <div className="v3d-slide-link-title">{rs.title}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="v3d-empty-insp">
              <Plane size={36} color="#60A5FA" />
              <h4>Selecciona una zona o componente</h4>
              <p>
                Haz clic en cualquier elemento del fuselaje 3D o del árbol Outliner para ver
                especificaciones, pruebas BITE y láminas relacionadas.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
