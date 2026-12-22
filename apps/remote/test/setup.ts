// jsdom 没有实现 Canvas，这里提供一个最小可用的 2D 上下文桩，
// 让星图组件的挂载与首帧渲染逻辑可以在单元测试中真实执行。
const ctxStub = {
  canvas: null as unknown as HTMLCanvasElement,
  setTransform: () => {},
  clearRect: () => {},
  fillRect: () => {},
  beginPath: () => {},
  arc: () => {},
  fill: () => {},
  stroke: () => {},
  moveTo: () => {},
  lineTo: () => {},
  roundRect: () => {},
  measureText: (text: string) => ({ width: text.length * 7 }),
  fillText: () => {},
  createLinearGradient: () => ({ addColorStop: () => {} }),
  createRadialGradient: () => ({ addColorStop: () => {} }),
  setLineDash: () => {},
  save: () => {},
  restore: () => {},
  globalAlpha: 1,
  fillStyle: '',
  strokeStyle: '',
  lineWidth: 1,
  font: '',
  textAlign: 'left',
  shadowBlur: 0,
  shadowColor: ''
};

Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  configurable: true,
  value: () => ctxStub
});
