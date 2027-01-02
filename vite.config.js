import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const channel = process.env.VITE_BUILD_CHANNEL || (mode === 'production' ? 'release' : 'dev');
  const release = mode === 'production' && channel === 'release';
  return {
    base: './',
    plugins: [react()],
    define: {
      'import.meta.env.VITE_BUILD_CHANNEL': JSON.stringify(channel),
    },
    esbuild: release ? { drop: ['console', 'debugger'] } : undefined,
    server: {
      host: true,
      port: 5173,
    },
  };
});
