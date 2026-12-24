(() => {
  const publicPages = {
    "/": { title: "SafeTag 공식 서비스 | 분실물 QR 태그·분실 방지 스티커", description: "SafeTag는 분실물 QR 태그와 분실 방지 스티커로 물건을 발견한 사람과 소유자를 연결하는 한국 서비스입니다. QR 스캔 후 별도 앱 설치 없이 웹에서 메시지를 보낼 수 있습니다.", index: true, type: "website" },
    "/landing": { title: "SafeTag 공식 서비스 | 분실물 QR 태그·분실 방지 스티커", description: "SafeTag 분실물 QR 태그로 잃어버린 물건과 주인을 안전하게 연결하세요.", canonicalPath: "/", index: true, type: "website" },
    "/qr-order": { title: "SafeTag 실물 QR 스티커 구매 안내 | SafeTag", description: "SafeTag QR 스티커 주문 및 구매 안내입니다. 주문과 결제는 연결된 네이버 스마트스토어에서 진행되며, 구매 후 QR 등록 안내를 제공합니다.", index: true, type: "product" },
    "/terms": { title: "SafeTag 서비스 이용약관", description: "SafeTag 계정, QR 태그, 습득자 연락, 조직 워크스페이스 및 실물 제품 이용에 관한 공식 서비스 약관입니다.", index: true, type: "article" },
    "/privacy": { title: "SafeTag 개인정보 처리방침", description: "SafeTag 서비스의 개인정보 처리 항목, 이용 목적, 보유 기간 및 이용자 권리를 안내하는 공식 개인정보 처리방침입니다.", index: true, type: "article" }
  };
  const privatePathPatterns = [
    /^\/(?:home|dashboard|items|messages|settings|register|map|activity|transfers)(?:\/|$)/,
    /^\/organizations(?:\/|$)/,
    /^\/organization-scan(?:\/|$)/,
    /^\/admin(?:\/|$)/,
    /^\/scan(?:\/|$)/,
    /^\/(?:login|signup|email-signup|verify-email|forgot-password|update-password|password-verify|password-settings|auth|maintenance)(?:\/|$)/,
    /^\/support(?:\/chat)?$/
  ];

  function setMeta(selector, attribute, value, createAttributes) {
    let element = document.head.querySelector(selector);
    if (!element) {
      element = document.createElement("meta");
      Object.entries(createAttributes).forEach(([key, val]) => element.setAttribute(key, val));
      document.head.appendChild(element);
    }
    element.setAttribute(attribute, value);
  }

  function applyMetadata() {
    const path = window.location.pathname.replace(/\/$/, "") || "/";
    const page = publicPages[path];
    const isPrivate = privatePathPatterns.some((pattern) => pattern.test(path));
    const isIndexable = Boolean(page?.index) && !isPrivate;
    const canonicalPath = page?.canonicalPath || (isIndexable ? path : "/");
    const title = page?.title || (isIndexable ? "SafeTag | 분실물 QR 태그 서비스" : "SafeTag | 계정 및 서비스");
    const description = page?.description || (isIndexable ? "SafeTag 공식 분실물 QR 태그 서비스. 소지품을 등록하고 QR을 통해 발견자와 웹에서 연락하세요." : "SafeTag 계정 및 서비스 이용 화면입니다.");
    const canonicalUrl = "https://safetag.kr" + canonicalPath;
    const imageUrl = "https://safetag.kr/safetag-logo.png";
    document.title = title;
    setMeta('meta[name="description"]', "content", description, { name: "description" });
    setMeta('meta[name="robots"]', "content", isIndexable ? "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" : "noindex, nofollow", { name: "robots" });
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement("link"); canonical.setAttribute("rel", "canonical"); document.head.appendChild(canonical); }
    canonical.setAttribute("href", canonicalUrl);
    setMeta('meta[property="og:type"]', "content", page?.type || "website", { property: "og:type" });
    setMeta('meta[property="og:site_name"]', "content", "SafeTag", { property: "og:site_name" });
    setMeta('meta[property="og:title"]', "content", title, { property: "og:title" });
    setMeta('meta[property="og:description"]', "content", description, { property: "og:description" });
    setMeta('meta[property="og:url"]', "content", canonicalUrl, { property: "og:url" });
    setMeta('meta[property="og:image"]', "content", imageUrl, { property: "og:image" });
    setMeta('meta[property="og:image:alt"]', "content", "SafeTag 공식 QR 분실물 태그 서비스 로고", { property: "og:image:alt" });
    setMeta('meta[name="twitter:card"]', "content", "summary_large_image", { name: "twitter:card" });
    setMeta('meta[name="twitter:title"]', "content", title, { name: "twitter:title" });
    setMeta('meta[name="twitter:description"]', "content", description, { name: "twitter:description" });
    setMeta('meta[name="twitter:image"]', "content", imageUrl, { name: "twitter:image" });
  }

  applyMetadata();
  let lastPath = window.location.pathname;
  const notify = () => {
    if (window.location.pathname !== lastPath) {
      lastPath = window.location.pathname;
      applyMetadata();
    }
  };
  const originalPushState = history.pushState;
  history.pushState = function (...args) {
    originalPushState.apply(this, args);
    notify();
  };
  const originalReplaceState = history.replaceState;
  history.replaceState = function (...args) {
    originalReplaceState.apply(this, args);
    notify();
  };
  window.addEventListener("popstate", notify);
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
