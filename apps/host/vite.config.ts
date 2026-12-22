import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { federation } from '@module-federation/vite';
import { fileURLToPath, URL } from 'node:url';

/**
 * Vue 宿主：通过 Module Federation 在运行时加载 React 星图引擎。
 * 构建期用 VITE_REMOTE_ENTRY 指定 remoteEntry 地址（生产走同源 /mfe/remoteEntry.js）。
 */
export default defineConfig(() => {
  const remoteEntry = process.env.VITE_REMOTE_ENTRY || 'http://localhost:5181/remoteEntry.js';

  return {
    plugins: [
      vue(),
      federation({
        name: 'aster-host',
        dts: false,
        filename: 'remoteEntry.js',
        remotes: {
          'star-remote': {
            type: 'module',
            name: 'star-remote',
            entry: remoteEntry,
            entryGlobalName: 'star-remote',
            shareScope: 'default'
          }
        },
        shared: ['vue']
      })
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    build: {
      outDir: 'dist',
      target: 'esnext'
    },
    server: {
      port: 5180,
      strictPort: true,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true
        }
      }
    }
  };
});
