import { defineConfig } from 'vite';

export default defineConfig({
  // Capacitor loads the built app from local files, so asset URLs must be relative.
  base: './',
});
