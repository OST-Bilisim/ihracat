import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Çıktı tek bir HTML dosyasıdır: sunucu olmadan da açılır.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: { minify: false },
})
