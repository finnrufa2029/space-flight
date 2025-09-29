import { defineConfig } from 'vite';

export default defineConfig({
  base: '/', // Set base path for deployment
  build: {
    sourcemap: true, // Include source maps for development
    minify: 'esbuild', // Production optimization
    target: 'esnext', // Enable ES modules
  },
  optimizeDeps: {
    include: ['three'],
  },
});