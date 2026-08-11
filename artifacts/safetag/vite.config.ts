import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Vite exposes `VITE_*` values from .env files to browser code.
  // Set them in .env.local for local development; never hardcode values.
  // set/update them via the Secrets pane, never hardcode them here.
  // The anon key is safe to ship to the browser; never expose the service_role key this way.
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  css: {
    postcss: {
      plugins: [
        (await import('tailwindcss')).default(),
        (await import('autoprefixer')).default(),
      ],
    },
  },
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
