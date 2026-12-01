import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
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
  Plane,
  RotateCcw,
  RotateCw,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { MD80_COMPONENTS, MD80_ZONES } from '../data/md80ModelData.js';
import { stripRichHtml } from '../utils/richText.js';

const CAMERA_PRESETS = {
  persp: { label: 'Persp', pos: [21, 9.5, 21], target: [-0.5, 0.4, 0] },
  front: { label: 'Frente', pos: [29, 2.2, 0.01], target: [0, 0.4, 0] },
  side: { label: 'Lado', pos: [0, 2.2, 31], target: [-0.5, 0.6, 0] },
  top: { label: 'Superior', pos: [0, 34, 0.01], target: [-0.5, 0, 0] },
  tail: { label: 'Cola', pos: [-28, 5.5, 11], target: [-8, 1.4, 0] },
};

function buildSweptWingMesh(side, material) {
  // side: +1 starboard (+Z), -1 port (-Z)
  const shape = new THREE.Shape();
  shape.moveTo(3.2, 0.9);
  shape.lineTo(-4.8, 14.0);
  shape.lineTo(-6.9, 14.0);
  shape.lineTo(-3.9, 0.9);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });

  const mesh = new THREE.Mesh(geom, material);
  // Rotate so shape X stays aircraft X, shape Y becomes +Z (or -Z)
  if (side === 1) {
    mesh.rotation.x = Math.PI / 2;
    mesh.rotation.y = 0.04; // slight dihedral
  } else {
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.y = -0.04;
  }
  mesh.position.y = -0.78;
  return mesh;
}

function buildTailFinMesh(material) {
  const shape = new THREE.Shape();
  shape.moveTo(-9.4, 1.35);
  shape.lineTo(-13.2, 6.2);
  shape.lineTo(-16.9, 6.2);
  shape.lineTo(-14.9, 1.0);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.z = -0.12;
  return mesh;
}

function buildHStabMesh(side, material) {
  const shape = new THREE.Shape();
  shape.moveTo(-13.4, 0.1);
  shape.lineTo(-16.0, 5.3);
  shape.lineTo(-17.4, 5.3);
  shape.lineTo(-16.4, 0.1);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  const mesh = new THREE.Mesh(geom, material);
  mesh.rotation.x = side === 1 ? Math.PI / 2 : -Math.PI / 2;
  mesh.position.y = 6.18;
  return mesh;
}

