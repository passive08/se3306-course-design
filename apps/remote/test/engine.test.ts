import { describe, expect, it } from 'vitest';
import {
  buildLayout,
  constellationPairs,
  formatStarDate,
  hashString,
  mulberry32,
  pickStar,
  projectStar,
  starColor,
  type Camera
} from '../src/engine';
import type { Memory, Mood } from '@aster/shared';

const camera: Camera = { yaw: 0, pitch: 0, zoom: 1, width: 800, height: 600 };

function memory(id: string, mood: Mood, happenedAt: string, title = `记忆 ${id}`): Memory {
  return { id, title, body: '正文', mood, happenedAt, createdAt: happenedAt };
}

const sample: Memory[] = [
  memory('a', 0, '2026-09-01T10:00:00.000Z'),
  memory('b', 2, '2026-10-11T10:00:00.000Z'),
  memory('c', 4, '2026-12-01T10:00:00.000Z')
];

describe('hashString / mulberry32', () => {
  it('同一文本得到稳定哈希，不同文本不同哈希', () => {
    expect(hashString('aster')).toBe(hashString('aster'));
    expect(hashString('aster')).not.toBe(hashString('aster '));
  });

  it('伪随机序列可复现且落在 [0,1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const values = Array.from({ length: 5 }, () => a());
    expect(values).toEqual(Array.from({ length: 5 }, () => b()));
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('buildLayout', () => {
  it('按时间升序排布，数量与输入一致', () => {
    const nodes = buildLayout(sample);
    expect(nodes).toHaveLength(3);
    expect(nodes.map((n) => n.id)).toEqual(['a', 'b', 'c']);
  });

  it('坐标归一化在合理范围内，尺寸随情绪增大', () => {
    const nodes = buildLayout(sample);
    for (const node of nodes) {
      expect(Math.abs(node.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(node.z)).toBeLessThanOrEqual(1);
      expect(Math.abs(node.y)).toBeLessThanOrEqual(0.8);
    }
    const calm = nodes.find((n) => n.id === 'a')!;
    const blaze = nodes.find((n) => n.id === 'c')!;
    expect(blaze.size).toBeGreaterThan(calm.size);
  });

  it('相同输入产生完全相同的布局（可复现）', () => {
    expect(buildLayout(sample)).toEqual(buildLayout(sample));
  });

  it('空数组返回空布局，单条数据不会除零', () => {
    expect(buildLayout([])).toEqual([]);
    expect(buildLayout([sample[0]!])).toHaveLength(1);
  });
});

describe('projectStar / pickStar', () => {
  it('原点附近的星投影到画布中心', () => {
    const [node] = buildLayout([memory('center', 2, '2026-12-01T00:00:00.000Z')]);
    const projected = projectStar({ ...node!, x: 0, y: 0, z: 0 }, camera);
    expect(projected.sx).toBeCloseTo(400, 5);
    expect(projected.sy).toBeCloseTo(300, 5);
    expect(projected.scale).toBeGreaterThan(0);
  });

  it('缩放会放大投影偏移', () => {
    const [node] = buildLayout(sample);
    const base = projectStar({ ...node!, x: 0.5, y: 0, z: 0 }, camera);
    const zoomed = projectStar({ ...node!, x: 0.5, y: 0, z: 0 }, { ...camera, zoom: 2 });
    expect(Math.abs(zoomed.sx - 400)).toBeGreaterThan(Math.abs(base.sx - 400));
  });

  it('拾取最近的星，超出阈值返回 null', () => {
    const stars = [
      { node: buildLayout([sample[0]!])[0]!, sx: 100, sy: 100, scale: 1, depth: 0 },
      { node: buildLayout([sample[1]!])[0]!, sx: 300, sy: 300, scale: 1, depth: 0 }
    ];
    expect(pickStar(stars, 104, 103)?.sx).toBe(100);
    expect(pickStar(stars, 250, 250, 20)).toBeNull();
  });

  it('星座连线按时间连接相邻星', () => {
    const stars = buildLayout(sample).map((node) => ({ node, sx: 0, sy: 0, scale: 1, depth: 0 }));
    const pairs = constellationPairs(stars);
    expect(pairs).toHaveLength(2);
    expect(pairs[0]![0].node.id).toBe('a');
    expect(pairs[1]![1].node.id).toBe('c');
  });

  it('空布局没有连线', () => {
    expect(constellationPairs([])).toEqual([]);
  });
});

describe('格式化与配色', () => {
  it('日期格式化为点分形式', () => {
    expect(formatStarDate('2026-11-02T15:30:00.000Z')).toMatch(/^2026\.11\.0[23]$/);
    expect(formatStarDate('bad-date')).toBe('未知日期');
  });

  it('五种情绪对应不同色温', () => {
    const colors = new Set([0, 1, 2, 3, 4].map((m) => starColor(m as Mood)));
    expect(colors.size).toBe(5);
    expect(starColor(9 as Mood)).toBe('#ffd479');
  });
});
