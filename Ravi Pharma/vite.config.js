import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './', // relative paths so the same build works inside an APK wrapper
  plugins: [react()],
})
