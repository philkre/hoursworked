import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three';
          if (id.includes('node_modules/@react-three/fiber')) return 'vendor-r3f';
          if (id.includes('node_modules/@react-three/drei')) return 'vendor-drei';
          if (id.includes('node_modules/react')) return 'vendor-react';
          if (id.includes('node_modules/papaparse')) return 'vendor-data';
        }
      }
    }
  }
});
