import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  // Secrets are provided through the deployment environment.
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
    manifest: true,
  },
  server: {
    host: '0.0.0.0',
    allowedHosts: ['.safetag.kr'],
    fs: {
      strict: true,
    },
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: ['.safetag.kr'],
  },
});
