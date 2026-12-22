import type { Memory, Mood } from '@aster/shared';

/**
 * 星图引擎（纯计算层）
 * 与 React / Canvas 完全解耦，便于单元测试与将来替换渲染后端（WebGL / SVG / 原生端）。
 */

export interface StarNode {
  id: string;
  title: string;
  mood: Mood;
  happenedAt: string;
  /** 归一化坐标，x/y 在 [-1,1]，z 用于景深 */
  x: number;
  y: number;
  z: number;
  /** 视觉半径（px @ zoom=1） */
  size: number;
  /** 闪烁相位，制造错落的呼吸感 */
  phase: number;
}

export interface Camera {
  yaw: number;
  pitch: number;
  zoom: number;
  width: number;
  height: number;
}

export interface ProjectedStar {
  node: StarNode;
  sx: number;
  sy: number;
  /** 透视缩放系数，用于发光半径与透明度 */
  scale: number;
  depth: number;
}

const GOLDEN_ANGLE = 2.399963229728653;

/** FNV-1a：让同一段文本每次得到同一个随机种子。 */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** 可复现的伪随机数发生器（mulberry32）。 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 把记忆排布成一片「旋臂星云」：
 * 时间越近越靠近中心，越久远越飘向旋臂外缘；情绪决定纵向高度。
 */
export function buildLayout(memories: Memory[]): StarNode[] {
  const ordered = [...memories].sort((a, b) => a.happenedAt.localeCompare(b.happenedAt));
  const total = ordered.length;
  const newest = ordered[total - 1]?.happenedAt ?? '';
  const oldest = ordered[0]?.happenedAt ?? '';

  return ordered.map((memory, index) => {
    const random = mulberry32(hashString(memory.id));
    const progress = total <= 1 ? 0 : index / (total - 1);
    const recency = 1 - progress;

    // 旋臂半径：越新越靠内，叠加轻微抖动避免过于规整
    const radius = 0.16 + recency * 0.66 + (random() - 0.5) * 0.05;
    const angle = index * GOLDEN_ANGLE + random() * 0.35;

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    // 情绪 0..4 → 纵向 -0.55..0.55，叠加抖动
    const y = ((memory.mood - 2) / 2) * 0.5 + (random() - 0.5) * 0.18;

    const span = newest && oldest ? Date.parse(newest) - Date.parse(oldest) : 0;
    const freshness = span > 0 ? Math.min(1, Math.max(0, (Date.parse(memory.happenedAt) - Date.parse(oldest)) / span)) : 1;

    return {
      id: memory.id,
      title: memory.title,
      mood: memory.mood,
      happenedAt: memory.happenedAt,
      x,
      y,
      z,
      size: 2.2 + memory.mood * 0.55 + freshness * 1.6,
      phase: random() * Math.PI * 2
    };
  });
}

/** 三维旋转 + 透视投影。返回屏幕坐标（CSS 像素）与景深。 */
export function projectStar(node: StarNode, camera: Camera): ProjectedStar {
  const cosYaw = Math.cos(camera.yaw);
  const sinYaw = Math.sin(camera.yaw);
  const cosPitch = Math.cos(camera.pitch);
  const sinPitch = Math.sin(camera.pitch);

  // 绕 Y 轴
  const rx = node.x * cosYaw - node.z * sinYaw;
  const rz = node.x * sinYaw + node.z * cosYaw;
  // 绕 X 轴
  const ry = node.y * cosPitch - rz * sinPitch;
  const rz2 = node.y * sinPitch + rz * cosPitch;

  const perspective = 1.9 / (1.9 + rz2 * 0.85);
  const base = Math.min(camera.width, camera.height) * 0.42 * camera.zoom;

  return {
    node,
    sx: camera.width / 2 + rx * base * perspective,
    sy: camera.height / 2 + ry * base * perspective,
    scale: perspective,
    depth: rz2
  };
}

/** 屏幕坐标拾取：返回距离指针最近、且在阈值内的星。 */
export function pickStar(stars: ProjectedStar[], px: number, py: number, radius = 22): ProjectedStar | null {
  let best: ProjectedStar | null = null;
  let bestDistance = radius;
  for (const star of stars) {
    const distance = Math.hypot(star.sx - px, star.sy - py);
    if (distance <= bestDistance) {
      bestDistance = distance;
      best = star;
    }
  }
  return best;
}

/** 按时间顺序生成星座连线（相邻两颗星相连）。 */
export function constellationPairs(stars: ProjectedStar[]): Array<[ProjectedStar, ProjectedStar]> {
  const ordered = [...stars].sort((a, b) => a.node.happenedAt.localeCompare(b.node.happenedAt));
  const pairs: Array<[ProjectedStar, ProjectedStar]> = [];
  for (let i = 1; i < ordered.length; i += 1) {
    const previous = ordered[i - 1];
    const current = ordered[i];
    if (previous && current) pairs.push([previous, current]);
  }
  return pairs;
}

/** 文字日期：2026-11-02 → 2026.11.02 */
export function formatStarDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '未知日期';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
}

/** 情绪在星图中的色温（与前端主题保持一致）。 */
export const STAR_COLORS: Record<Mood, string> = {
  0: '#5b6ee1',
  1: '#4ee1c1',
  2: '#ffd479',
  3: '#ff9a6b',
  4: '#ff6b9d'
};

export function starColor(mood: Mood): string {
  return STAR_COLORS[mood] ?? STAR_COLORS[2];
}
