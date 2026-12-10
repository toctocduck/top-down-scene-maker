import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'

// Configurazione dei tre "pezzi" dell'app:
// main  = il programma che gestisce finestre e file sul disco
// preload = il ponte di sicurezza tra interfaccia e disco
// renderer = l'interfaccia vera e propria (quella che vedi)
export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/main/index.ts') }
      }
    }
  },
  preload: {
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/preload/index.ts') }
      }
    }
  },
  renderer: {
    root: 'src/renderer',
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/renderer/index.html') }
      }
    }
  }
})
