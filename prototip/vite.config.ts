import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Her çıktı tek bir HTML dosyasıdır: index.html sunucu olmadan da açılır, giris.html'i sunucu gösterir.
export default defineConfig(({ mode }) => ({
  plugins: [react(), viteSingleFile()],
  build: { minify: false, ...(mode === 'giris' && { emptyOutDir: false, rollupOptions: { input: 'giris.html' } }) },
}))
