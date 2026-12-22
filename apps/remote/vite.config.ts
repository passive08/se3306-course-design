import { defineConfig } from 'vite';
import { federation } from '@module-federation/vite';

/**
 * 星图引擎以「远程微组件」形式独立构建：
 *  - exposes './mount' 暴露一个与框架无关的挂载适配器
 *  - React / ReactDOM 自包含，不与 Vue 宿主共享，实现真正的运行时隔离
 *  - JSX 由 Vite 内置的 esbuild 按 tsconfig 的 "jsx": "react-jsx" 转换；
 *    不引入 @vitejs/plugin-react，避免开发模式下注入的 react-refresh preamble
 *    在远程模块被宿主加载时缺失而报错
 */
export default defineConfig({
  plugins: [
    federation({
      name: 'star-remote',
      dts: false,
      filename: 'remoteEntry.js',
      exposes: {
        './mount': './src/mount.tsx'
      },
      shared: []
    })
  ],
  build: {
    outDir: 'dist',
    target: 'esnext'
  },
  server: {
    port: 5181,
    strictPort: true,
    cors: true,
    origin: 'http://localhost:5181'
  }
});
