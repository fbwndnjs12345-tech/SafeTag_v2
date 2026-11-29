(() => {
  const origin = "https://safetag.kr";
  const publicPages = {
    "/": {
      title: "분실물 QR 태그·분실 방지 스티커 | SafeTag",
      description: "물건에 SafeTag QR을 부착하고, 분실 시 발견자가 앱 설치나 회원가입 없이 스캔해 소유자에게 메시지를 보낼 수 있습니다. 물품 등록과 기본 관리는 무료입니다.",
      index: true
    },
    "/landing": {
      title: "분실물 QR 태그·분실 방지 스티커 | SafeTag",
      description: "물건에 SafeTag QR을 부착하고, 분실 시 발견자가 앱 설치나 회원가입 없이 스캔해 소유자에게 메시지를 보낼 수 있습니다.",
      canonicalPath: "/",
      index: true
    },
    "/support": {
      title: "고객센터·사용 방법·FAQ | SafeTag",
      description: "SafeTag QR 스티커 주문, 물품 등록, QR 스캔, 메시지, 계정 및 알림 설정 방법을 확인하세요.",
      index: true
    },
    "/terms": {
      title: "서비스 이용약관 | SafeTag",
      description: "SafeTag 회원가입, 물품 등록, QR 스캔, 메시지, QR 스티커 주문 및 서비스 이용 조건을 안내합니다.",
      index: true
    },
    "/privacy": {
      title: "개인정보 처리방침 | SafeTag",
      description: "SafeTag의 회원정보, 물품정보, QR 스캔 및 선택적 위치정보, 메시지, 웹 푸시 정보의 처리 목적과 보유기간을 안내합니다.",
      index: true
    }
  };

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
    const canonicalPath = page?.canonicalPath || path;
    const isIndexable = Boolean(page?.index);
    const title = page?.title || "SafeTag | 분실물 QR 태그 서비스";
    const description = page?.description || "SafeTag QR 태그로 물건의 발견자와 소유자를 연결하는 분실물 반환 지원 서비스입니다.";
    const canonicalUrl = origin + canonicalPath;

    document.title = title;
    setMeta('meta[name="description"]', "content", description, { name: "description" });
    setMeta('meta[name="robots"]', "content", isIndexable
      ? "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
      : "noindex, nofollow", { name: "robots" });
    setMeta('meta[property="og:type"]', "content", "website", { property: "og:type" });
    setMeta('meta[property="og:site_name"]', "content", "SafeTag", { property: "og:site_name" });
    setMeta('meta[property="og:locale"]', "content", "ko_KR", { property: "og:locale" });
    setMeta('meta[property="og:title"]', "content", title, { property: "og:title" });
    setMeta('meta[property="og:description"]', "content", description, { property: "og:description" });
    setMeta('meta[property="og:url"]', "content", canonicalUrl, { property: "og:url" });
    setMeta('meta[name="twitter:card"]', "content", "summary", { name: "twitter:card" });
    setMeta('meta[name="twitter:title"]', "content", title, { name: "twitter:title" });
    setMeta('meta[name="twitter:description"]', "content", description, { name: "twitter:description" });

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalUrl);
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
