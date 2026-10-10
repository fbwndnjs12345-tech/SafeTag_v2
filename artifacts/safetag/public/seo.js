(() => {
  const publicPages = {
    "/": {
      title: "분실물 QR 태그·분실 방지 스티커 | SafeTag",
      description: "SafeTag 분실물 QR 태그로 잃어버린 물건과 주인을 안전하게 연결하세요. QR 스티커를 스캔하면 전화번호 공개나 앱 설치 없이 습득자가 메시지를 보낼 수 있습니다.",
      index: true
    },
    "/landing": {
      title: "분실물 QR 태그·분실 방지 스티커 | SafeTag",
      description: "SafeTag 분실물 QR 태그로 잃어버린 물건과 주인을 안전하게 연결하세요.",
      canonicalPath: "/",
      index: true
    },
    "/support": {
      title: "고객센터·이용 안내 | SafeTag",
      description: "SafeTag 이용 방법, 분실물 QR 태그 사용 안내, 계정 및 서비스 문의를 확인하세요.",
      index: true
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
    const description = page?.description || "SafeTag 분실물 QR 태그 서비스. 계정과 물품을 안전하게 관리하세요.";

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
