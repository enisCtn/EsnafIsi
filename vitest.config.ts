import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  resolve: {
    alias: {
      'better-sqlite3': 'better-sqlite3-multiple-ciphers',
      '@shared': resolve(__dirname, 'src/shared'),
      '@server': resolve(__dirname, 'src/server'),
      '@main': resolve(__dirname, 'src/main')
    }
  },
  test: {
    environment: 'node',
    globals: true,
    include: [
      'tests/unit/**/*.{test,spec}.ts',
      'tests/api/**/*.{test,spec}.ts',
      'tests/web/**/*.{test,spec}.{ts,tsx}'
    ]
  }
})
