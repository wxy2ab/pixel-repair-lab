import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  plugins: [react(), mode === 'standalone' && {
    name: 'standalone-app-entry',
    transformIndexHtml: {
      order: 'pre',
      handler: html => html.replace('/src/web/main.tsx', '/src/standalone/entry.ts'),
    },
  }],
  build: { license: { fileName: 'third-party-licenses.md' } },
}))
