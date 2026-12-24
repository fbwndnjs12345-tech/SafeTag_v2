declare global { interface Window { kakao?: any } }

let kakaoMapsPromise: Promise<any> | null = null

/** Load Kakao Maps once, with a bounded wait and retry after failure. */
export function loadKakaoMaps(): Promise<any> {
  const key = import.meta.env.VITE_KAKAO_MAPS_API_KEY as string | undefined
  if (!key) return Promise.reject(new Error("카카오맵 설정을 확인할 수 없습니다."))
  if (window.kakao?.maps?.load) return Promise.resolve(window.kakao.maps)
  if (kakaoMapsPromise) return kakaoMapsPromise

  const request = new Promise<any>((resolve, reject) => {
    let settled = false
    let script: HTMLScriptElement | null = null
    let timeoutId = 0
    const cleanup = () => { window.clearTimeout(timeoutId); script?.removeEventListener("load", onLoad); script?.removeEventListener("error", onError) }
    const fail = (message: string) => {
      if (settled) return
      settled = true
      cleanup()
      if (script?.dataset.safetagKakaoMaps === "true" && !window.kakao?.maps?.load) script.remove()
      reject(new Error(message))
    }
    const finish = () => {
      const maps = window.kakao?.maps
      if (!maps?.load) { fail("카카오맵 SDK를 불러오지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요."); return }
      try { maps.load(() => { if (settled) return; settled = true; cleanup(); resolve(window.kakao.maps) }) }
      catch { fail("카카오맵을 초기화하지 못했습니다. 다시 시도해 주세요.") }
    }
    const onLoad = () => finish()
    const onError = () => fail("카카오맵 SDK를 불러오지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.")
    timeoutId = window.setTimeout(() => fail("카카오맵 응답 시간이 초과되었습니다. 네트워크를 확인한 뒤 다시 시도해 주세요."), 15000)
    script = document.querySelector('script[data-safetag-kakao-maps]') as HTMLScriptElement | null
    if (script) { if (window.kakao?.maps?.load) finish(); else { script.addEventListener("load", onLoad, { once: true }); script.addEventListener("error", onError, { once: true }) }; return }
    script = document.createElement("script")
    script.src = "https://dapi.kakao.com/v2/maps/sdk.js?appkey=" + encodeURIComponent(key) + "&autoload=false&libraries=services"
    script.async = true
    script.dataset.safetagKakaoMaps = "true"
    script.addEventListener("load", onLoad, { once: true })
    script.addEventListener("error", onError, { once: true })
    document.head.appendChild(script)
  })
  kakaoMapsPromise = request
  return request.catch((error: unknown) => { if (kakaoMapsPromise === request) kakaoMapsPromise = null; throw error })
}
