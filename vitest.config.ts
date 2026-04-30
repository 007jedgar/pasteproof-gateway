import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@pasteproof/core': '/Users/joneaux/dev/pasteproof-gateway/packages/core/src/index.ts',
      '@pasteproof/detectors': '/Users/joneaux/dev/pasteproof-gateway/packages/detectors/src/index.ts',
      '@pasteproof/vault': '/Users/joneaux/dev/pasteproof-gateway/packages/vault/src/index.ts',
    },
  },
})
