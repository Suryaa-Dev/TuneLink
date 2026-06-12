import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'path'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
    // Force Vite to resolve these packages to a SINGLE instance.
    // Without this, CJS packages (e.g. lucide-react) that require('react')
    // can get a different module object than the ESM react used by the app,
    // causing "Invalid hook call" / "Cannot read properties of null (reading 'useContext')".
    dedupe: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      '@tanstack/react-query',
    ],
  },
})
