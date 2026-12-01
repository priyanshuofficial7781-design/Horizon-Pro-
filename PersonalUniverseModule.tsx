import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AnimatePresence, motion } from 'framer-motion';
import { HORIZON_EASE } from '../components/ui/HorizonMotion';
import {
  ArrowRight,
  BookMarked,
  Bot,
  ChevronDown,
  ChevronUp,
  Code2,
  FileUp,
  FolderGit2,
  Globe2,
  List,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AppModuleId } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { detectWebGlCapabilities, resolveRenderQuality } from '../lib/gpuCapabilities';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';
import { CODING_PROBLEMS_CATALOG } from '../data/codingProblems';
import { parseStudyFile } from '../lib/knowledgeParser';

interface PersonalUniverseModuleProps {
  onNavigate: (tab: AppModuleId) => void;
}

type UniverseKind = 'course' | 'project' | 'note' | 'skill' | 'coding' | 'flashcard' | 'goal';

interface UniverseNode {
  id: string;
  kind: UniverseKind;
  title: string;
  subtitle: string;
  detail: string;
  exactTags: string[];
  keywords: string[];
  targetTab: AppModuleId;
  color: string;
  position: [number, number, number];
}

interface UniverseLink {
  source: UniverseNode;
  target: UniverseNode;
  kind: 'Verified Link' | 'AI-Inferred Link';
  reason: string;
}

const KIND_META: Record<UniverseKind, { label: string; color: string }> = {
  course: { label: 'Course', color: '#38bdf8' },
  project: { label: 'Project', color: '#a855f7' },
  note: { label: 'Note', color: '#10b981' },
  skill: { label: 'Skill', color: '#f59e0b' },
  coding: { label: 'Coding', color: '#06b6d4' },
  flashcard: { label: 'Flashcard', color: '#ec4899' },
  goal: { label: 'Goal', color: '#84cc16' },
};

function spiralPosition(index: number, total: number, ringBase: number, yOffset: number): [number, number, number] {
  const angle = (index / Math.max(1, total)) * Math.PI * 2 + ringBase * 0.45;
  const radius = ringBase + (index % 2) * 1.4;
  return [
    Math.cos(angle) * radius,
    yOffset + Math.sin(index * 1.7) * 0.9,
    Math.sin(angle) * radius,
  ];
}

