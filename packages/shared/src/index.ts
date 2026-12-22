/** 星屿 · 前后端共享类型定义（全栈 TypeScript 的单一契约来源） */

/** 情绪：0 低沉 → 4 明亮。决定星星的色温与亮度。 */
export type Mood = 0 | 1 | 2 | 3 | 4;

export const MOODS: ReadonlyArray<{ mood: Mood; key: string; label: string; color: string; story: string }> = [
  { mood: 0, key: 'deep', label: '沉静', color: '#5b6ee1', story: '深海一样的安静' },
  { mood: 1, key: 'calm', label: '平和', color: '#4ee1c1', story: '风停下来的午后' },
  { mood: 2, key: 'warm', label: '温暖', color: '#ffd479', story: '被光照到的时刻' },
  { mood: 3, key: 'bright', label: '雀跃', color: '#ff9a6b', story: '想跳起来的瞬间' },
  { mood: 4, key: 'blaze', label: '炽热', color: '#ff6b9d', story: '烧得很旺的记忆' }
];

export function moodMeta(mood: number) {
  return MOODS[Math.min(4, Math.max(0, Math.round(mood)))] ?? MOODS[2];
}

export interface Memory {
  id: string;
  title: string;
  body: string;
  mood: Mood;
  happenedAt: string;
  createdAt: string;
  shareToken?: string | null;
}

export interface PublicMemory {
  title: string;
  body: string;
  mood: Mood;
  happenedAt: string;
  displayName: string;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export interface AuthResult {
  token: string;
  user: UserProfile;
}

export interface SkyStats {
  total: number;
  moods: Array<{ mood: Mood; count: number }>;
  months: Array<{ month: string; count: number }>;
  streakDays: number;
  dominantMood: Mood | null;
  firstAt: string | null;
  lastAt: string | null;
}

export interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T;
}

export interface MemoryInput {
  title: string;
  body: string;
  mood: Mood;
  happenedAt: string;
}

export const MAX_TITLE = 60;
export const MAX_BODY = 4000;
