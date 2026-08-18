import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { supabase } from "@/lib/supabase"

export type AppLanguage = "ko" | "en"

const STORAGE_KEY = "safetag-language"

const translations: Record<string, string> = {
  "대시보드": "Dashboard", "내 물건": "My Items", "메시지": "Messages", "물건 등록": "Register Item", "설정": "Settings", "접기": "Collapse",
  "안녕하세요,": "Hello,", "빠른 실행": "Quick actions", "최근 활동": "Recent activity", "전체 보기": "View all", "최근 등록 물건": "Recently registered items",
  "등록된 물건": "Registered items", "분실 중": "Lost", "찾은 물건": "Recovered", "QR 스캔": "QR scans", "전체": "All", "확인 필요": "Needs attention", "아직 없음": "None yet",
  "새 물건에 QR 태그 달기": "Add a QR tag to a new item", "등록된 물건 관리하기": "Manage your registered items", "프로필 및 설정 관리": "Manage your profile and settings",
  "분실 물건이 있습니다": "You have lost items", "확인": "View", "QR 스캔을 기다리는 중입니다.": "Waiting for a QR scan.",
  "아직 활동 내역이 없습니다.": "No activity yet.", "QR 스캔, 알림, 메시지 같은 실제 활동이 생기면 여기에 표시됩니다.": "QR scans, notifications, and messages will appear here when they happen.",
  "등록된 물건이 없습니다.": "No registered items.", "첫 물건 등록하기": "Register your first item", "오늘": "Today", "어제": "Yesterday", "일 전": "days ago",
  "계정 및 앱 설정을 관리하세요": "Manage your account and app settings", "프로필": "Profile", "이름과 아바타를 변경할 수 있습니다.": "Change your name and avatar.",
  "아바타 변경": "Change avatar", "이름": "Name", "이름을 입력하세요": "Enter your name", "이메일": "Email", "Google 연동": "Google connected", "Google 계정 이메일은 변경할 수 없습니다.": "Your Google account email cannot be changed.",
  "저장": "Save", "저장 중...": "Saving...", "프로필이 저장되었습니다.": "Profile saved.", "저장에 실패했습니다.": "Failed to save.", "로그인이 필요합니다.": "Please log in.",
  "외관": "Appearance", "테마": "Theme", "라이트 / 다크 모드": "Light / dark mode", "언어": "Language", "앱 표시 언어": "App display language", "한국어": "Korean", "English": "English",
  "알림": "Notifications", "알림 설정을 관리하세요.": "Manage notification settings.", "이메일 알림": "Email notifications", "QR 스캔 시 이메일 알림": "Email notifications for QR scans", "푸시 알림": "Push notifications", "앱 푸시 알림 수신": "Receive push notifications", "QR 스캔 알림": "QR scan notifications", "내 QR 스캔 시 즉시 알림": "Notify me when my QR is scanned",
  "개인정보 및 보안": "Privacy & security", "비밀번호 변경": "Change password", "2단계 인증": "Two-factor authentication", "추가 보안 레이어": "Additional security layer", "미설정": "Not set", "개인정보처리방침": "Privacy policy",
  "계정": "Account", "도움말 및 지원": "Help & support", "로그아웃": "Log out", "계정 삭제": "Delete account", "계정을 삭제하시겠어요?": "Delete your account?", "취소": "Cancel", "계정을 삭제하면 모든 데이터가 영구적으로 삭제됩니다.": "Deleting your account permanently removes all data.", "등록된 물건, QR코드, 활동 내역이 모두 사라지며 복구할 수 없습니다.": "Your items, QR codes, and activity history will be permanently deleted and cannot be recovered.",
  "새 물건에 QR 태그를 달아보세요": "Add a QR tag to a new item", "등록 완료!": "Registration complete!", "성공적으로 등록되었습니다.": "was registered successfully.", "QR코드가 생성되어 물건에 부착할 수 있습니다.": "A QR code has been generated and can be attached to the item.", "QR코드 보기": "View QR code", "다른 물건 등록": "Register another item", "내 물건 목록으로 이동": "Go to My Items",
  "사진 업로드": "Photo upload", "선택사항": "Optional", "물건 사진을 업로드하면 분실 시 더 쉽게 찾을 수 있어요.": "Uploading a photo makes a lost item easier to identify.", "사진 삭제": "Delete photo", "사진 변경": "Change photo", "드래그하거나 클릭하여 업로드": "Drag or click to upload", "기본 정보": "Basic information", "물건 이름": "Item name", "설명": "Description", "카테고리": "Category", "카테고리를 선택하세요": "Select a category", "추가 정보": "Additional information", "색상": "Color", "미리보기": "Preview", "카테고리 없음": "No category", "등록됨": "Registered", "안내": "Notice",
  "전자기기": "Electronics", "의류": "Clothing", "가방": "Bags", "지갑": "Wallets", "열쇠": "Keys", "귀중품": "Valuables", "기타": "Other",
  "수정": "Edit", "삭제": "Delete", "저장되었습니다.": "Saved.", "삭제되었습니다.": "Deleted.", "물건 수정": "Edit item", "수정 취소": "Cancel edit", "수정 저장": "Save changes",
  "새 메시지가 도착했습니다": "You have a new message", "새 메시지를 확인해보세요.": "Check your new message.", "메시지가 없습니다.": "No messages.", "메시지를 입력하세요": "Type a message", "전송": "Send",
  "알림이 없습니다.": "No notifications.", "모두 읽음": "Mark all as read", "읽음": "Read", "안 읽음": "Unread", "방금 전": "Just now",
  "QR 코드가 스캔되었습니다": "Your QR code was scanned", "QR 코드": "QR code", "다운로드": "Download", "인쇄": "Print", "스캔": "Scan",
  "자주 묻는 질문": "Frequently asked questions", "문의하기": "Contact us", "이용약관": "Terms of service",
  "로그인": "Log in", "Google로 로그인": "Continue with Google", "카카오로 로그인": "Continue with Kakao", "로그인에 실패했습니다.": "Login failed.", "다시 시도해주세요.": "Please try again.",
  "물건 이름을 입력해주세요.": "Please enter an item name.", "카테고리를 선택해주세요.": "Please select a category.", "최대 50자 이내로 입력해주세요.": "Please enter no more than 50 characters.", "최대 300자 이내로 입력해주세요.": "Please enter no more than 300 characters.",

  "사용자": "Users", "물품": "Items", "스캔 기록": "Scan history", "관리자 관리": "Admin management", "로그아웃": "Log out", "서비스의 주요 데이터를 확인합니다.": "View key SafeTag service data.", "전체 사용자": "Total users", "전체 물품": "Total items", "전체 스캔": "Total scans", "전체 메시지": "Total messages", "데이터를 불러오지 못했습니다. 다시 시도해주세요.": "Failed to load data. Please try again.", "최근 가입 사용자": "Recently joined users", "최근 물품 등록": "Recently registered items", "최근 스캔": "Recent scans", "최근 메시지": "Recent messages", "최근 활동이 없습니다.": "No recent activity.", "불러오는 중...": "Loading...",
  "등록된 SafeTag 사용자 정보를 조회하고 계정 상태를 관리합니다.": "View registered SafeTag users and manage account status.", "이름, 이메일, 사용자 ID 검색": "Search name, email, or user ID", "검색": "Search", "초기화": "Reset", "전체 상태": "All statuses", "활성": "Active", "비활성": "Inactive", "최신 가입순": "Newest first", "오래된 가입순": "Oldest first", "계정 상태 필터": "Account status filter", "가입일 정렬": "Sort by registration date", "사용자 정보를 불러오는 중...": "Loading user information...", "사용자 정보를 불러오지 못했습니다.": "Failed to load user information.", "검색 결과가 없습니다.": "No search results.", "조건에 맞는 사용자가 없습니다.": "No users match the selected conditions.", "등록된 사용자가 없습니다.": "No registered users.", "상세 →": "Details →", "권한": "Role", "일반 사용자": "Regular user", "관리자": "Administrator", "이름 없음": "No name", "이메일 없음": "No email", "상태": "Status", "물품": "Items", "가입일": "Joined", "이전": "Previous", "다음": "Next", "활성화": "Activate", "비활성화": "Deactivate", "계정 활성화": "Activate account", "계정 비활성화": "Deactivate account", "처리 중...": "Processing...", "현재 로그인한 관리자 계정은 상태를 변경할 수 없습니다.": "The currently signed-in administrator cannot change this account's status.", "관리자 계정은 사용자 계정 상태 변경 대상에서 제외됩니다.": "Administrator accounts are excluded from user status changes.", "최근 활동 없음": "No recent activity", "등록 물품 없음": "No registered items", "최근 30일 내 확인된 물품 활동이 없습니다.": "No item activity was found in the last 30 days.", "현재 등록된 물품이 없습니다.": "There are no registered items.", "사용자 계정을 활성화하시겠습니까?": "Activate this user account?", "사용자 계정을 비활성화하시겠습니까?": "Deactivate this user account?", "다시 활성화하면 사용자가 SafeTag 서비스를 이용할 수 있습니다.": "Reactivating allows the user to use SafeTag again.", "비활성화하면 해당 사용자는 SafeTag 서비스를 정상적으로 이용할 수 없습니다. 기존 데이터는 삭제되지 않습니다.": "Deactivating prevents normal SafeTag use. Existing data is not deleted.", "계정 상태를 변경하지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to change account status. Please try again later.",

  "등록된 SafeTag 물품 정보를 조회합니다.": "View registered SafeTag item information.", "물품명, 물품 ID, 소유자 이름·이메일 검색": "Search item name, item ID, owner name, or email", "전체 상태": "All statuses", "전체 카테고리": "All categories", "물품 정보를 불러오는 중...": "Loading item information...", "물품 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load item information. Please try again later.", "조건에 맞는 물품이 없습니다.": "No items match the selected conditions.", "등록된 물품이 없습니다.": "No registered items.", "소유자": "Owner", "QR": "QR", "등록일": "Registered", "QR 활성": "QR active", "QR 비활성": "QR inactive", "카테고리 없음": "No category", "활성": "Active", "비활성": "Inactive", "물품 상세": "Item details", "등록된 물품의 정보를 조회합니다.": "View information for the registered item.", "← 물품 목록": "← Item list", "등록된 이미지가 없습니다.": "No image uploaded.", "QR 활성 상태": "QR status", "수정일": "Updated", "설명이 없습니다.": "No description.", "물품 ID": "Item ID", "사용자 보기": "View user", "사용자 ID": "User ID", "스캔 기록": "Scan history", "스캔 사용자": "Scanned by", "비로그인": "Not signed in", "위치": "Location", "메모": "Note", "관련 스캔 기록이 없습니다.": "No related scan records.", "관련 메시지": "Related messages", "발신자": "Sender", "비로그인 발신": "Guest sender", "관련 메시지가 없습니다.": "No related messages.",

  "검색 결과가 없습니다.": "No search results.", "메시지 관리": "Message management", "물품별 메시지": "Messages by item", "메시지 정보를 불러오지 못했습니다.": "Failed to load message information.", "메시지가 없습니다.": "No messages.", "메시지 수": "Messages", "최근 메시지": "Latest message", "최근 메시지 시각": "Latest message time", "메시지 검색": "Search messages", "전체 기간": "All time", "오늘": "Today", "최근 7일": "Last 7 days", "최근 30일": "Last 30 days",

  "관리자 계정": "Administrator account", "현재 로그인한 관리자 계정 정보입니다.": "Information about the signed-in administrator account.", "관리자 권한": "Administrator role", "확인되지 않음": "Not verified", "앱 버전": "App version", "사용자 화면에 표시되는 SafeTag 버전을 관리합니다.": "Manage the SafeTag version shown to users.", "현재 버전": "Current version", "새 버전": "New version", "마지막 수정": "Last updated", "마지막 수정자": "Last updated by", "서비스 정보": "Service information", "SafeTag에서 사용하는 기본 연락처입니다.": "SafeTag contact information.", "지원 이메일": "Support email", "신고 이메일": "Report email", "법률 문서 관리": "Legal document management", "SafeTag의 공식 문서를 확인하고 관리자 권한으로 수정합니다.": "View and edit official SafeTag documents as an administrator.", "개인정보 처리방침": "Privacy policy", "버전": "Version", "보기": "View", "수정": "Edit", "다시 시도": "Try again", "법률 문서 바로가기": "Legal document shortcuts", "사용자에게 공개되는 현재 문서를 확인합니다.": "View the current documents published to users.", "도움말 및 지원": "Help & support", "문의 및 신고": "Contact & report", "SafeTag 이용 안내와 문의 방법을 확인합니다.": "Get SafeTag help and contact information.", "자주 묻는 질문과 문제 해결 방법": "Frequently asked questions and troubleshooting", "SafeTag 서비스 이용약관": "SafeTag terms of service", "개인정보 처리 및 보호에 관한 안내": "Information about personal data processing and protection.", "앱 버전은 1~32자 이내로 입력해주세요.": "Enter an app version between 1 and 32 characters.", "앱 버전 정보를 불러오지 못했습니다.": "Failed to load app version information.", "앱 버전 저장에 실패했습니다.": "Failed to save app version.",
  "이용약관 수정": "Edit terms of service", "개인정보 처리방침 수정": "Edit privacy policy", "저장하면 일반 사용자에게 공개되는 문서 내용이 즉시 변경됩니다.": "Saving immediately changes the document shown to users.", "제목": "Title", "본문": "Content", "제목, 버전, 본문은 모두 입력해야 합니다.": "Title, version, and content are required.", "다른 관리자가 문서를 먼저 수정했습니다. 최신 내용을 다시 불러온 후 수정해주세요.": "Another administrator updated this document first. Reload the latest version and try again.",
  "관리자 목록": "Administrator list", "관리자 추가": "Add administrator", "관리자를 검색하세요": "Search administrators", "관리자를 찾을 수 없습니다.": "Administrator not found.", "관리자 권한을 제거하시겠습니까?": "Remove administrator access?", "관리자 권한 제거": "Remove administrator access", "관리자 권한을 제거했습니다.": "Administrator access removed.", "관리자 권한을 추가했습니다.": "Administrator access granted.", "최종 관리자": "Final administrator", "권한 제거": "Remove access", "권한을 변경할 수 없습니다.": "Permissions cannot be changed.", "관리자 권한을 직접 변경할 수 없습니다.": "You cannot change administrator access directly.",
  "Dashboard": "대시보드", "Users": "사용자", "Items": "물품", "Scan history": "스캔 기록", "Messages": "메시지", "Admin management": "관리자 관리", "Settings": "설정", "Log out": "로그아웃",
}