function createComponentGeometry(comp, material) {
  const group = new THREE.Group();
  const addPart = (geom, pos = [0, 0, 0], rot = [0, 0, 0], mat = material) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.userData.componentId = comp.id;
    group.add(m);
    return m;
  };

  switch (comp.shapeType) {
    case 'radar': {
      addPart(new THREE.CylinderGeometry(0.68, 0.68, 0.18, 24), [0, 0, 0], [0, 0, Math.PI / 2]);
      addPart(new THREE.BoxGeometry(0.42, 0.45, 0.45), [-0.35, -0.05, 0]);
      break;
    }
    case 'pitot': {
      [-1, 1].forEach((side) => {
        addPart(new THREE.CylinderGeometry(0.05, 0.07, 0.72, 12), [0.2, 0, side * 0.92], [0, 0, Math.PI / 2]);
        addPart(new THREE.BoxGeometry(0.26, 0.2, 0.08), [-0.3, 0.12, side * 1.05]);
      });
      addPart(new THREE.CylinderGeometry(0.04, 0.05, 0.4, 10), [0.1, -0.55, 0.35], [0, 0, Math.PI / 4]);
      break;
    }
    case 'cockpit-panel': {
      addPart(new THREE.BoxGeometry(0.32, 0.52, 1.8), [0, 0, 0]);
      addPart(new THREE.BoxGeometry(0.36, 0.3, 0.36), [0.05, 0.05, -0.52]);
      addPart(new THREE.BoxGeometry(0.36, 0.3, 0.36), [0.05, 0.05, 0.52]);
      break;
    }
    case 'pedestal': {
      addPart(new THREE.BoxGeometry(0.95, 0.38, 0.52), [0, -0.15, 0]);
      addPart(new THREE.BoxGeometry(0.28, 0.24, 1.45), [0.55, 0.45, 0]);
      break;
    }
    case 'overhead': {
      addPart(new THREE.BoxGeometry(1.15, 0.16, 0.85), [0, 0, 0], [0, 0, -0.18]);
      break;
    }
    case 'lru-box': {
      addPart(new THREE.BoxGeometry(0.88, 0.55, 0.52), [0, 0, 0]);
      addPart(new THREE.BoxGeometry(0.82, 0.48, 0.48), [0.95, 0, 0]);
      break;
    }
    case 'lru-rack': {
      addPart(new THREE.BoxGeometry(1.45, 0.72, 0.62), [0, 0, 0]);
      break;
    }
    case 'antennas': {
      addPart(new THREE.BoxGeometry(0.55, 0.48, 0.08), [1.8, 0, 0], [0, 0, -0.35]);
      addPart(new THREE.BoxGeometry(0.45, 0.42, 0.08), [-1.2, 0.02, 0], [0, 0, -0.3]);
      addPart(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 18), [0.4, -0.05, 0]);
      addPart(new THREE.BoxGeometry(0.6, 0.35, 0.1), [0.8, -3.55, 0], [0, 0, 0.25]);
      addPart(new THREE.BoxGeometry(0.5, 0.12, 0.4), [-2.5, -3.52, 0]);
      break;
    }
    case 'sensor': {
      addPart(new THREE.BoxGeometry(0.65, 0.42, 0.65), [0, 0, 0]);
      addPart(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 16), [-0.6, -0.1, 0.45], [Math.PI / 2, 0, 0]);
      addPart(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 16), [-0.6, -0.1, -0.45], [Math.PI / 2, 0, 0]);
      break;
    }
    case 'wing-pair': {
      [-1, 1].forEach((side) => {
        addPart(new THREE.BoxGeometry(1.1, 0.32, 2.2), [0, 0, side * 5.2], [0, side * -0.45, 0]);
        addPart(new THREE.BoxGeometry(0.9, 0.3, 1.8), [-1.8, 0, side * 9.8], [0, side * -0.45, 0]);
      });
      break;
    }
    case 'wingtip-pair': {
      [-1, 1].forEach((side) => {
        for (let k = 0; k < 4; k++) {
          addPart(
            new THREE.CylinderGeometry(0.04, 0.04, 0.68, 8),
            [-0.4 - k * 0.22, 0, side * (10.5 + k * 1.05)],
            [0, 0, Math.PI / 2]
          );
        }
      });
      break;
    }
    case 'engines-pair': {
      [-1, 1].forEach((side) => {
        addPart(
          new THREE.CylinderGeometry(0.76, 0.72, 3.6, 24),
          [0, 0, side * 2.55],
          [0, 0, Math.PI / 2]
        );
      });
      break;
    }
    case 'tail-box': {
      addPart(new THREE.BoxGeometry(0.95, 0.62, 0.78), [0, 0, -0.32]);
      addPart(new THREE.BoxGeometry(0.82, 0.56, 0.7), [0.1, 0, 0.48]);
      break;
    }
    case 'tail-antenna': {
      addPart(new THREE.ConeGeometry(0.42, 1.6, 18), [0, 0, 0], [0, 0, Math.PI / 2]);
      addPart(new THREE.BoxGeometry(0.55, 0.42, 0.45), [1.0, 0.15, 0]);
      break;
    }
    case 'tail-servos': {
      addPart(new THREE.BoxGeometry(1.4, 1.6, 0.42), [0, -0.5, 0], [0, 0, 0.55]);
      addPart(new THREE.BoxGeometry(1.2, 0.34, 3.6), [-1.6, 2.05, 0]);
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

export default function Aircraft3DViewer({ modules = [], onJumpToSlide, onClose }) {
  const mountRef = useRef(null);
  const sceneCtxRef = useRef(null);

  const [selectedId, setSelectedId] = useState('ee-dfgc');
  const [hoveredId, setHoveredId] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [shadingMode, setShadingMode] = useState('xray'); // 'solid' | 'xray' | 'wireframe'
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [showAirframe, setShowAirframe] = useState(true);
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
        const hay = `${s.title || ''} ${s.subtitle || ''} ${JSON.stringify(s.bullets || [])} ${JSON.stringify(
          s.cards || []
        )} ${JSON.stringify(s.steps || [])}`.toLowerCase();
        const kwHits = kws.reduce((acc, kw) => acc + (hay.includes(kw) ? 1 : 0), 0);
        const modBonus = mod.moduleId === selectedComp.ataModule ? 2 : 0;
        if (kwHits > 0) {
          pool.push({
            moduleId: mod.moduleId,
            moduleCode: mod.moduleCode,
            slideId: s.id,
            title: stripRichHtml(s.title || ''),
            slideNum: idx + 1,
            score: kwHits * 5 + modBonus,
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

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 300);
    camera.position.set(...CAMERA_PRESETS.persp.pos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 4;
    controls.maxDistance = 65;
    controls.target.set(...CAMERA_PRESETS.persp.target);
    controls.update();

    // Lighting (Blender studio rig)
    const hemi = new THREE.HemisphereLight('#DBEAFE', '#1E293B', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.45);
    keyLight.position.set(18, 26, 22);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#93C5FD', 0.65);
    fillLight.position.set(-22, 10, -18);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#60A5FA', 0.45);
    rimLight.position.set(-15, -8, 12);
    scene.add(rimLight);

    // Grid & Axes
    const grid = new THREE.GridHelper(56, 28, '#334155', '#1E293B');
    grid.position.y = -2.75;
    scene.add(grid);

    const axes = new THREE.AxesHelper(4.2);
    axes.position.set(0, -2.73, 0);
    scene.add(axes);

    // Airframe materials (stored so shadingMode updates cleanly)
    const skinMat = new THREE.MeshStandardMaterial({
      color: '#E2E8F0',
      metalness: 0.28,
      roughness: 0.42,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      metalness: 0.32,
      roughness: 0.46,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const accentStripeMat = new THREE.MeshStandardMaterial({
      color: '#0072CE',
      metalness: 0.2,
      roughness: 0.4,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const cockpitGlassMat = new THREE.MeshStandardMaterial({
      color: '#0F172A',
      metalness: 0.75,
      roughness: 0.15,
      transparent: true,
      opacity: 0.55,
    });
    const engineShellMat = new THREE.MeshStandardMaterial({
      color: '#94A3B8',
      metalness: 0.5,
      roughness: 0.35,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    const gearMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      metalness: 0.55,
      roughness: 0.5,
    });

    const airframeGroup = new THREE.Group();

    // Main fuselage barrel
    const cabin = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 19, 36), skinMat);
    cabin.rotation.z = Math.PI / 2;
    airframeGroup.add(cabin);

    // Aeropostal side cheatlines
    [-1, 1].forEach((side) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.22, 0.04), accentStripeMat);
      stripe.position.set(0, -0.05, side * 1.66);
      airframeGroup.add(stripe);
    });

    // Forward fuselage taper + Nose radome
    const fwdTaper = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.65, 4.2, 36), skinMat);
    fwdTaper.rotation.z = -Math.PI / 2;
    fwdTaper.position.set(11.6, -0.06, 0);
    airframeGroup.add(fwdTaper);

    const noseDome = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.12, 2.7, 32), skinMat);
    noseDome.rotation.z = -Math.PI / 2;
    noseDome.position.set(15.05, -0.14, 0);
    airframeGroup.add(noseDome);

    const radomeCap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), skinMat);
    radomeCap.position.set(16.4, -0.16, 0);
    airframeGroup.add(radomeCap);

    // Cockpit windshield band
    const glassBand = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.48, 1.1, 28, 1, false, -0.95, 1.9),
      cockpitGlassMat
    );
    glassBand.rotation.z = -Math.PI / 2;
    glassBand.rotation.x = Math.PI / 2;
    glassBand.position.set(12.2, 0.42, 0);
    airframeGroup.add(glassBand);

    // Aft fuselage taper + Tail cone
    const aftTaper = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 0.92, 4.4, 36), skinMat);
    aftTaper.rotation.z = -Math.PI / 2;
    aftTaper.position.set(-11.7, 0.08, 0);
    airframeGroup.add(aftTaper);

    const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.16, 2.5, 28), skinMat);
    tailCone.rotation.z = -Math.PI / 2;
    tailCone.position.set(-15.1, 0.14, 0);
    airframeGroup.add(tailCone);

    // Low swept wings + Wing-body fairing
    const bellyFairing = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.55, 3.4), wingMat);
    bellyFairing.position.set(-0.6, -1.52, 0);
    airframeGroup.add(bellyFairing);

    airframeGroup.add(buildSweptWingMesh(1, wingMat));
    airframeGroup.add(buildSweptWingMesh(-1, wingMat));

    // Iconic MD-80 T-Tail
    airframeGroup.add(buildTailFinMesh(wingMat));
    airframeGroup.add(buildHStabMesh(1, wingMat));
    airframeGroup.add(buildHStabMesh(-1, wingMat));

    // Twin rear fuselage engine nacelles + pylons
    [-1, 1].forEach((side) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 1.3), wingMat);
      pylon.position.set(-9.8, 0.55, side * 1.95);
      airframeGroup.add(pylon);

      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.7, 4.0, 28, 1, true),
        engineShellMat
      );
      nacelle.rotation.z = Math.PI / 2;
      nacelle.position.set(-9.8, 0.55, side * 2.55);
      airframeGroup.add(nacelle);
    });

    // Landing gear visual reference (Nose + MLG)
    const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.4, 12), gearMat);
    noseStrut.position.set(11.6, -2.0, 0);
    airframeGroup.add(noseStrut);
    [-0.18, 0.18].forEach((zOff) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 18), gearMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(11.6, -2.55, zOff);
      airframeGroup.add(wheel);
    });
    [-1, 1].forEach((side) => {
      const mlgStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.5, 12), gearMat);
      mlgStrut.position.set(-0.5, -1.88, side * 2.4);
      airframeGroup.add(mlgStrut);
      [-0.25, 0.25].forEach((zOff) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 18), gearMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(-0.5, -2.42, side * 2.4 + zOff);
        airframeGroup.add(wheel);
      });
    });

    scene.add(airframeGroup);

    // Interactive MD-80 Components Group
    const componentsGroup = new THREE.Group();
    const componentMap = new Map();

    for (const comp of MD80_COMPONENTS) {
      const mat = new THREE.MeshStandardMaterial({
        color: comp.color,
        emissive: comp.color,
        emissiveIntensity: 0.18,
        metalness: 0.35,
        roughness: 0.32,
      });
      const grp = createComponentGeometry(comp, mat);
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

    const ctx = {
      scene,
      camera,
      renderer,
      controls,
      grid,
      axes,
      airframeGroup,
      airframeMats: [skinMat, wingMat, accentStripeMat, engineShellMat],
      cockpitGlassMat,
      componentMap,
      selectionRing,
      animTargetPos: null,
      animTargetLook: null,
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

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (ctx.animTargetPos && ctx.animTargetLook) {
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
      if (selectionRing.visible) {
        selectionRing.rotation.z += 0.02;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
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
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneCtxRef.current = null;
    };
  }, []);

  // Sync visual states -> Three.js scene
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    ctx.airframeGroup.visible = showAirframe;
    ctx.grid.visible = showGrid;
    ctx.axes.visible = showAxes;
    ctx.controls.autoRotate = autoRotate;
    ctx.controls.autoRotateSpeed = 1.1;

    ctx.airframeMats.forEach((m) => {
      if (shadingMode === 'solid') {
        m.wireframe = false;
        m.transparent = false;
        m.opacity = 1;
        m.depthWrite = true;
      } else if (shadingMode === 'xray') {
        m.wireframe = false;
        m.transparent = true;
        m.opacity = 0.22;
        m.depthWrite = false;
      } else {
        m.wireframe = true;
        m.transparent = true;
        m.opacity = 0.36;
        m.depthWrite = false;
      }
      m.needsUpdate = true;
    });

    ctx.componentMap.forEach(({ comp, group, material }) => {
      group.visible = !hiddenZones.has(comp.zoneId);
      const isSel = comp.id === selectedId;
      const isHov = comp.id === hoveredId;
      material.wireframe = shadingMode === 'wireframe';
      material.emissiveIntensity = isSel ? 0.95 : isHov ? 0.55 : 0.16;
      const s = isSel ? 1.16 : isHov ? 1.07 : 1.0;
      group.scale.set(s, s, s);
    });

    if (selectedId && ctx.componentMap.has(selectedId)) {
      const { comp, group } = ctx.componentMap.get(selectedId);
      ctx.selectionRing.visible = group.visible;
      ctx.selectionRing.position.set(comp.pos[0], comp.pos[1] - 0.35, comp.pos[2]);
    } else {
      ctx.selectionRing.visible = false;
    }
  }, [
    shadingMode,
    showGrid,
    showAxes,
    autoRotate,
    showAirframe,
    hiddenZones,
    selectedId,
    hoveredId,
  ]);

  // Keyboard shortcuts (Esc to close, 1/3/7/0 views, Z xray)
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
  };

  const focusComponentIn3D = (comp) => {
    const ctx = sceneCtxRef.current;
    if (!ctx || !comp) return;
    setSelectedId(comp.id);
    if (hiddenZones.has(comp.zoneId)) {
      setHiddenZones((prev) => {
        const next = new Set(prev);
        next.delete(comp.zoneId);
        return next;
      });
    }
    ctx.animTargetPos = new THREE.Vector3(...comp.cameraPos);
    ctx.animTargetLook = new THREE.Vector3(...comp.cameraTarget);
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
          </div>
        </div>

        <button type="button" className="v3d-close-btn" onClick={onClose}>
          <X size={15} /> Volver al Editor (Esc)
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
        <div className="viewer3d-viewport" ref={mountRef}>
          {hoveredComp && (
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
            <span><strong>Tecla Z:</strong> Rayos X · <strong>1/3/7/0:</strong> Vistas</span>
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
