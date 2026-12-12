import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { studyFiles } from './vite.studyFiles.ts';

export default defineConfig({
  plugins: [studyFiles(fileURLToPath(new URL('./src/data/studies', import.meta.url)))],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
