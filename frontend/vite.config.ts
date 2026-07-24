/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages project sites are served at github.io/<repo-name>/, so the
  // app's asset paths need that prefix. The deploy workflow sets this to the
  // actual repo name at build time; local dev (`npm run dev`) is unaffected
  // since it always serves from '/'.
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
    clearMocks: true,
  },
})
