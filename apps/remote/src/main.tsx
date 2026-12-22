import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { StarMap } from './StarMap';
import type { Memory } from '@aster/shared';

// 独立开发预览页：真实项目中该模块只通过 mount() 被宿主调用
const demo: Memory[] = [
  { id: 'd1', title: '山巅的风', body: '银河横过头顶。', mood: 4, happenedAt: '2026-11-02T15:00:00.000Z', createdAt: '' },
  { id: 'd2', title: '雨天的咖啡馆', body: '玻璃上全是水痕。', mood: 1, happenedAt: '2026-11-18T09:00:00.000Z', createdAt: '' },
  { id: 'd3', title: '旧照片', body: '原来那年我们笑得这么傻。', mood: 2, happenedAt: '2026-12-01T12:00:00.000Z', createdAt: '' }
];

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ height: '100vh', background: '#05060c' }}>
      <StarMap memories={demo} onSelect={(id) => console.log('selected', id)} />
    </div>
  </StrictMode>
);
