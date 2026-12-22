import { useEffect, useRef, useState } from 'react';
import type { Memory } from '@aster/shared';
import {
  buildLayout,
  constellationPairs,
  formatStarDate,
  mulberry32,
  pickStar,
  projectStar,
  starColor,
  type Camera,
  type ProjectedStar,
  type StarNode
} from './engine';

export interface StarMapProps {
  memories: Memory[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onReady?: () => void;
  className?: string;
}

const HINT = '拖拽旋转星图 · 滚轮缩放 · 点击星点阅读记忆';

const CSS = `
.aster-map{position:relative;width:100%;height:100%;overflow:hidden;background:#05060c;touch-action:none;outline:none}
.aster-map canvas{display:block;width:100%;height:100%;cursor:grab}
.aster-map canvas:active{cursor:grabbing}
.aster-map__caption{position:absolute;left:50%;bottom:1.15rem;transform:translateX(-50%);
  font:11px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.14em;
  color:rgba(226,232,255,.5);background:rgba(8,10,20,.55);border:1px solid rgba(140,150,255,.14);
  padding:.35rem .9rem;border-radius:999px;backdrop-filter:blur(8px);white-space:nowrap;
  pointer-events:none;max-width:86vw;overflow:hidden;text-overflow:ellipsis}
.aster-map__empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;
  justify-content:center;gap:.6rem;pointer-events:none;text-align:center;padding:2rem}
.aster-map__empty strong{font-size:1.05rem;letter-spacing:.28em;color:rgba(233,236,255,.78);font-weight:500}
.aster-map__empty span{font-size:.8rem;color:rgba(200,208,240,.42);letter-spacing:.12em}
.aster-map__sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
@media (prefers-reduced-motion: reduce){.aster-map__caption{transition:none}}
`;

interface ViewState extends Camera {
  yaw: number;
  pitch: number;
  zoom: number;
}

export function StarMap({ memories, selectedId = null, onSelect, onReady, className = '' }: StarMapProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ memories, selectedId, onSelect, onReady });
  const nodesRef = useRef<StarNode[]>([]);
  const projectedRef = useRef<ProjectedStar[]>([]);
  const [caption, setCaption] = useState(HINT);
  const [announce, setAnnounce] = useState('');

  propsRef.current = { memories, selectedId, onSelect, onReady };

  useEffect(() => {
    nodesRef.current = buildLayout(memories);
  }, [memories]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const view: ViewState = { yaw: -0.65, pitch: 0.16, zoom: 1, width: 1, height: 1 };
    const pointer = { dragging: false, moved: 0, x: 0, y: 0, vx: 0, vy: 0, hoverId: null as string | null };
    const dust = Array.from({ length: 220 }, (() => {
      const random = mulberry32(20261222);
      return () => ({ x: random(), y: random(), depth: 0.15 + random() * 0.85, phase: random() * 6.28 });
    })());
    const reduceMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let frame = 0;
    let width = 1;
    let height = 1;
    let lastInteraction = 0;
    let disposed = false;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      view.width = width;
      view.height = height;
    };

    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    observer?.observe(wrap);
    resize();

    const paintNebula = () => {
      ctx.clearRect(0, 0, width, height);
      const base = ctx.createLinearGradient(0, 0, width, height);
      base.addColorStop(0, '#05060c');
      base.addColorStop(0.55, '#06070f');
      base.addColorStop(1, '#04040a');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, width, height);

      const blooms: Array<[number, number, number, string]> = [
        [width * 0.68, height * 0.32, Math.max(width, height) * 0.62, 'rgba(104,76,214,0.20)'],
        [width * 0.24, height * 0.72, Math.max(width, height) * 0.5, 'rgba(32,150,150,0.13)'],
        [width * 0.5, height * 0.12, Math.max(width, height) * 0.35, 'rgba(70,90,180,0.12)']
      ];
      for (const [cx, cy, r, color] of blooms) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }
    };

    const paintDust = (time: number) => {
      for (const speck of dust) {
        const drift = view.yaw * 0.03 * speck.depth;
        const sx = (((speck.x + drift) % 1) + 1) % 1 * width;
        const sy = speck.y * height;
        const twinkle = reduceMotion ? 0.8 : 0.55 + 0.45 * Math.sin(time * 0.0011 + speck.phase);
        ctx.globalAlpha = (0.08 + speck.depth * 0.32) * twinkle;
        ctx.fillStyle = '#dfe4ff';
        ctx.beginPath();
        ctx.arc(sx, sy, 0.4 + speck.depth * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const paintStars = (time: number) => {
      const camera = { yaw: view.yaw, pitch: view.pitch, zoom: view.zoom, width, height };
      const stars = nodesRef.current.map((node) => projectStar(node, camera));
      projectedRef.current = stars;
      const selected = propsRef.current.selectedId;

      for (const [a, b] of constellationPairs(stars)) {
        const active = selected && (a.node.id === selected || b.node.id === selected);
        ctx.strokeStyle = active ? 'rgba(180,196,255,0.5)' : 'rgba(150,166,230,0.14)';
        ctx.lineWidth = active ? 1.1 : 0.6;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }

      const ordered = [...stars].sort((a, b) => a.depth - b.depth);
      for (const star of ordered) {
        const { node, sx, sy, scale } = star;
        const color = starColor(node.mood);
        const twinkle = reduceMotion ? 1 : 0.86 + 0.14 * Math.sin(time * 0.0016 + node.phase);
        const radius = Math.max(0.9, node.size * scale * 0.95);
        const alpha = Math.min(1, 0.35 + scale * 0.62) * twinkle;
        const isFocus = node.id === propsRef.current.selectedId || node.id === pointer.hoverId;

        ctx.globalAlpha = alpha;
        ctx.shadowColor = color;
        ctx.shadowBlur = isFocus ? 26 : 14;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.globalAlpha = Math.min(1, alpha + 0.2);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.5, radius * 0.38), 0, Math.PI * 2);
        ctx.fill();

        if (node.id === propsRef.current.selectedId) {
          const pulse = reduceMotion ? 0 : Math.sin(time * 0.004) * 2;
          ctx.globalAlpha = 0.8;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.arc(sx, sy, radius + 7 + pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.globalAlpha = 1;
        if (isFocus) {
          const label = node.title.length > 18 ? `${node.title.slice(0, 18)}…` : node.title;
          const meta = formatStarDate(node.happenedAt);
          ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
          const textWidth = Math.max(ctx.measureText(label).width, ctx.measureText(meta).width);
          const boxW = textWidth + 22;
          const boxX = sx - boxW / 2;
          const boxY = sy - radius - 46;
          ctx.fillStyle = 'rgba(8,10,20,0.82)';
          ctx.strokeStyle = 'rgba(150,166,230,0.28)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxW, 38, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(240,242,255,0.95)';
          ctx.textAlign = 'center';
          ctx.fillText(label, sx, boxY + 16);
          ctx.fillStyle = 'rgba(190,200,240,0.55)';
          ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(meta, sx, boxY + 30);
          ctx.textAlign = 'left';
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = (time: number) => {
      if (disposed) return;
      frame = requestAnimationFrame(loop);
      const idle = time - lastInteraction > 3800;
      if (!pointer.dragging) {
        if (Math.abs(pointer.vx) > 0.00012 || Math.abs(pointer.vy) > 0.00012) {
          view.yaw += pointer.vx;
          view.pitch = Math.max(-1.05, Math.min(1.05, view.pitch + pointer.vy));
          pointer.vx *= 0.94;
          pointer.vy *= 0.94;
        } else if (idle && !reduceMotion) {
          view.yaw += 0.0011;
        }
      }
      paintNebula();
      paintDust(time);
      paintStars(time);
    };

    const toLocal = (event: PointerEvent | WheelEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { px: event.clientX - rect.left, py: event.clientY - rect.top };
    };

    const onPointerDown = (event: PointerEvent) => {
      canvas.setPointerCapture?.(event.pointerId);
      pointer.dragging = true;
      pointer.moved = 0;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.vx = 0;
      pointer.vy = 0;
      lastInteraction = performance.now();
    };

    const onPointerMove = (event: PointerEvent) => {
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      if (pointer.dragging) {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.moved += Math.abs(dx) + Math.abs(dy);
        view.yaw += dx * 0.006;
        view.pitch = Math.max(-1.05, Math.min(1.05, view.pitch + dy * 0.004));
        pointer.vx = dx * 0.0035;
        pointer.vy = dy * 0.0022;
        lastInteraction = performance.now();
        return;
      }
      const { px, py } = toLocal(event);
      const hit = pickStar(projectedRef.current, px, py);
      const hoverId = hit?.node.id ?? null;
      if (hoverId !== pointer.hoverId) {
        pointer.hoverId = hoverId;
        setCaption(hit ? `${hit.node.title} · ${formatStarDate(hit.node.happenedAt)}` : HINT);
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      const wasDragging = pointer.dragging;
      pointer.dragging = false;
      canvas.releasePointerCapture?.(event.pointerId);
      if (!wasDragging || pointer.moved > 6) return;
      const { px, py } = toLocal(event);
      const hit = pickStar(projectedRef.current, px, py, 26);
      if (hit) {
        setAnnounce(`已选星点：${hit.node.title}`);
        propsRef.current.onSelect?.(hit.node.id);
      }
    };

    const onPointerLeave = () => {
      pointer.dragging = false;
      pointer.hoverId = null;
      setCaption(HINT);
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      view.zoom = Math.max(0.62, Math.min(2.6, view.zoom * (1 - event.deltaY * 0.0012)));
      lastInteraction = performance.now();
    };

    const onDoubleClick = () => {
      view.yaw = -0.65;
      view.pitch = 0.16;
      view.zoom = 1;
      lastInteraction = performance.now();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') view.yaw -= 0.12;
      else if (event.key === 'ArrowRight') view.yaw += 0.12;
      else if (event.key === 'ArrowUp') view.pitch = Math.max(-1.05, view.pitch - 0.08);
      else if (event.key === 'ArrowDown') view.pitch = Math.min(1.05, view.pitch + 0.08);
      else if (event.key === '+' || event.key === '=') view.zoom = Math.min(2.6, view.zoom * 1.1);
      else if (event.key === '-') view.zoom = Math.max(0.62, view.zoom / 1.1);
      else return;
      event.preventDefault();
      lastInteraction = performance.now();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', onDoubleClick);
    canvas.addEventListener('keydown', onKeyDown);

    frame = requestAnimationFrame(loop);
    propsRef.current.onReady?.();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDoubleClick);
      canvas.removeEventListener('keydown', onKeyDown);
    };
    // 仅初始化一次，props 通过 propsRef 读取最新值
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={wrapRef} className={`aster-map ${className}`.trim()}>
      <style>{CSS}</style>
      <canvas ref={canvasRef} tabIndex={0} role="application" aria-label="记忆星图：可拖拽旋转、滚轮缩放、点击星点查看记忆" />
      {memories.length === 0 ? (
        <div className="aster-map__empty">
          <strong>这片星空仍然安静</strong>
          <span>写下第一条记忆，让第一颗星亮起</span>
        </div>
      ) : null}
      <div className="aster-map__caption">{caption}</div>
      <div className="aster-map__sr" aria-live="polite">{announce}</div>
    </div>
  );
}
