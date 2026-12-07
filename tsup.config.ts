import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts', puzzles: 'src/puzzles.data.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  target: 'es2022',
});
