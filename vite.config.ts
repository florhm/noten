import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base, damit die App unter https://<user>.github.io/noten/ läuft.
export default defineConfig({
  base: './',
  plugins: [react()],
});
