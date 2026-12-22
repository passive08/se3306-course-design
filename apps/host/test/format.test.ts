import { describe, expect, it } from 'vitest';
import type { SkyStats } from '@aster/shared';
import {
  DEMO_MEMORIES,
  excerpt,
  formatDate,
  formatDateCn,
  interpretSky,
  moodColor,
  moodLabel,
  normalizeMoods
} from '@/lib/format';

function stats(patch: Partial<SkyStats> = {}): SkyStats {
  return {
    total: 3,
    moods: [
      { mood: 0, count: 1 },
      { mood: 1, count: 0 },
      { mood: 2, count: 2 },
      { mood: 3, count: 0 },
      { mood: 4, count: 0 }
    ],
    months: [
      { month: '2026-11', count: 1 },
      { month: '2026-12', count: 2 }
    ],
    streakDays: 2,
    dominantMood: 2,
    firstAt: null,
    lastAt: null,
    ...patch
  };
}

describe('format 日期与文本', () => {
  it('formatDate 输出点分日期', () => {
    const iso = new Date(2026, 10, 2, 15, 30).toISOString();
    expect(formatDate(iso)).toBe('2026.11.02');
  });

  it('formatDate 对非法时间返回未知日期', () => {
    expect(formatDate('not-a-date')).toBe('未知日期');
  });

  it('formatDateCn 输出中文日期并去掉前导零', () => {
    const iso = new Date(2026, 0, 5, 9, 0).toISOString();
    expect(formatDateCn(iso)).toBe('2026 年 1 月 5 日');
    expect(formatDateCn('bad')).toBe('未知日期');
  });

  it('excerpt 压缩空白并在超长时截断', () => {
    expect(excerpt('  a   b\n c  ', 20)).toBe('a b c');
    expect(excerpt('abcdefghij', 4)).toBe('abcd…');
  });

  it('moodLabel 与 moodColor 透出情绪元数据', () => {
    expect(moodLabel(2)).toBe('温暖');
    expect(moodColor(2)).toBe('#ffd479');
  });
});

describe('interpretSky 星象解读', () => {
  it('空星空给出引导语', () => {
    const lines = interpretSky(stats({ total: 0, dominantMood: null, streakDays: 0 }));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('还没有记录');
  });

  it('连续多天 + 本月上升 + 有起点', () => {
    const firstAt = new Date(2026, 10, 2, 8, 0).toISOString();
    const lines = interpretSky(stats({ firstAt }));
    expect(lines[0]).toContain('温暖');
    expect(lines[1]).toContain('连续 2 天');
    expect(lines[2]).toContain('多了 1 条');
    expect(lines[3]).toContain('2026 年 11 月 2 日');
  });

  it('连续 1 天、本月下降', () => {
    const lines = interpretSky(
      stats({
        streakDays: 1,
        months: [
          { month: '2026-11', count: 4 },
          { month: '2026-12', count: 2 }
        ]
      })
    );
    expect(lines[1]).toContain('今天已经点亮过一颗星');
    expect(lines[2]).toContain('少了 2 条');
  });

  it('中断记录、本月持平、没有起点', () => {
    const lines = interpretSky(
      stats({
        streakDays: 0,
        dominantMood: null,
        months: [
          { month: '2026-11', count: 3 },
          { month: '2026-12', count: 3 }
        ]
      })
    );
    expect(lines[0]).toContain('安静');
    expect(lines[1]).toContain('节奏很稳');
    expect(lines).toHaveLength(2);
  });

  it('月份不足两个时跳过环比', () => {
    const lines = interpretSky(stats({ months: [{ month: '2026-12', count: 1 }] }));
    expect(lines).toHaveLength(2);
  });
});

describe('normalizeMoods 与演示数据', () => {
  it('按峰值归一化并带出标签颜色', () => {
    const rows = normalizeMoods(stats());
    expect(rows).toHaveLength(5);
    const warm = rows.find((r) => r.mood === 2)!;
    expect(warm.ratio).toBe(1);
    expect(warm.label).toBe('温暖');
    expect(warm.color).toBe('#ffd479');
    const deep = rows.find((r) => r.mood === 0)!;
    expect(deep.ratio).toBe(0.5);
  });

  it('全为 0 时不会除以零', () => {
    const rows = normalizeMoods(
      stats({
        moods: [
          { mood: 0, count: 0 },
          { mood: 1, count: 0 },
          { mood: 2, count: 0 },
          { mood: 3, count: 0 },
          { mood: 4, count: 0 }
        ]
      })
    );
    expect(rows.every((r) => r.ratio === 0)).toBe(true);
  });

  it('提供 5 条本地演示记忆', () => {
    expect(DEMO_MEMORIES).toHaveLength(5);
    expect(new Set(DEMO_MEMORIES.map((m) => m.id)).size).toBe(5);
  });
});