const reverseTranslations = Object.fromEntries(Object.entries(translations).map(([ko, en]) => [en, ko]))

function translateString(value: string, language: AppLanguage) {
  if (language === "ko") return reverseTranslations[value] ?? value
  return translations[value] ?? value
}

function translateDocument(language: AppLanguage) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  let node: Node | null
  while ((node = walker.nextNode())) nodes.push(node as Text)
  for (const textNode of nodes) {
    const parent = textNode.parentElement
    if (!parent || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(parent.tagName)) continue
    const value = textNode.nodeValue ?? ""
    const trimmed = value.trim()
    if (!trimmed) continue
    const translated = translateString(trimmed, language)
    if (translated !== trimmed) textNode.nodeValue = value.replace(trimmed, translated)
  }
  document.querySelectorAll<HTMLElement>("input, textarea, [aria-label], [title]").forEach((element) => {
    for (const attribute of ["placeholder", "aria-label", "title"] as const) {
      const value = element.getAttribute(attribute)
      if (!value) continue
      const translated = translateString(value, language)
      if (translated !== value) element.setAttribute(attribute, translated)
    }
  })
  document.documentElement.lang = language
}

interface LanguageContextValue {
  language: AppLanguage
  setLanguage: (language: AppLanguage) => Promise<void>
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(() => localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "ko")
  const { data: authUser } = useCurrentUser()

