import { MOODS, moodMeta as sharedMoodMeta, type Memory, type SkyStats } from '@aster/shared';

export type MoodInfo = (typeof MOODS)[number];

/** 读取情绪元数据（越界值自动收敛到 0..4，并保证返回非空）。 */
export function moodMeta(mood: number): MoodInfo {
  return sharedMoodMeta(mood) ?? MOODS[2]!;
}

/** 2026-11-02T15:30:00Z → 2026.11.02 */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '未知日期';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
}

/** 2026.11.02 → 2026 年 11 月 2 日 */
export function formatDateCn(iso: string): string {
  const dot = formatDate(iso);
  if (dot === '未知日期') return dot;
  const [year, month, day] = dot.split('.');
  return `${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
}

export function excerpt(text: string, max = 120): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max)}…`;
}

export function moodLabel(mood: number): string {
  return moodMeta(mood).label;
}

export function moodColor(mood: number): string {
  return moodMeta(mood).color;
}

/** 星象解读：把统计数字翻译成可读的一段话（纯函数，便于测试）。 */
export function interpretSky(stats: SkyStats): string[] {
  if (stats.total === 0) {
    return ['这片星空还没有记录。写下第一条记忆，它就会成为这里最亮的一颗。'];
  }

  const lines: string[] = [];
  const meta = stats.dominantMood === null ? null : moodMeta(stats.dominantMood);
  if (meta) {
    lines.push(`你的星图以「${meta.label}」为底色——${meta.story}。`);
  }
  if (stats.streakDays >= 2) {
    lines.push(`已经连续 ${stats.streakDays} 天为自己留下一颗星，这种节奏比偶尔的爆发更珍贵。`);
  } else if (stats.streakDays === 1) {
    lines.push('今天已经点亮过一颗星，明天再来，它就会连成线。');
  } else {
    lines.push('最近几天星空安静了下来，随时可以回来补上一颗。');
  }

  const months = stats.months;
  const thisMonth = months[months.length - 1];
  const lastMonth = months[months.length - 2];
  if (thisMonth && lastMonth) {
    if (thisMonth.count > lastMonth.count) {
      lines.push(`这个月写下的记忆比上个月多了 ${thisMonth.count - lastMonth.count} 条，星空正在变亮。`);
    } else if (thisMonth.count < lastMonth.count) {
      lines.push(`这个月比上个月少了 ${lastMonth.count - thisMonth.count} 条，也许值得留一点时间给自己。`);
    } else {
      lines.push('这个月和上个月的星点数量持平，节奏很稳。');
    }
  }

  if (stats.firstAt) {
    lines.push(`最早的一颗星停在 ${formatDateCn(stats.firstAt)}，那是这片星图的起点。`);
  }
  return lines;
}

/** 五维情绪分布归一化，供报告页画条形图使用（最大值恒为 1）。 */
export function normalizeMoods(stats: SkyStats): Array<{ mood: number; count: number; ratio: number; label: string; color: string }> {
  const peak = Math.max(1, ...stats.moods.map((m) => m.count));
  return stats.moods.map((entry) => {
    const meta = MOODS[entry.mood] ?? MOODS[2]!;
    return { mood: entry.mood, count: entry.count, ratio: entry.count / peak, label: meta.label, color: meta.color };
  });
}

/** 本地（未登录）演示星图，让访客先看见产品形态。 */
export const DEMO_MEMORIES: Memory[] = [
  {
    id: 'demo-1',
    title: '第一次看见银河',
    body: '山顶的风很冷，凌晨两点，抬头的一瞬间什么都值了。',
    mood: 4,
    happenedAt: '2026-08-14T16:00:00.000Z',
    createdAt: '2026-08-14T16:00:00.000Z'
  },
  {
    id: 'demo-2',
    title: '雨停在窗外',
    body: '咖啡馆的玻璃上全是水痕，我把那天读到的句子抄在纸巾上。',
    mood: 1,
    happenedAt: '2026-09-23T09:00:00.000Z',
    createdAt: '2026-09-23T09:00:00.000Z'
  },
  {
    id: 'demo-3',
    title: '外婆的桂花糕',
    body: '甜味和蒸汽一起涌出来，忽然就回到很小的时候。',
    mood: 2,
    happenedAt: '2026-10-05T11:00:00.000Z',
    createdAt: '2026-10-05T11:00:00.000Z'
  },
  {
    id: 'demo-4',
    title: '凌晨的代码终于跑通',
    body: '测试全绿的那一行亮起来，我对着屏幕笑了一下。',
    mood: 3,
    happenedAt: '2026-11-19T18:30:00.000Z',
    createdAt: '2026-11-19T18:30:00.000Z'
  },
  {
    id: 'demo-5',
    title: '一个人的末班车',
    body: '车厢很空，窗外的灯一盏一盏往后退，像是有人在替我关灯。',
    mood: 0,
    happenedAt: '2026-12-08T14:10:00.000Z',
    createdAt: '2026-12-08T14:10:00.000Z'
  }
];
