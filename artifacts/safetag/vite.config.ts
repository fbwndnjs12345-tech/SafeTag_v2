import path from 'path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import react from '@vitejs/plugin-react';
import { defineConfig, type PluginOption } from 'vite';


const seoStaticPages = [
  {
    path: "qr-order",
    title: "SafeTag QR 스티커 구매 안내 | SafeTag",
    description: "SafeTag QR 스티커 구매 안내입니다. 판매처 연결 여부와 주문·결제 방법, QR 등록 안내를 공식 페이지에서 확인할 수 있습니다.",
    fallbackTitle: "SafeTag QR 스티커 구매 안내",
    fallbackText: "SafeTag QR 스티커 주문 및 결제는 판매처 연결이 완료된 경우 외부 판매처에서 진행됩니다. 판매처 연결 여부와 최신 구매 안내를 이 페이지에서 확인하세요."
  },
  {
    path: "terms",
    title: "SafeTag 서비스 이용약관",
    description: "SafeTag 계정, QR 태그, 습득자 연락, 조직 워크스페이스 및 실물 제품 이용에 관한 공식 서비스 이용약관입니다.",
    fallbackTitle: "SafeTag 서비스 이용약관",
    fallbackText: "SafeTag 서비스의 계정 이용, QR 태그 등록·관리, 습득자 연락, 조직 워크스페이스 및 실물 제품 이용에 관한 공식 약관입니다. 전체 조항과 시행일은 앱 화면에서 확인할 수 있습니다."
  },
  {
    path: "privacy",
    title: "SafeTag 개인정보 처리방침",
    description: "SafeTag 서비스의 개인정보 처리 항목, 이용 목적, 보유 기간 및 이용자 권리를 안내하는 공식 개인정보 처리방침입니다.",
    fallbackTitle: "SafeTag 개인정보 처리방침",
    fallbackText: "SafeTag가 처리하는 개인정보 항목과 이용 목적, 보유 기간, 이용자 권리 및 문의 방법을 안내합니다. 상세한 처리 기준과 최신 시행일은 앱 화면에서 확인할 수 있습니다."
  }
];

function escapeHtmlAttribute(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function upsertMetaTag(html, attribute, key, content) {
  const pattern = new RegExp('<meta ' + attribute + '="' + key + '"[^>]*>', "i");
  const tag = '<meta ' + attribute + '="' + escapeHtmlAttribute(key) + '" content="' + escapeHtmlAttribute(content) + '" />';
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", "  " + tag + "\n  </head>");
}

function buildStaticSeoHtml(source, page) {
  const canonical = "https://safetag.kr/" + page.path;
  let html = source.replace(/<title>[\s\S]*?<\/title>/i, "<title>" + page.title + "</title>");
  html = upsertMetaTag(html, "name", "description", page.description);
  html = upsertMetaTag(html, "name", "robots", "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1");
  html = upsertMetaTag(html, "property", "og:type", "website");
  html = upsertMetaTag(html, "property", "og:title", page.title);
  html = upsertMetaTag(html, "property", "og:description", page.description);
  html = upsertMetaTag(html, "property", "og:url", canonical);
  html = upsertMetaTag(html, "property", "og:image", "https://safetag.kr/safetag-logo.png");
  html = upsertMetaTag(html, "property", "og:image:alt", "SafeTag 공식 QR 분실물 태그 서비스 로고");
  html = upsertMetaTag(html, "name", "twitter:card", "summary_large_image");
  html = upsertMetaTag(html, "name", "twitter:title", page.title);
  html = upsertMetaTag(html, "name", "twitter:description", page.description);
  html = upsertMetaTag(html, "name", "twitter:image", "https://safetag.kr/safetag-logo.png");
  const canonicalTag = '<link rel="canonical" href="' + canonical + '" />';
  const canonicalPattern = /<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/i;
  html = canonicalPattern.test(html) ? html.replace(canonicalPattern, canonicalTag) : html.replace("</head>", "  " + canonicalTag + "\n  </head>");

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": "https://safetag.kr/#organization", "name": "SafeTag", "url": "https://safetag.kr/", "logo": "https://safetag.kr/safetag-logo.png", "email": "support@safetag.kr" },
      { "@type": "WebSite", "@id": "https://safetag.kr/#website", "name": "SafeTag", "url": "https://safetag.kr/", "inLanguage": "ko-KR", "publisher": { "@id": "https://safetag.kr/#organization" } },
      { "@type": "WebPage", "@id": canonical + "#webpage", "url": canonical, "name": page.title, "description": page.description, "inLanguage": "ko-KR", "isPartOf": { "@id": "https://safetag.kr/#website" }, "about": { "@id": "https://safetag.kr/#organization" } },
      { "@type": "BreadcrumbList", "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "SafeTag", "item": "https://safetag.kr/" },
        { "@type": "ListItem", "position": 2, "name": page.title, "item": canonical }
      ]}
    ]
  };
  const jsonLd = '<script type="application/ld+json">' + JSON.stringify(structuredData) + '</script>';
  html = html.replace(/<script\s+type=["']application\/ld\+json["']>[\s\S]*?<\/script>/i, jsonLd);

  const fallback = '<main id="safetag-seo-fallback" aria-label="' + escapeHtmlAttribute(page.fallbackTitle) + '" style="max-width:1080px;margin:0 auto;padding:48px 24px 64px;color:#172033;font-family:Inter,Arial,sans-serif;line-height:1.7"><h1 style="font-size:clamp(30px,5vw,52px);line-height:1.15;letter-spacing:-.04em;margin:0 0 18px">' + page.fallbackTitle + '</h1><p style="font-size:18px;max-width:760px;margin:0 0 28px">' + page.fallbackText + '</p><p><a href="/">SafeTag 공식 홈페이지</a> · <a href="/privacy">개인정보 처리방침</a> · <a href="/terms">이용약관</a></p></main>';
  html = html.replace(/<main id="safetag-seo-fallback"[\s\S]*?<\/main>/i, fallback);
  return html;
}

const seoStaticHtmlPlugin = {
  name: "safetag-static-seo-pages",
  apply: "build",
  async closeBundle() {
    const outputDirectory = path.resolve(import.meta.dirname, "dist/public");
    const source = await readFile(path.join(outputDirectory, "index.html"), "utf8");
    for (const page of seoStaticPages) {
      const pageDirectory = path.join(outputDirectory, page.path);
      await mkdir(pageDirectory, { recursive: true });
      await writeFile(path.join(pageDirectory, "index.html"), buildStaticSeoHtml(source, page), "utf8");
    }
  }
};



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
  plugins: [react(), seoStaticHtmlPlugin, ...(analyzePlugin ? [analyzePlugin] : [])],
  base: '/',
  // Secrets are provided through the deployment environment.
  // The anon key is safe to ship to the browser; never expose the service_role key this way.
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
