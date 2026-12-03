(() => {
  const publicPages = {
    "/": {
      title: "SafeTag 공식 서비스 | 분실물 QR 태그·분실 방지 스티커",
      description: "SafeTag는 분실물 QR 태그와 분실 방지 스티커로 물건을 발견한 사람과 소유자를 연결하는 한국 서비스입니다. QR 스캔 후 별도 앱 설치 없이 웹에서 메시지를 보낼 수 있습니다.",
      index: true
    },
    "/landing": {
      title: "SafeTag 공식 서비스 | 분실물 QR 태그·분실 방지 스티커",
      description: "SafeTag 분실물 QR 태그로 잃어버린 물건과 주인을 안전하게 연결하세요.",
      canonicalPath: "/",
      index: true
    },
    "/support": {
      title: "고객센터 | SafeTag",
      description: "SafeTag 고객센터입니다. 로그인 후 이용 방법과 문의 내역을 확인할 수 있습니다.",
      index: false
    },
    "/terms": {
      title: "이용약관 | SafeTag",
      description: "SafeTag 서비스 이용약관을 확인하세요.",
      index: true
    },
    "/privacy": {
      title: "개인정보 처리방침 | SafeTag",
      description: "SafeTag의 개인정보 수집·이용 및 보호에 관한 처리방침을 확인하세요.",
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
    const description = page?.description || "SafeTag 공식 분실물 QR 태그 서비스. 계정과 물품을 안전하게 관리하세요.";

    document.title = title;
    setMeta('meta[name="description"]', "content", description, { name: "description" });
    setMeta('meta[name="robots"]', "content", isIndexable
      ? "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
      : "noindex, nofollow", { name: "robots" });

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", "https://safetag.kr" + canonicalPath);

    setMeta('meta[property="og:title"]', "content", title, { property: "og:title" });
    setMeta('meta[property="og:description"]', "content", description, { property: "og:description" });
    setMeta('meta[property="og:url"]', "content", "https://safetag.kr" + canonicalPath, { property: "og:url" });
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