  useEffect(() => {
    if (!authUser) {
      setLanguageState("ko")
      return
    }
    let cancelled = false
    supabase.from("users").select("language").eq("id", authUser.id).maybeSingle().then(({ data }) => {
      if (cancelled) return
      const saved = data?.language === "en" ? "en" : "ko"
      setLanguageState(saved)
      localStorage.setItem(STORAGE_KEY, saved)
    })
    return () => { cancelled = true }
  }, [authUser])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language)
    translateDocument(language)
    let mounted = true
    const syncAppVersion = async () => {
      const { data } = await supabase.from("app_settings").select("value").eq("key", "app_version").maybeSingle()
      if (!mounted || !data?.value) return
      const version = data.value
      const versionWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      const versionNodes: Text[] = []
      let node: Node | null
      while ((node = versionWalker.nextNode())) versionNodes.push(node as Text)
      for (const textNode of versionNodes) {
        const value = textNode.nodeValue ?? ""
        if (/^SafeTag v[^·]+· © 2026 SafeTag$/.test(value.trim())) textNode.nodeValue = value.replace(value.trim(), `SafeTag v${version} · © 2026 SafeTag`)
      }
    }
    void syncAppVersion()
    const observer = new MutationObserver(() => {
      translateDocument(language)
      void syncAppVersion()
    })
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    return () => { mounted = false; observer.disconnect() }
  }, [language])

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage: async (next) => {
      const previous = language
      setLanguageState(next)
      localStorage.setItem(STORAGE_KEY, next)
      if (authUser) {
        const { error } = await supabase.from("users").update({ language: next, updated_at: new Date().toISOString() }).eq("id", authUser.id)
        if (error) {
          setLanguageState(previous)
          localStorage.setItem(STORAGE_KEY, previous)
          throw new Error(error.message)
        }
      }
    },
  }), [language, authUser])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

function useCurrentUser() {
  const [user, setUser] = useState<{ id: string } | null>(null)
  useEffect(() => {
    let mounted = true
    supabase.auth.getUser().then(({ data }) => { if (mounted) setUser(data.user ? { id: data.user.id } : null) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ? { id: session.user.id } : null))
    return () => { mounted = false; listener.subscription.unsubscribe() }
  }, [])
  return { data: user }
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error("useLanguage must be used within LanguageProvider")
  return context
}
