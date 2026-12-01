import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Lock, Maximize2, Sparkles, Unlock, ZoomIn, ZoomOut } from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { AppModuleId } from '../types/horizon';
import {
  evaluateSkillTreeNodes,
  SKILL_TREE_NODES,
  SkillTreeNodeDef,
} from '../lib/gamificationEngine';

interface SkillTreeCanvasProps {
  onNavigate: (tab: AppModuleId) => void;
}

interface PositionedNode extends SkillTreeNodeDef {
  x: number;
  y: number;
  state: 'locked' | 'available' | 'completed';
  masteryPercent: number;
}

const BRANCH_COLORS: Record<SkillTreeNodeDef['branch'], { primary: string; glow: string }> = {
  core: { primary: '#a78bfa', glow: 'rgba(167, 139, 250, 0.55)' },
  dsa: { primary: '#38bdf8', glow: 'rgba(56, 189, 248, 0.55)' },
  cyber: { primary: '#34d399', glow: 'rgba(52, 211, 153, 0.55)' },
  analytics: { primary: '#f59e0b', glow: 'rgba(245, 158, 11, 0.55)' },
  bca: { primary: '#e879f9', glow: 'rgba(232, 121, 249, 0.55)' },
};

export const SkillTreeCanvas: React.FC<SkillTreeCanvasProps> = ({ onNavigate }) => {
  const { topicMastery, metrics, preferences } = useHorizon();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('core_foundation');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const evaluated = useMemo(() => {
    const strongOrMasteredCount = topicMastery.filter(
      (m) => m.masteryLevel === 'strong' || m.masteryLevel === 'mastered'
    ).length;
    return evaluateSkillTreeNodes(topicMastery, {
      totalActivities: metrics.totalLearningActivities,
      revisionSessions: metrics.revisionSessions,
      strongOrMasteredCount,
    });
  }, [metrics.revisionSessions, metrics.totalLearningActivities, topicMastery]);

  const nodes = useMemo<PositionedNode[]>(() => {
    const evalMap = new Map(evaluated.map((e) => [e.id, e]));
    return SKILL_TREE_NODES.map((n) => {
      const ev = evalMap.get(n.id) || { state: 'locked' as const, masteryPercent: 0 };
      // World space coordinates centered around (0, 0)
      const x = (n.tier - 1.5) * 210;
      const y = n.lane * 84;
      return {
        ...n,
        x,
        y,
        state: ev.state,
        masteryPercent: ev.masteryPercent,
      };
    });
  }, [evaluated]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const selectedNode = nodeMap.get(selectedNodeId) || nodes[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startTime = performance.now();

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(300, Math.floor(rect.width * dpr));
      const targetH = Math.max(260, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = rect.width;
      const h = rect.height;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep cosmic 3D-styled backdrop gradient
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, w * 0.72);
      bg.addColorStop(0, 'rgba(30, 27, 75, 0.92)');
      bg.addColorStop(1, 'rgba(6, 9, 28, 0.98)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle starfield grid
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      for (let i = 0; i < 38; i++) {
        const sx = ((i * 197 + 41) % 997) / 997 * w;
        const sy = ((i * 313 + 79) % 991) / 991 * h;
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 3) * 0.45 + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.translate(w / 2 + pan.x, h / 2 + pan.y);
      ctx.scale(zoom, zoom);

      const elapsed = preferences.reducedMotion ? 0 : (now - startTime) * 0.001;

      // Draw curved 3D-depth neural edges
      for (const node of nodes) {
        for (const pid of node.parentIds) {
          const parent = nodeMap.get(pid);
          if (!parent) continue;

          const activeEdge = node.state !== 'locked' && parent.state !== 'locked';
          const palette = BRANCH_COLORS[node.branch];

          ctx.save();
          ctx.beginPath();
          const midX = (parent.x + node.x) / 2;
          ctx.moveTo(parent.x, parent.y);
          ctx.bezierCurveTo(midX, parent.y, midX, node.y, node.x, node.y);
          ctx.strokeStyle = activeEdge ? palette.primary : 'rgba(148, 163, 184, 0.22)';
          ctx.lineWidth = activeEdge ? 2.4 : 1.4;
          if (activeEdge) {
            ctx.shadowColor = palette.glow;
            ctx.shadowBlur = 10;
          }
          ctx.stroke();

          // Animated light pulse traveling along unlocked edges
          if (activeEdge && !preferences.reducedMotion) {
            const t = (elapsed * 0.45 + (node.tier * 0.22)) % 1;
            const omt = 1 - t;
            const px =
              omt * omt * omt * parent.x +
              3 * omt * omt * t * midX +
              3 * omt * t * t * midX +
              t * t * t * node.x;
            const py =
              omt * omt * omt * parent.y +
              3 * omt * omt * t * parent.y +
              3 * omt * t * t * node.y +
              t * t * t * node.y;
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath();
            ctx.arc(px, py, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Draw holographic nodes with 3D specular rim & mastery progress ring
      for (const node of nodes) {
        const palette = BRANCH_COLORS[node.branch];
        const isSelected = node.id === selectedNodeId;
        const isHovered = node.id === hoveredNodeId;
        const radius = node.id === 'core_foundation' || node.id === 'horizon_polymath' ? 24 : 19;

        ctx.save();
        // Outer glow halo
        if (node.state !== 'locked' || isSelected || isHovered) {
          ctx.shadowColor = node.state === 'completed' ? palette.primary : palette.glow;
          ctx.shadowBlur = isSelected ? 22 : isHovered ? 16 : 10;
        }

        // 3D sphere gradient
        const sphere = ctx.createRadialGradient(
          node.x - radius * 0.35,
          node.y - radius * 0.35,
          2,
          node.x,
          node.y,
          radius
        );
        if (node.state === 'completed') {
          sphere.addColorStop(0, '#ffffff');
          sphere.addColorStop(0.35, palette.primary);
          sphere.addColorStop(1, '#1e1b4b');
        } else if (node.state === 'available') {
          sphere.addColorStop(0, '#cbd5e1');
          sphere.addColorStop(0.45, '#312e81');
          sphere.addColorStop(1, '#0f172a');
        } else {
          sphere.addColorStop(0, '#475569');
          sphere.addColorStop(1, '#0f172a');
        }

        ctx.fillStyle = sphere;
        ctx.beginPath();
        ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
        ctx.fill();

        // Mastery progress arc
        if (node.masteryPercent > 0) {
          ctx.beginPath();
          ctx.arc(
            node.x,
            node.y,
            radius + 4,
            -Math.PI / 2,
            -Math.PI / 2 + (Math.PI * 2 * node.masteryPercent) / 100
          );
          ctx.strokeStyle = palette.primary;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        // Selection ring
        if (isSelected) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius + 8, 0, Math.PI * 2);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.restore();

        // Node label pill
        ctx.save();
        ctx.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = node.state === 'locked' ? 'rgba(148, 163, 184, 0.72)' : '#f8fafc';
        ctx.fillText(node.label, node.x, node.y + radius + 16);
        ctx.restore();
      }

      ctx.restore();

      if (!preferences.reducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [hoveredNodeId, nodeMap, nodes, pan.x, pan.y, preferences.reducedMotion, selectedNodeId, zoom]);

  const toWorldCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { wx: 0, wy: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = (sx - rect.width / 2 - pan.x) / zoom;
    const wy = (sy - rect.height / 2 - pan.y) / zoom;
    return { wx, wy };
  };

  const findHitNode = (wx: number, wy: number): PositionedNode | null => {
    for (const n of nodes) {
      const dx = wx - n.x;
      const dy = wy - n.y;
      if (dx * dx + dy * dy <= 28 * 28) return n;
    }
    return null;
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Canvas */}
        <div className="lg:col-span-8 glass-panel-elevated rounded-3xl overflow-hidden border border-cyan-400/30 relative">
          <div className="absolute top-3 left-4 z-10 flex items-center gap-2 pointer-events-none">
            <span className="px-3 py-1 rounded-full bg-[#0D1025]/85 border border-cyan-400/30 text-[11px] font-semibold text-cyan-300">
              Interactive Skill Tree · Drag to Pan · Click Node
            </span>
          </div>

          <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.75, +(z + 0.15).toFixed(2)))}
              aria-label="Zoom in skill tree"
              className="p-2 rounded-xl bg-[#0D1025]/85 border border-white/15 text-slate-200 hover:border-cyan-400 transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}
              aria-label="Zoom out skill tree"
              className="p-2 rounded-xl bg-[#0D1025]/85 border border-white/15 text-slate-200 hover:border-cyan-400 transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset skill tree camera"
              className="p-2 rounded-xl bg-[#0D1025]/85 border border-white/15 text-slate-200 hover:border-cyan-400 transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              const { wx, wy } = toWorldCoords(e.clientX, e.clientY);
              const hit = findHitNode(wx, wy);
              if (hit) {
                setSelectedNodeId(hit.id);
                return;
              }
              setDragging(true);
              dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
            }}
            onPointerMove={(e) => {
              if (dragging && dragStartRef.current) {
                setPan({
                  x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.x),
                  y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.y),
                });
                return;
              }
              const { wx, wy } = toWorldCoords(e.clientX, e.clientY);
              const hit = findHitNode(wx, wy);
              setHoveredNodeId(hit ? hit.id : null);
            }}
            onPointerUp={() => {
              setDragging(false);
              dragStartRef.current = null;
            }}
            onPointerLeave={() => {
              setDragging(false);
              dragStartRef.current = null;
              setHoveredNodeId(null);
            }}
            className={`w-full h-[420px] block touch-none ${
              hoveredNodeId ? 'cursor-pointer' : dragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          />
        </div>

        {/* Selected Node Details */}
        <div className="lg:col-span-4 glass-panel-elevated rounded-3xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full bg-violet-500/20 text-violet-600 dark:text-violet-200 text-[11px] font-semibold">
                {selectedNode.track}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${
                  selectedNode.state === 'completed'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : selectedNode.state === 'available'
                      ? 'bg-cyan-500/20 text-cyan-400'
                      : 'bg-slate-500/20 text-slate-400'
                }`}
              >
                {selectedNode.state === 'locked' ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                {selectedNode.state}
              </span>
            </div>

            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {selectedNode.label}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedNode.summary}
            </p>

            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Linked Topic Mastery</span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {selectedNode.masteryPercent}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-500"
                  style={{ width: `${selectedNode.masteryPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Reaches Completed state at ≥60% linked topic mastery.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate(selectedNode.targetModule)}
            className="w-full btn-cosmic-primary py-2.5 px-4 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Open {selectedNode.track} Workspace</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Accessible Keyboard Fallback Node List */}
      <div className="glass-panel rounded-3xl p-4 space-y-2">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Accessible Skill Tree Nodes (Keyboard &amp; Screen-Reader Navigation)
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelectedNodeId(node.id)}
              className={`p-2 rounded-xl border text-left transition-colors ${
                selectedNode.id === node.id
                  ? 'border-cyan-400 bg-cyan-500/15'
                  : 'glass-panel-subtle border-transparent hover:border-violet-400/40'
              }`}
            >
              <p className="text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                {node.label}
              </p>
              <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                {node.masteryPercent}% · {node.state}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