export const PersonalUniverseModule: React.FC<PersonalUniverseModuleProps> = ({ onNavigate }) => {
  const {
    courses,
    courseProgress,
    projects,
    notes,
    resumeProfile,
    careerMilestones,
    codingProgress,
    flashcards,
    generatedQuestionSets,
    goals,
    knowledgeDocs,
    addKnowledgeDoc,
    removeKnowledgeDoc,
    pushToast,
    preferences,
    aiDrawerOpen,
    setAiDrawerOpen,
    setAiHandoffQuestion,
  } = useHorizon();

  const mountRef = useRef<HTMLDivElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [filterKind, setFilterKind] = useState<UniverseKind | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const voice = useVoiceAssistant();
  const caps = useMemo(() => detectWebGlCapabilities(), []);
  const quality = useMemo(
    () => resolveRenderQuality(preferences.performanceMode, preferences.reducedMotion, caps),
    [caps, preferences.performanceMode, preferences.reducedMotion]
  );

  // Build real constellation nodes strictly from persisted Firestore records
  const allNodes = useMemo<UniverseNode[]>(() => {
    const list: UniverseNode[] = [];

    const activeCourseItems = [
      ...courses.map((c) => ({
        id: `course-${c.id}`,
        title: c.title,
        subtitle: `${c.category} · ${c.completedLectures}/${c.totalLectures} lectures`,
        detail: c.notes || `Status: ${c.status}`,
        exactTags: [c.category.toLowerCase()],
        keywords: [c.category.toLowerCase(), ...c.title.toLowerCase().split(/\s+/)],
        targetTab: 'planner' as AppModuleId,
      })),
      ...courseProgress
        .filter((cp) => cp.status !== 'not_started' || cp.completedLectures > 0)
        .map((cp) => ({
          id: `cp-${cp.id}`,
          title: cp.title,
          subtitle: `${cp.category} · ${cp.completedLectures}/${cp.totalLectures} lectures`,
          detail: cp.notes || `Status: ${cp.status}`,
          exactTags: [cp.category.toLowerCase(), cp.topicKey.toLowerCase()],
          keywords: [cp.category.toLowerCase(), ...cp.title.toLowerCase().split(/\s+/)],
          targetTab: (cp.topicKey.startsWith('cyber')
            ? 'cybersecurity'
            : cp.topicKey.startsWith('da') || cp.topicKey.startsWith('analytics')
              ? 'analytics_center'
              : 'smart_practice') as AppModuleId,
        })),
    ].slice(0, 12);

    activeCourseItems.forEach((c, idx) => {
      list.push({
        ...c,
        kind: 'course',
        color: KIND_META.course.color,
        position: spiralPosition(idx, activeCourseItems.length, 4.0, 1.2),
      });
    });

    projects.slice(0, 10).forEach((p, idx) => {
      list.push({
        id: `proj-${p.id}`,
        kind: 'project',
        title: p.title,
        subtitle: `${p.category} · ${p.status.replace('_', ' ')}`,
        detail: p.description || p.techStack.join(', ') || 'Project milestone build',
        exactTags: [p.category.toLowerCase(), ...p.techStack.map((t) => t.toLowerCase())],
        keywords: [p.category.toLowerCase(), ...p.techStack.map((t) => t.toLowerCase()), ...p.title.toLowerCase().split(/\s+/)],
        targetTab: 'projects',
        color: KIND_META.project.color,
        position: spiralPosition(idx, Math.min(projects.length, 10), 6.2, -0.5),
      });
    });

    notes.slice(0, 12).forEach((n, idx) => {
      list.push({
        id: `note-${n.id}`,
        kind: 'note',
        title: n.title,
        subtitle: `${n.category} · Revised ${n.revisionCount}x`,
        detail: n.content,
        exactTags: [n.category.toLowerCase()],
        keywords: [n.category.toLowerCase(), ...n.title.toLowerCase().split(/\s+/)],
        targetTab: 'notes',
        color: KIND_META.note.color,
        position: spiralPosition(idx, Math.min(notes.length, 12), 8.2, 0.5),
      });
    });

    const skillsList = Array.from(
      new Set([
        ...(resumeProfile?.skills || []),
        ...careerMilestones.filter((m) => m.category === 'skill').map((m) => m.title),
      ])
    ).slice(0, 12);

    skillsList.forEach((sk, idx) => {
      list.push({
        id: `skill-${idx}-${sk}`,
        kind: 'skill',
        title: sk,
        subtitle: 'Acquired Skill',
        detail: `Verified skill in your Career Profile: ${sk}`,
        exactTags: [sk.toLowerCase()],
        keywords: sk.toLowerCase().split(/\s+/),
        targetTab: 'career',
        color: KIND_META.skill.color,
        position: spiralPosition(idx, skillsList.length, 10.2, -1.1),
      });
    });

    codingProgress.slice(0, 12).forEach((cp, idx) => {
      const prob = CODING_PROBLEMS_CATALOG.find((p) => p.id === cp.problemId);
      const title = prob?.title || cp.problemId;
      const topic = prob?.topic || 'Coding';
      list.push({
        id: `coding-${cp.id}`,
        kind: 'coding',
        title,
        subtitle: `${cp.lastLanguage.toUpperCase()} · ${cp.status}`,
        detail: `${topic} · ${cp.attemptsCount} submission(s)`,
        exactTags: [topic.toLowerCase(), cp.lastLanguage.toLowerCase()],
        keywords: [topic.toLowerCase(), cp.lastLanguage.toLowerCase(), ...title.toLowerCase().split(/\s+/)],
        targetTab: 'dsa',
        color: KIND_META.coding.color,
        position: spiralPosition(idx, Math.min(codingProgress.length, 12), 12.0, 0.9),
      });
    });

    const deckMap = new Map<string, { subject: string; topic: string; count: number }>();
    flashcards.forEach((f) => {
      const cur = deckMap.get(f.deckTitle);
      if (cur) cur.count += 1;
      else deckMap.set(f.deckTitle, { subject: f.subject, topic: f.topic, count: 1 });
    });
    const decks = Array.from(deckMap.entries()).slice(0, 10);
    decks.forEach(([deckTitle, info], idx) => {
      list.push({
        id: `fc-${deckTitle}`,
        kind: 'flashcard',
        title: deckTitle,
        subtitle: `${info.subject} · ${info.count} card(s)`,
        detail: `Flashcard deck covering ${info.topic} (${info.subject}).`,
        exactTags: [info.subject.toLowerCase(), info.topic.toLowerCase()],
        keywords: [info.subject.toLowerCase(), info.topic.toLowerCase(), ...deckTitle.toLowerCase().split(/\s+/)],
        targetTab: 'notes',
        color: KIND_META.flashcard.color,
        position: spiralPosition(idx, decks.length, 13.6, -0.7),
      });
    });

    generatedQuestionSets.slice(0, 4).forEach((qs, idx) => {
      list.push({
        id: `qset-${qs.id}`,
        kind: 'flashcard',
        title: qs.title,
        subtitle: `Practice Set · ${qs.subject}`,
        detail: `${qs.questionsCount} questions (${qs.difficulty}) on ${qs.topic}`,
        exactTags: [qs.subject.toLowerCase(), qs.topic.toLowerCase()],
        keywords: [qs.subject.toLowerCase(), qs.topic.toLowerCase(), ...qs.title.toLowerCase().split(/\s+/)],
        targetTab: 'smart_practice',
        color: KIND_META.flashcard.color,
        position: spiralPosition(idx, Math.min(generatedQuestionSets.length, 4), 14.4, 1.3),
      });
    });

    goals.slice(0, 8).forEach((g, idx) => {
      list.push({
        id: `goal-${g.id}`,
        kind: 'goal',
        title: g.title,
        subtitle: `${g.category} · ${g.currentValue}/${g.targetValue} ${g.unit}`,
        detail: g.notes || `Status: ${g.status}${g.targetDate ? ` · Target ${g.targetDate}` : ''}`,
        exactTags: [g.category.toLowerCase()],
        keywords: [g.category.toLowerCase(), ...g.title.toLowerCase().split(/\s+/)],
        targetTab: 'planner',
        color: KIND_META.goal.color,
        position: spiralPosition(idx, Math.min(goals.length, 8), 15.6, 0.2),
      });
    });

    return list;
  }, [
    careerMilestones,
    codingProgress,
    courseProgress,
    courses,
    flashcards,
    generatedQuestionSets,
    goals,
    notes,
    projects,
    resumeProfile?.skills,
  ]);

  const visibleNodes = useMemo(
    () => (filterKind === 'all' ? allNodes : allNodes.filter((n) => n.kind === filterKind)),
    [allNodes, filterKind]
  );

  const connections = useMemo<UniverseLink[]>(() => {
    const pairs: UniverseLink[] = [];
    for (let i = 0; i < visibleNodes.length; i++) {
      for (let j = i + 1; j < visibleNodes.length; j++) {
        const a = visibleNodes[i];
        const b = visibleNodes[j];
        if (a.kind === b.kind) continue;

        const exactMatch = a.exactTags.find((tag) => tag.length > 1 && b.exactTags.includes(tag));
        if (exactMatch) {
          pairs.push({
            source: a,
            target: b,
            kind: 'Verified Link',
            reason: `Shared subject/tag: ${exactMatch}`,
          });
          if (pairs.length >= 55) return pairs;
          continue;
        }

        const inferredMatch = a.keywords.find(
          (k) => k.length > 2 && b.keywords.some((bk) => bk.includes(k) || k.includes(bk))
        );
        if (inferredMatch) {
          pairs.push({
            source: a,
            target: b,
            kind: 'AI-Inferred Link',
            reason: `Topic keyword overlap: ${inferredMatch}`,
          });
          if (pairs.length >= 55) return pairs;
        }
      }
    }
    return pairs;
  }, [visibleNodes]);

  const selectedNode = useMemo(
    () => visibleNodes.find((n) => n.id === selectedId) || null,
    [selectedId, visibleNodes]
  );

  const selectedNodeLinks = useMemo(() => {
    if (!selectedNode) return [];
    return connections
      .filter((l) => l.source.id === selectedNode.id || l.target.id === selectedNode.id)
      .map((l) => ({
        other: l.source.id === selectedNode.id ? l.target : l.source,
        kind: l.kind,
        reason: l.reason,
      }))
      .slice(0, 6);
  }, [connections, selectedNode]);

  const handleUploadUniverseDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingDoc(true);
    const res = await parseStudyFile(file);
    setUploadingDoc(false);
    if (res.error) {
      pushToast(res.error, 'error');
      return;
    }
    if (res.doc) {
      addKnowledgeDoc(res.doc);
      pushToast(`Indexed "${res.doc.name}" in Document Intelligence.`, 'success');
    }
  };

  const nodesRef = useRef(visibleNodes);
  const linksRef = useRef(connections);
  const selectedRef = useRef(selectedId);
  const pausedRef = useRef(aiDrawerOpen);
  const resetCountRef = useRef(0);

  nodesRef.current = visibleNodes;
  linksRef.current = connections;
  selectedRef.current = selectedId;
  pausedRef.current = aiDrawerOpen;

  useEffect(() => {
    const container = mountRef.current;
    if (!container || allNodes.length === 0 || viewMode !== '3d' || !quality.useWebGl) return;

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
    scene.fog = new THREE.FogExp2('#040717', 0.018);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);
    camera.position.set(0, 9.5, 20);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.5;
    controls.maxDistance = 36;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    scene.add(new THREE.AmbientLight('#818cf8', 0.55));
    const coreLight = new THREE.PointLight('#38bdf8', 4.2, 48);
    coreLight.position.set(0, 2, 0);
    scene.add(coreLight);

    // Subtle cosmic particle backdrop
    const starPositions = new Float32Array(quality.starCount * 3);
    for (let i = 0; i < quality.starCount; i++) {
      const r = 22 + Math.random() * 40;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi) * 0.7;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: '#a5b4fc', size: 0.13, transparent: true, opacity: 0.7 });
    scene.add(new THREE.Points(starGeo, starMat));

    // Shared geometries by kind
    const courseGeo = new THREE.OctahedronGeometry(0.46, 0);
    const projectGeo = new THREE.IcosahedronGeometry(0.48, 0);
    const noteGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
    const skillGeo = new THREE.SphereGeometry(0.4, 20, 20);
    const codingGeo = new THREE.TetrahedronGeometry(0.48, 0);
    const flashcardGeo = new THREE.TorusGeometry(0.34, 0.13, 12, 24);
    const goalGeo = new THREE.ConeGeometry(0.42, 0.72, 16);

    const nodeMeshes: { id: string; mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; baseY: number }[] = [];

    nodesRef.current.forEach((n) => {
      const geo =
        n.kind === 'course'
          ? courseGeo
          : n.kind === 'project'
            ? projectGeo
            : n.kind === 'note'
              ? noteGeo
              : n.kind === 'coding'
                ? codingGeo
                : n.kind === 'flashcard'
                  ? flashcardGeo
                  : n.kind === 'goal'
                    ? goalGeo
                    : skillGeo;

      const mat = new THREE.MeshPhysicalMaterial({
        color: n.color,
        emissive: new THREE.Color(n.color),
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.42,
        clearcoat: 0.85,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...n.position);
      mesh.userData.nodeId = n.id;
      scene.add(mesh);
      nodeMeshes.push({ id: n.id, mesh, mat, baseY: n.position[1] });
    });

    // Connection filaments (Verified = Cyan, AI-Inferred = Violet)
    const verifiedVerts: number[] = [];
    const inferredVerts: number[] = [];
    linksRef.current.forEach((link) => {
      if (link.kind === 'Verified Link') {
        verifiedVerts.push(...link.source.position, ...link.target.position);
      } else {
        inferredVerts.push(...link.source.position, ...link.target.position);
      }
    });
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(verifiedVerts, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.48 });
    scene.add(new THREE.LineSegments(lineGeo, lineMat));

    const inferredGeo = new THREE.BufferGeometry();
    inferredGeo.setAttribute('position', new THREE.Float32BufferAttribute(inferredVerts, 3));
    const inferredMat = new THREE.LineBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.28 });
    scene.add(new THREE.LineSegments(inferredGeo, inferredMat));

    // Raycasting click vs drag
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodeMeshes.map((nm) => nm.mesh), false);
      if (hits.length > 0) {
        const id = hits[0].object.userData.nodeId as string | undefined;
        if (id) setSelectedId(id);
      }
    };
    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodeMeshes.map((nm) => nm.mesh), false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointermove', onMove);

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

    const _target = new THREE.Vector3();
    const _origin = new THREE.Vector3(0, 0, 0);
    const _defaultCam = new THREE.Vector3(0, 9.5, 20);
    let lastTime = performance.now();
    let elapsed = 0;
    let lastReset = resetCountRef.current;

    const animate = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!pausedRef.current && !document.hidden) {
        const motionFactor = quality.reducedMotion ? 0.15 : 1.0;
        elapsed += dt * motionFactor;

        if (resetCountRef.current !== lastReset) {
          lastReset = resetCountRef.current;
          controls.target.copy(_origin);
          camera.position.copy(_defaultCam);
        }

        nodeMeshes.forEach((nm, idx) => {
          const isSel = selectedRef.current === nm.id;
          nm.mesh.rotation.y += dt * (isSel ? 1.2 : 0.4) * motionFactor;
          nm.mesh.position.y = nm.baseY + Math.sin(elapsed * 1.4 + idx) * 0.12 * motionFactor;
          nm.mat.emissiveIntensity = isSel ? 1.05 : 0.45;
        });

        const selectedObj = selectedRef.current
          ? nodeMeshes.find((nm) => nm.id === selectedRef.current)
          : null;
        if (selectedObj) {
          _target.copy(selectedObj.mesh.position);
          controls.target.lerp(_target, Math.min(1, dt * 4.5));
        } else {
          controls.target.lerp(_origin, Math.min(1, dt * 3.5));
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
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      controls.dispose();
      starGeo.dispose();
      starMat.dispose();
      courseGeo.dispose();
      projectGeo.dispose();
      noteGeo.dispose();
      skillGeo.dispose();
      codingGeo.dispose();
      flashcardGeo.dispose();
      goalGeo.dispose();
      lineGeo.dispose();
      lineMat.dispose();
      inferredGeo.dispose();
      inferredMat.dispose();
      nodeMeshes.forEach((nm) => nm.mat.dispose());
      envTarget.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [
    allNodes.length,
    connections,
    filterKind,
    quality.antialias,
    quality.dpr,
    quality.isSoftwareGl,
    quality.reducedMotion,
    quality.starCount,
    quality.useWebGl,
    viewMode,
    visibleNodes,
  ]);

  if (allNodes.length === 0) {
    return (
      <div className="glass-panel glass-panel-glow rounded-3xl p-8 sm:p-12 text-center space-y-6 max-w-3xl mx-auto">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white flex items-center justify-center shadow-xl">
          <Globe2 className="w-8 h-8" />
        </div>
        <div className="space-y-2 max-w-lg mx-auto">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Your Personal Universe Awaits
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            This 3D constellation maps only your genuine saved Courses, Projects, Notes, Skills, Flashcards, and Goals. Add your first item below to light up your first star.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 max-w-2xl mx-auto pt-2">
          <button
            type="button"
            onClick={() => onNavigate('smart_practice')}
            className="p-4 rounded-2xl glass-panel-subtle hover:border-cyan-400/60 text-left space-y-1 transition-colors"
          >
            <BookMarked className="w-5 h-5 text-cyan-400" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Practice Topics</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Smart Practice</p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dsa')}
            className="p-4 rounded-2xl glass-panel-subtle hover:border-cyan-400/60 text-left space-y-1 transition-colors"
          >
            <Code2 className="w-5 h-5 text-cyan-400" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Solve DSA</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">DSA &amp; Coding</p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="p-4 rounded-2xl glass-panel-subtle hover:border-violet-400/60 text-left space-y-1 transition-colors"
          >
            <FolderGit2 className="w-5 h-5 text-violet-400" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Create Project</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Project Studio</p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('notes')}
            className="p-4 rounded-2xl glass-panel-subtle hover:border-emerald-400/60 text-left space-y-1 transition-colors"
          >
            <NotebookPen className="w-5 h-5 text-emerald-400" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Write a Note</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Notes &amp; Revision</p>
          </button>
        </div>
      </div>
    );
  }

  const show3dCanvas = viewMode === '3d' && quality.useWebGl && !contextLost;

  return (
    <div className="space-y-4">
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.txt,.md,.csv"
        onChange={handleUploadUniverseDoc}
        className="hidden"
      />

      {show3dCanvas ? (
        <div className="relative h-[calc(100vh-17.5rem)] min-h-[500px] rounded-3xl overflow-hidden border border-violet-400/30 bg-[#070817] shadow-2xl">
          <div ref={mountRef} className="w-full h-full" />

          {/* Top Bar */}
          <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
            <div className="pointer-events-auto rounded-2xl px-4 py-2.5 bg-[#0D1025]/92 border border-violet-400/30 text-white shadow-lg flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-fuchsia-500 to-cyan-500 flex items-center justify-center shrink-0">
                <Globe2 className="w-4 h-4" />
              </div>
              <div>
                <h1 className="font-display text-sm sm:text-base font-bold leading-tight">
                  Personal Universe
                </h1>
                <p className="text-[11px] text-slate-300">
                  {visibleNodes.length} live objects · {connections.length} links (Cyan Verified · Violet AI-Inferred)
                </p>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDocsOpen((d) => !d)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0D1025]/92 border border-violet-400/30 text-xs font-medium text-slate-100 hover:border-cyan-400 transition-colors"
              >
                <FileUp className="w-3.5 h-3.5 text-violet-300" />
                <span>Document Intel ({knowledgeDocs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0D1025]/92 border border-violet-400/30 text-xs font-medium text-slate-100 hover:border-cyan-400 transition-colors"
              >
                <List className="w-3.5 h-3.5 text-cyan-400" />
                <span>2D Constellation List</span>
              </button>
            </div>
          </div>

          {/* Document Intelligence Panel */}
          <AnimatePresence>
            {docsOpen && (
              <motion.div
                initial={{ opacity: 0, x: -16, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -16, scale: 0.97 }}
                transition={{ duration: 0.24, ease: HORIZON_EASE }}
                className="absolute top-20 left-4 w-80 max-w-[calc(100vw-2rem)] rounded-3xl bg-[#0D1025]/95 border border-violet-400/35 p-4 text-white shadow-2xl space-y-3 z-20"
              >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-cyan-300">Document Intelligence</span>
                <button
                  type="button"
                  onClick={() => setDocsOpen(false)}
                  aria-label="Close document panel"
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Upload PDF, Markdown, TXT, or CSV documents so HORIZON AI can cite exact excerpts alongside your knowledge graph.
              </p>
              <button
                type="button"
                disabled={uploadingDoc}
                onClick={() => docInputRef.current?.click()}
                className="w-full py-2 px-3 rounded-full btn-cosmic-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <FileUp className="w-3.5 h-3.5" />
                {uploadingDoc ? 'Extracting...' : 'Upload PDF / Note File'}
              </button>
              {knowledgeDocs.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {knowledgeDocs.map((docItem) => (
                    <div
                      key={docItem.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px]"
                    >
                      <span className="truncate">{docItem.name} ({docItem.sizeLabel})</span>
                      <button
                        type="button"
                        onClick={() => removeKnowledgeDoc(docItem.id)}
                        aria-label={`Remove ${docItem.name}`}
                        className="text-slate-400 hover:text-rose-400 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {knowledgeDocs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAiHandoffQuestion(
                      `Analyze my uploaded documents (${knowledgeDocs.map((d) => d.name).join(', ')}) and map their key concepts to my Personal Universe.`
                    );
                    setAiDrawerOpen(true);
                  }}
                  className="w-full py-1.5 px-3 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Bot className="w-3.5 h-3.5 text-cyan-300" />
                  Analyze Docs with AI
                </button>
              )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Selected Node Inspector */}
          <AnimatePresence>
            {selectedNode && (
              <motion.div
                key={selectedNode.id}
                initial={{ opacity: 0, x: 16, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 16, scale: 0.97 }}
                transition={{ duration: 0.24, ease: HORIZON_EASE }}
                className="absolute top-20 right-4 w-80 max-w-[calc(100vw-2rem)] rounded-3xl bg-[#0D1025]/95 border border-cyan-400/35 p-4 text-white shadow-2xl space-y-3 z-10"
              >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-cyan-300">
                    {KIND_META[selectedNode.kind].label}
                  </span>
                  <h2 className="font-display text-base font-bold mt-1.5">{selectedNode.title}</h2>
                  <p className="text-xs text-slate-300">{selectedNode.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    voice.stopSpeaking();
                    setSelectedId(null);
                  }}
                  aria-label="Close inspector"
                  className="p-1 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed line-clamp-4 whitespace-pre-wrap">
                {selectedNode.detail}
              </p>

              {selectedNodeLinks.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <p className="text-[11px] font-semibold text-slate-300">Connected Nodes</p>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {selectedNodeLinks.map((lnk) => (
                      <button
                        key={lnk.other.id}
                        type="button"
                        onClick={() => setSelectedId(lnk.other.id)}
                        className="w-full text-left px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] flex items-center justify-between gap-2"
                      >
                        <span className="truncate text-slate-100">{lnk.other.title}</span>
                        <span
                          className={`shrink-0 font-medium ${
                            lnk.kind === 'Verified Link' ? 'text-cyan-300' : 'text-fuchsia-300'
                          }`}
                          title={lnk.reason}
                        >
                          {lnk.kind === 'Verified Link' ? 'Verified' : 'AI-Inferred'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate(selectedNode.targetTab)}
                  className="flex-1 btn-cosmic-primary py-2 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <span>Open Module</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAiHandoffQuestion(
                      `Help me connect and advance my ${KIND_META[selectedNode.kind].label} "${selectedNode.title}": ${selectedNode.detail.slice(0, 180)}`
                    );
                    setAiDrawerOpen(true);
                  }}
                  className="py-2 px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium inline-flex items-center gap-1"
                >
                  <Bot className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Ask AI</span>
                </button>
                {selectedNode.kind === 'note' && voice.synthesisSupported && (
                  <button
                    type="button"
                    onClick={() =>
                      voice.isSpeaking
                        ? voice.stopSpeaking()
                        : voice.speak(`${selectedNode.title}. ${selectedNode.detail}`)
                    }
                    className="py-2 px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium inline-flex items-center gap-1"
                  >
                    {voice.isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-300" />}
                    <span>{voice.isSpeaking ? 'Stop' : 'Read'}</span>
                  </button>
                )}
              </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Collapsible Bottom Control Dock */}
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 max-w-[94%]">
            <div className="rounded-full bg-[#0D1025]/94 border border-violet-400/35 px-3 py-2 shadow-xl flex items-center gap-1.5 flex-wrap justify-center text-xs text-slate-100">
              <button
                type="button"
                onClick={() => setDockCollapsed((c) => !c)}
                className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 inline-flex items-center gap-1 font-medium"
              >
                {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>{dockCollapsed ? 'Filters' : 'Hide'}</span>
              </button>

              {!dockCollapsed && (
                <>
                  {(['all', 'course', 'project', 'note', 'skill', 'coding', 'flashcard', 'goal'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setFilterKind(k);
                        setSelectedId(null);
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] font-medium capitalize transition-colors ${
                        filterKind === k
                          ? 'bg-cyan-500 text-slate-950 font-semibold'
                          : 'bg-white/5 hover:bg-white/15 text-slate-200'
                      }`}
                    >
                      {k === 'all' ? `All (${allNodes.length})` : `${KIND_META[k].label}s`}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(null);
                      resetCountRef.current += 1;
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
        /* 2D Constellation Fallback */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                Personal Universe (2D Constellation)
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Your saved courses, projects, notes, and acquired skills connected in one view.
              </p>
            </div>
            {quality.useWebGl && !contextLost && (
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className="btn-cosmic-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold"
              >
                <Sparkles className="w-4 h-4" />
                <span>Switch to 3D Universe</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleNodes.map((n) => (
              <div key={n.id} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-white"
                    style={{ backgroundColor: n.color }}
                  >
                    {KIND_META[n.kind].label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate(n.targetTab)}
                    className="text-xs font-medium text-cyan-600 dark:text-cyan-300 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">{n.title}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{n.subtitle}</p>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-3">{n.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
