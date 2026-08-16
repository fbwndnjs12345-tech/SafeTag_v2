import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { supabase } from "@/lib/supabase"

export type AppLanguage = "ko" | "en"

const STORAGE_KEY = "safetag-language"

const translations: Record<string, string> = {
  "대시보드": "Dashboard", "내 물건": "My Items", "메시지": "Messages", "물건 등록": "Register Item", "설정": "Settings", "접기": "Collapse",
  "안녕하세요,": "Hello,", "빠른 실행": "Quick actions", "최근 활동": "Recent activity", "전체 보기": "View all", "최근 등록 물건": "Recently registered items",
  "등록된 물건": "Registered items", "분실 중": "Lost", "찾은 물건": "Recovered", "QR 스캔": "QR scans", "전체": "All", "확인 필요": "Needs attention", "아직 없음": "None yet",
  "물건 등록": "Register item", "새 물건에 QR 태그 달기": "Add a QR tag to a new item", "등록된 물건 관리하기": "Manage your registered items", "프로필 및 설정 관리": "Manage your profile and settings",
  "분실 물건이 있습니다": "You have lost items", "확인": "View", "QR 스캔을 기다리는 중입니다.": "Waiting for a QR scan.",
  "아직 활동 내역이 없습니다.": "No activity yet.", "QR 스캔, 알림, 메시지 같은 실제 활동이 생기면 여기에 표시됩니다.": "QR scans, notifications, and messages will appear here when they happen.",
  "등록된 물건이 없습니다.": "No registered items.", "첫 물건 등록하기": "Register your first item", "오늘": "Today", "어제": "Yesterday", "일 전": "days ago",
  "설정": "Settings", "계정 및 앱 설정을 관리하세요": "Manage your account and app settings", "프로필": "Profile", "이름과 아바타를 변경할 수 있습니다.": "Change your name and avatar.",
  "아바타 변경": "Change avatar", "이름": "Name", "이름을 입력하세요": "Enter your name", "이메일": "Email", "Google 연동": "Google connected", "Google 계정 이메일은 변경할 수 없습니다.": "Your Google account email cannot be changed.",
  "저장": "Save", "저장 중...": "Saving...", "프로필이 저장되었습니다.": "Profile saved.", "저장에 실패했습니다.": "Failed to save.", "로그인이 필요합니다.": "Please log in.",
  "외관": "Appearance", "테마": "Theme", "라이트 / 다크 모드": "Light / dark mode", "언어": "Language", "앱 표시 언어": "App display language", "한국어": "Korean", "English": "English",
  "알림": "Notifications", "알림 설정을 관리하세요.": "Manage notification settings.", "이메일 알림": "Email notifications", "QR 스캔 시 이메일 알림": "Email notifications for QR scans", "푸시 알림": "Push notifications", "앱 푸시 알림 수신": "Receive push notifications", "QR 스캔 알림": "QR scan notifications", "내 QR 스캔 시 즉시 알림": "Notify me when my QR is scanned",
  "개인정보 및 보안": "Privacy & security", "비밀번호 변경": "Change password", "2단계 인증": "Two-factor authentication", "추가 보안 레이어": "Additional security layer", "미설정": "Not set", "개인정보처리방침": "Privacy policy",
  "계정": "Account", "도움말 및 지원": "Help & support", "로그아웃": "Log out", "계정 삭제": "Delete account", "계정을 삭제하시겠어요?": "Delete your account?", "취소": "Cancel", "계정을 삭제하면 모든 데이터가 영구적으로 삭제됩니다.": "Deleting your account permanently removes all data.", "등록된 물건, QR코드, 활동 내역이 모두 사라지며 복구할 수 없습니다.": "Your items, QR codes, and activity history will be permanently deleted and cannot be recovered.",
  "물건 등록": "Register item", "새 물건에 QR 태그를 달아보세요": "Add a QR tag to a new item", "등록 완료!": "Registration complete!", "성공적으로 등록되었습니다.": "was registered successfully.", "QR코드가 생성되어 물건에 부착할 수 있습니다.": "A QR code has been generated and can be attached to the item.", "QR코드 보기": "View QR code", "다른 물건 등록": "Register another item", "내 물건 목록으로 이동": "Go to My Items",
  "사진 업로드": "Photo upload", "선택사항": "Optional", "물건 사진을 업로드하면 분실 시 더 쉽게 찾을 수 있어요.": "Uploading a photo makes a lost item easier to identify.", "사진 삭제": "Delete photo", "사진 변경": "Change photo", "드래그하거나 클릭하여 업로드": "Drag or click to upload", "기본 정보": "Basic information", "물건 이름": "Item name", "설명": "Description", "카테고리": "Category", "카테고리를 선택하세요": "Select a category", "추가 정보": "Additional information", "색상": "Color", "미리보기": "Preview", "카테고리 없음": "No category", "등록됨": "Registered", "안내": "Notice",
  "전자기기": "Electronics", "의류": "Clothing", "가방": "Bags", "지갑": "Wallets", "열쇠": "Keys", "귀중품": "Valuables", "기타": "Other",
  "수정": "Edit", "삭제": "Delete", "저장되었습니다.": "Saved.", "삭제되었습니다.": "Deleted.", "물건 수정": "Edit item", "수정 취소": "Cancel edit", "수정 저장": "Save changes",
  "메시지": "Messages", "새 메시지가 도착했습니다": "You have a new message", "새 메시지를 확인해보세요.": "Check your new message.", "메시지가 없습니다.": "No messages.", "메시지를 입력하세요": "Type a message", "전송": "Send",
  "알림이 없습니다.": "No notifications.", "모두 읽음": "Mark all as read", "읽음": "Read", "안 읽음": "Unread", "방금 전": "Just now",
  "QR 코드가 스캔되었습니다": "Your QR code was scanned", "QR 코드": "QR code", "다운로드": "Download", "인쇄": "Print", "스캔": "Scan",
  "도움말 및 지원": "Help & support", "자주 묻는 질문": "Frequently asked questions", "문의하기": "Contact us", "이용약관": "Terms of service",
  "로그인": "Log in", "Google로 로그인": "Continue with Google", "카카오로 로그인": "Continue with Kakao", "로그인에 실패했습니다.": "Login failed.", "다시 시도해주세요.": "Please try again.",
  "물건 이름을 입력해주세요.": "Please enter an item name.", "카테고리를 선택해주세요.": "Please select a category.", "최대 50자 이내로 입력해주세요.": "Please enter no more than 50 characters.", "최대 300자 이내로 입력해주세요.": "Please enter no more than 300 characters.",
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
    if (translated !== trimmed) {
      textNode.nodeValue = value.replace(trimmed, translated)
    }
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
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === "en" ? "en" : "ko"
  })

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
    const observer = new MutationObserver(() => translateDocument(language))
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [language])

  useEffect(() => {
    const handleLanguageClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      const button = target?.closest("button")
      const text = button?.textContent?.trim()
      if (text === "한국어" || text === "Korean") void setLanguage(text === "한국어" ? "ko" : "ko")
      if (text === "English") void setLanguage("en")
    }
    document.addEventListener("click", handleLanguageClick)
    return () => document.removeEventListener("click", handleLanguageClick)
  })

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage: async (next) => {
      setLanguageState(next)
      localStorage.setItem(STORAGE_KEY, next)
      if (authUser) {
        const { error } = await supabase.from("users").update({ language: next, updated_at: new Date().toISOString() }).eq("id", authUser.id)
        if (error) throw new Error(error.message)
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
