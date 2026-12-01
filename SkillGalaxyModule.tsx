import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AnimatePresence, motion } from 'framer-motion';
import { HORIZON_EASE } from '../components/ui/HorizonMotion';
import {
  ArrowRight,
  Bot,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  List,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { AppModuleId } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import {
  BCA_SEMESTERS,
  BCA_SEMESTER_SUBJECTS,
  CYBERSECURITY_TOPICS,
  DATA_ANALYTICS_TOPICS,
  DSA_ROADMAP_TOPICS,
  LEARNING_CATEGORIES,
  LEARNING_ROADMAP_TEMPLATES,
} from '../data/roadmaps';
import { detectWebGlCapabilities, resolveRenderQuality } from '../lib/gpuCapabilities';

interface SkillGalaxyModuleProps {
  onNavigate: (tab: AppModuleId) => void;
}

interface SkillPlanetData {
  id: AppModuleId;
  name: string;
  subtitle: string;
  progress: number;
  orbitRadius: number;
  planetRadius: number;
  baseAngle: number;
  colorHex: string;
  moons: { label: string; done: boolean }[];
}

export const SkillGalaxyModule: React.FC<SkillGalaxyModuleProps> = ({ onNavigate }) => {
  const {
    metrics,
    preferences,
    courseProgress,
    dsaProblems,
    cyberProgress,
    analyticsProgress,
    careerMilestones,
    aiDrawerOpen,
    highlightedSkillTrack,
    setHighlightedSkillTrack,
    setAiDrawerOpen,
    setAiHandoffQuestion,
  } = useHorizon();

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [selectedTrackId, setSelectedTrackId] = useState<AppModuleId | null>(null);
  const [showOrbits, setShowOrbits] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const caps = useMemo(() => detectWebGlCapabilities(), []);
  const quality = useMemo(
    () => resolveRenderQuality(preferences.performanceMode, preferences.reducedMotion, caps),
    [caps, preferences.performanceMode, preferences.reducedMotion]
  );

  const planets = useMemo<SkillPlanetData[]>(() => {
    const bcaTotal = BCA_SEMESTER_SUBJECTS.reduce((s, b) => s + b.totalLectures, 0);
    const bcaDone = BCA_SEMESTER_SUBJECTS.reduce(
      (s, b) => s + (courseProgress.find((cp) => cp.topicKey === b.topicKey)?.completedLectures ?? 0),
      0
    );
    const bcaPct = bcaTotal > 0 ? Math.min(100, Math.round((bcaDone / bcaTotal) * 100)) : 0;

    return [
      {
        id: 'learning',
        name: 'Learning Center',
        subtitle: `${metrics.completedLectures} lectures completed`,
        progress: metrics.courseProgressPercent,
        orbitRadius: 4.5,
        planetRadius: 0.62,
        baseAngle: 0.4,
        colorHex: '#8b5cf6',
        moons: LEARNING_CATEGORIES.slice(0, 6).map((cat) => {
          const catTopics = LEARNING_ROADMAP_TEMPLATES.filter((t) => t.category === cat);
          const done = catTopics.some((t) =>
            courseProgress.some((cp) => cp.topicKey === t.topicKey && cp.status === 'completed')
          );
          return { label: cat, done };
        }),
      },
      {
        id: 'dsa',
        name: 'DSA & Coding',
        subtitle: `${metrics.dsaSolved} solved problems`,
        progress: metrics.dsaProgressPercent,
        orbitRadius: 6.4,
        planetRadius: 0.68,
        baseAngle: 1.45,
        colorHex: '#06b6d4',
        moons: DSA_ROADMAP_TOPICS.slice(0, 6).map((t) => ({
          label: t.topic,
          done: dsaProblems.some(
            (p) => p.status === 'solved' && p.topic.toLowerCase().includes(t.topic.toLowerCase().split(' ')[0])
          ),
        })),
      },
      {
        id: 'cybersecurity',
        name: 'Cybersecurity',
        subtitle: `${CYBERSECURITY_TOPICS.length} defensive topics`,
        progress: metrics.cyberProgressPercent,
        orbitRadius: 8.3,
        planetRadius: 0.56,
        baseAngle: 2.6,
        colorHex: '#6366f1',
        moons: CYBERSECURITY_TOPICS.slice(0, 6).map((t) => ({
          label: t.title,
          done: cyberProgress.some((cp) => cp.topicKey === t.topicKey && cp.status === 'completed'),
        })),
      },
      {
        id: 'analytics_center',
        name: 'Data Analytics',
        subtitle: `${DATA_ANALYTICS_TOPICS.length} analytics pillars`,
        progress: metrics.analyticsProgressPercent,
        orbitRadius: 10.1,
        planetRadius: 0.58,
        baseAngle: 3.7,
        colorHex: '#10b981',
        moons: DATA_ANALYTICS_TOPICS.map((t) => ({
          label: t.tool,
          done: analyticsProgress.some((ap) => ap.topicKey === t.topicKey && ap.status === 'completed'),
        })),
      },
      {
        id: 'bca_subjects',
        name: 'BCA Subjects',
        subtitle: '6 Academic Semesters',
        progress: bcaPct,
        orbitRadius: 11.9,
        planetRadius: 0.64,
        baseAngle: 4.85,
        colorHex: '#38bdf8',
        moons: BCA_SEMESTERS.map((sem) => {
          const subjects = BCA_SEMESTER_SUBJECTS.filter((s) => s.semester === sem);
          const done = subjects.some((s) =>
            courseProgress.some((cp) => cp.topicKey === s.topicKey && cp.status === 'completed')
          );
          return { label: sem, done };
        }),
      },
      {
        id: 'career',
        name: 'Career Center',
        subtitle: `${metrics.careerMilestonesCompleted} milestones done`,
        progress: metrics.careerProgressPercent,
        orbitRadius: 13.7,
        planetRadius: 0.6,
        baseAngle: 5.8,
        colorHex: '#f59e0b',
        moons: ['Roadmap', 'Skills', 'Portfolio', 'Interviews'].map((lbl) => ({
          label: lbl,
          done: careerMilestones.some(
            (m) => m.completed && m.category.toLowerCase().includes(lbl.toLowerCase().slice(0, 4))
          ),
        })),
      },
    ];
  }, [
    analyticsProgress,
    careerMilestones,
    courseProgress,
    cyberProgress,
    dsaProblems,
    metrics.analyticsProgressPercent,
    metrics.careerMilestonesCompleted,
    metrics.careerProgressPercent,
    metrics.completedLectures,
    metrics.courseProgressPercent,
    metrics.cyberProgressPercent,
    metrics.dsaProgressPercent,
    metrics.dsaSolved,
  ]);

  const selectedPlanet = useMemo(
    () => planets.find((p) => p.id === selectedTrackId) || null,
    [planets, selectedTrackId]
  );

  // Refs for syncing React props cleanly into Three.js animation loop
  const planetsRef = useRef(planets);
  const selectedRef = useRef(selectedTrackId);
  const showOrbitsRef = useRef(showOrbits);
  const autoRotateRef = useRef(autoRotate);
  const pausedRef = useRef(aiDrawerOpen);
  const highlightRef = useRef(highlightedSkillTrack);
  const resetSignalRef = useRef(0);

  planetsRef.current = planets;
  selectedRef.current = selectedTrackId;
  showOrbitsRef.current = showOrbits;
  autoRotateRef.current = autoRotate;
  pausedRef.current = aiDrawerOpen;
  highlightRef.current = highlightedSkillTrack;

  useEffect(() => {
    const container = mountRef.current;
    if (!container || viewMode !== '3d' || !quality.useWebGl) return;

    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: quality.antialias,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(420, container.clientHeight);
    renderer.setPixelRatio(quality.dpr);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040717');
    scene.fog = new THREE.FogExp2('#040717', 0.016);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 160);
    camera.position.set(0, 11.5, 22.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 5;
    controls.maxDistance = 38;
    controls.maxPolarAngle = Math.PI * 0.48;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const ambient = new THREE.AmbientLight('#8b9eff', 0.55);
    scene.add(ambient);

    const sunLight = new THREE.PointLight('#38bdf8', 5.5, 55, 1.4);
    sunLight.position.set(0, 0.5, 0);
    scene.add(sunLight);

    const rimDir = new THREE.DirectionalLight('#a78bfa', 1.2);
    rimDir.position.set(-10, 14, 10);
    scene.add(rimDir);

    // Background Starfield
    const starPositions = new Float32Array(quality.starCount * 3);
    for (let i = 0; i < quality.starCount; i++) {
      const r = 28 + Math.random() * 45;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi) * 0.65;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: '#c4b5fd', size: 0.14, transparent: true, opacity: 0.75 });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // Central Horizon Core Star
    const coreGeo = new THREE.SphereGeometry(1.45, 32, 32);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: '#6366f1',
      emissive: new THREE.Color('#4f46e5'),
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.35,
      clearcoat: 0.9,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    scene.add(coreMesh);

    const coreHaloGeo = new THREE.TorusGeometry(2.15, 0.03, 12, 80);
    const coreHaloMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55 });
    const coreHalo = new THREE.Mesh(coreHaloGeo, coreHaloMat);
    coreHalo.rotation.x = Math.PI * 0.42;
    scene.add(coreHalo);

    // Build Planet Groups & Orbits
    const planetMeshes: {
      id: AppModuleId;
      pivot: THREE.Group;
      mesh: THREE.Mesh;
      mat: THREE.MeshPhysicalMaterial;
      orbitRing: THREE.Mesh;
      orbitMat: THREE.MeshBasicMaterial;
      beaconRing: THREE.Mesh;
      moonGroup: THREE.Group;
      moonMats: THREE.MeshStandardMaterial[];
      orbitRadius: number;
      baseAngle: number;
    }[] = [];

    const sphereGeo = new THREE.SphereGeometry(1, 28, 28);
    const moonGeo = new THREE.SphereGeometry(0.14, 14, 14);
    const beaconGeo = new THREE.TorusGeometry(1.42, 0.045, 10, 48);

    planetsRef.current.forEach((p, idx) => {
      const dormant = p.progress === 0;
      const baseColor = new THREE.Color(p.colorHex);

      const orbitGeo = new THREE.RingGeometry(p.orbitRadius - 0.025, p.orbitRadius + 0.025, 96);
      const orbitMat = new THREE.MeshBasicMaterial({
        color: dormant ? '#475569' : baseColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: dormant ? 0.22 : 0.48 + (p.progress / 100) * 0.38,
      });
      const orbitRing = new THREE.Mesh(orbitGeo, orbitMat);
      orbitRing.rotation.x = -Math.PI / 2;
      scene.add(orbitRing);

      const pivot = new THREE.Group();
      scene.add(pivot);

      const mat = new THREE.MeshPhysicalMaterial({
        color: dormant ? '#64748b' : baseColor,
        emissive: baseColor,
        emissiveIntensity: dormant ? 0.14 : 0.3 + (p.progress / 100) * 0.85,
        roughness: dormant ? 0.55 : 0.22,
        metalness: 0.45,
        clearcoat: dormant ? 0.25 : 0.9,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.scale.setScalar(p.planetRadius);
      mesh.userData.trackId = p.id;
      pivot.add(mesh);

      const beaconMat = new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.85,
      });
      const beaconRing = new THREE.Mesh(beaconGeo, beaconMat);
      beaconRing.scale.setScalar(p.planetRadius);
      beaconRing.rotation.x = Math.PI * 0.38;
      beaconRing.visible = highlightRef.current === p.id;
      pivot.add(beaconRing);

      const moonGroup = new THREE.Group();
      pivot.add(moonGroup);
      const moonMats: THREE.MeshStandardMaterial[] = [];

      p.moons.forEach((m, mIdx) => {
        const mMat = new THREE.MeshStandardMaterial({
          color: m.done ? '#38bdf8' : '#64748b',
          emissive: new THREE.Color(m.done ? '#0284c7' : '#1e293b'),
          emissiveIntensity: m.done ? 0.75 : 0.15,
          roughness: 0.35,
          metalness: 0.4,
        });
        moonMats.push(mMat);
        const moonMesh = new THREE.Mesh(moonGeo, mMat);
        const mAngle = (mIdx / Math.max(1, p.moons.length)) * Math.PI * 2;
        const mDist = p.planetRadius + 0.52;
        moonMesh.position.set(Math.cos(mAngle) * mDist, Math.sin(mIdx) * 0.14, Math.sin(mAngle) * mDist);
        moonGroup.add(moonMesh);
      });

      const angle = p.baseAngle + idx * 0.05;
      pivot.position.set(Math.cos(angle) * p.orbitRadius, 0, Math.sin(angle) * p.orbitRadius);

      planetMeshes.push({
        id: p.id,
        pivot,
        mesh,
        mat,
        orbitRing,
        orbitMat,
        beaconRing,
        moonGroup,
        moonMats,
        orbitRadius: p.orbitRadius,
        baseAngle: p.baseAngle,
      });
    });

    // Pointer picking (distinguish click vs drag)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(planetMeshes.map((p) => p.mesh), false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.trackId as AppModuleId | undefined;
        if (hitId) setSelectedTrackId(hitId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(planetMeshes.map((p) => p.mesh), false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resizeObs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, Math.round(entry.contentRect.width));
        const h = Math.max(420, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObs.observe(container);

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    // Pre-allocated vectors for zero-GC animation loop
    const _targetCenter = new THREE.Vector3();
    const _defaultCenter = new THREE.Vector3(0, 0, 0);
    const _defaultCamPos = new THREE.Vector3(0, 11.5, 22.5);
    let lastTime = performance.now();
    let elapsed = 0;
    let lastResetSeen = resetSignalRef.current;

    const animate = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!pausedRef.current && !document.hidden) {
        const motionFactor = quality.reducedMotion ? 0.15 : 1.0;
        if (autoRotateRef.current && !selectedRef.current) {
          elapsed += dt * motionFactor;
        }

        if (resetSignalRef.current !== lastResetSeen) {
          lastResetSeen = resetSignalRef.current;
          controls.target.copy(_defaultCenter);
          camera.position.copy(_defaultCamPos);
        }

        coreMesh.rotation.y += dt * 0.25 * motionFactor;
        coreHalo.rotation.z += dt * 0.35 * motionFactor;

        planetMeshes.forEach((pm, idx) => {
          pm.orbitRing.visible = showOrbitsRef.current;
          pm.beaconRing.visible = highlightRef.current === pm.id || selectedRef.current === pm.id;
          pm.beaconRing.rotation.z += dt * 1.1 * motionFactor;

          const speed = 0.065 / (1 + idx * 0.22);
          const angle = pm.baseAngle + elapsed * speed;
          pm.pivot.position.x = Math.cos(angle) * pm.orbitRadius;
          pm.pivot.position.z = Math.sin(angle) * pm.orbitRadius;

          pm.mesh.rotation.y += dt * 0.35 * motionFactor;
          pm.moonGroup.rotation.y += dt * 0.45 * motionFactor;
        });

        const selectedObj = selectedRef.current
          ? planetMeshes.find((pm) => pm.id === selectedRef.current)
          : null;

        if (selectedObj) {
          _targetCenter.copy(selectedObj.pivot.position);
          controls.target.lerp(_targetCenter, Math.min(1, dt * 4.5));
        } else {
          controls.target.lerp(_defaultCenter, Math.min(1, dt * 3.5));
        }

        controls.update();
        renderer.render(scene, camera);
      }

      if (quality.isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) {
            gl.flush();
            gl.deleteSync(sync);
          }
        }
        timeoutId = window.setTimeout(() => {
          if (!disposed) rafId = window.requestAnimationFrame(animate);
        }, 80);
      } else {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      controls.dispose();
      starGeo.dispose();
      starMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      coreHaloGeo.dispose();
      coreHaloMat.dispose();
      sphereGeo.dispose();
      moonGeo.dispose();
      beaconGeo.dispose();
      planetMeshes.forEach((pm) => {
        pm.orbitRing.geometry.dispose();
        pm.orbitMat.dispose();
        pm.mat.dispose();
        (pm.beaconRing.material as THREE.Material).dispose();
        pm.moonMats.forEach((m) => m.dispose());
      });
      envTarget.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [quality.antialias, quality.dpr, quality.isSoftwareGl, quality.reducedMotion, quality.starCount, quality.useWebGl, viewMode]);

  const show3dCanvas = viewMode === '3d' && quality.useWebGl && !contextLost;

  return (
    <div className="space-y-4">
      {show3dCanvas ? (
        <div className="relative h-[calc(100vh-13.5rem)] min-h-[540px] rounded-3xl overflow-hidden border border-violet-400/30 bg-[#070817] shadow-2xl">
          {/* Isolated WebGL Mount — NO backdrop-blur on floating overlays */}
          <div ref={mountRef} className="w-full h-full" />

          {/* Top-Left Minimal Corner Title + Mode Switch */}
          <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
            <div className="pointer-events-auto rounded-2xl px-4 py-2.5 bg-[#0D1025]/92 border border-violet-400/30 text-white shadow-lg flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center shrink-0">
                <Orbit className="w-4 h-4" />
              </div>
              <div>
                <h1 className="font-display text-sm sm:text-base font-bold leading-tight">
                  Skill Galaxy
                </h1>
                <p className="text-[11px] text-slate-300">
                  Drag to orbit · Click any track planet to inspect
                </p>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              {highlightedSkillTrack && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTrackId(highlightedSkillTrack as AppModuleId);
                    setHighlightedSkillTrack(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-cyan-600 text-white text-xs font-semibold shadow-lg"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Recommended Track</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0D1025]/92 border border-violet-400/30 text-xs font-medium text-slate-100 hover:border-cyan-400 transition-colors"
              >
                <List className="w-3.5 h-3.5 text-cyan-400" />
                <span>2D Orbit List</span>
              </button>
            </div>
          </div>

          {/* Selected Planet Inspector Card */}
          <AnimatePresence>
            {selectedPlanet && (
              <motion.div
                key={selectedPlanet.id}
                initial={{ opacity: 0, x: 18, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 18, scale: 0.97 }}
                transition={{ duration: 0.24, ease: HORIZON_EASE }}
                className="absolute top-20 right-4 w-80 max-w-[calc(100vw-2rem)] rounded-3xl bg-[#0D1025]/95 border border-cyan-400/35 p-4 text-white shadow-2xl space-y-3"
              >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full mr-2"
                    style={{ backgroundColor: selectedPlanet.colorHex }}
                  />
                  <span className="font-display text-base font-bold">{selectedPlanet.name}</span>
                  <p className="text-xs text-slate-300 mt-0.5">{selectedPlanet.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTrackId(null)}
                  aria-label="Close planet inspector"
                  className="p-1 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Verified Completion</span>
                  <span className="font-mono-num font-bold text-cyan-300">{selectedPlanet.progress}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500"
                    style={{ width: `${selectedPlanet.progress}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Orbiting Topic Moons
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {selectedPlanet.moons.map((m) => (
                    <div
                      key={m.label}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] truncate border ${
                        m.done
                          ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {m.done ? '✓ ' : '○ '}
                      {m.label}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate(selectedPlanet.id)}
                  className="flex-1 btn-cosmic-primary py-2 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <span>Open Module</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAiHandoffQuestion(
                      `Create a focused next-step study plan for ${selectedPlanet.name} (currently at ${selectedPlanet.progress}% progress).`
                    );
                    setAiDrawerOpen(true);
                  }}
                  className="py-2 px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium inline-flex items-center gap-1"
                >
                  <Bot className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Ask AI</span>
                </button>
              </div>
            </motion.div>
            )}
          </AnimatePresence>

          {/* Collapsible Bottom Control Dock (bottom: 20px, NO backdrop-blur) */}
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 max-w-[94%]">
            <div className="rounded-full bg-[#0D1025]/94 border border-violet-400/35 px-3 py-2 shadow-xl flex items-center gap-2 flex-wrap justify-center text-xs text-slate-100">
              <button
                type="button"
                onClick={() => setDockCollapsed((c) => !c)}
                className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 inline-flex items-center gap-1 font-medium"
              >
                {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>{dockCollapsed ? 'Controls' : 'Hide'}</span>
              </button>

              {!dockCollapsed && (
                <>
                  {planets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedTrackId(p.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                        selectedTrackId === p.id
                          ? 'bg-cyan-500 text-slate-950 font-semibold'
                          : 'bg-white/5 hover:bg-white/15 text-slate-200'
                      }`}
                    >
                      {p.name.split(' ')[0]} ({p.progress}%)
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setShowOrbits((o) => !o)}
                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/15"
                    title={showOrbits ? 'Hide orbit rings' : 'Show orbit rings'}
                  >
                    {showOrbits ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setAutoRotate((r) => !r)}
                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/15"
                    title={autoRotate ? 'Pause orbital motion' : 'Resume orbital motion'}
                  >
                    {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTrackId(null);
                      resetSignalRef.current += 1;
                    }}
                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/15"
                    title="Reset camera view"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Accessible 2D Orbit List Fallback */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                Skill Galaxy (2D Orbit View)
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                All six skill tracks driven by your real Firestore progress. Dormant tracks brighten as you learn.
              </p>
            </div>
            {quality.useWebGl && !contextLost && (
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className="btn-cosmic-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold"
              >
                <Orbit className="w-4 h-4" />
                <span>Switch to 3D Galaxy</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {planets.map((p) => (
              <div
                key={p.id}
                className={`glass-panel glass-panel-glow rounded-3xl p-5 space-y-4 ${
                  highlightedSkillTrack === p.id ? 'ring-2 ring-cyan-400' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {p.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{p.subtitle}</p>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-cyan-600 dark:text-cyan-300">
                    {p.progress}%
                  </span>
                </div>

                <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${p.progress}%`, backgroundColor: p.colorHex }}
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {p.moons.map((m) => (
                    <span
                      key={m.label}
                      className={`px-2.5 py-1 rounded-full text-[11px] border ${
                        m.done
                          ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-700 dark:text-cyan-200'
                          : 'glass-panel-subtle border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {m.label}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(p.id)}
                  className="btn-cosmic-primary w-full py-2 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <span>Open {p.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
