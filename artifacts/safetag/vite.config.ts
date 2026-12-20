import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig, type PluginOption } from 'vite';

// ANALYZE=1 enables the optional visualizer only when it is already installed.
// No dependency is added here; missing plugin is reported and skipped.
let analyzePlugin: PluginOption | undefined;
if (process.env.ANALYZE === '1') {
  try {
    const optionalPackage = 'rollup-plugin-visualizer';
    const visualizerModule = await import(/* @vite-ignore */ optionalPackage) as {
      visualizer: (options: Record<string, unknown>) => PluginOption;
    };
    analyzePlugin = visualizerModule.visualizer({
      filename: path.resolve(import.meta.dirname, 'bundle-analysis.html'),
      open: false,
      gzipSize: true,
      brotliSize: true,
      template: 'treemap',
    });
  } catch {
    console.warn('[SafeTag] ANALYZE=1 was set, but rollup-plugin-visualizer is not installed. Skipping bundle visualization.');
  }
}

export default defineConfig({
  base: '/',
  // Secrets are provided through the deployment environment.
  // The anon key is safe to ship to the browser; never expose the service_role key this way.
  plugins: [react(), ...(analyzePlugin ? [analyzePlugin] : [])],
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
