import { useEffect } from "react"
import { useLanguage } from "@/lib/language"

/**
 * Final UI-only translation layer for strings that still bypass the shared
 * dictionary. This intentionally contains exact UI phrases only so user data
 * (item names, descriptions, names, notes, etc.) is never translated.
 */
const UI_TRANSLATIONS: Record<string, string> = {
  "홈": "Home",
  "메인": "Home",
  "대시보드": "Dashboard",
  "내 물건": "My Items",
  "내 물품": "My Items",
  "물품": "Items",
  "물품 관리": "Item Management",
  "물품 등록": "Register Item",
  "물건 등록": "Register Item",
  "물품 수정": "Edit Item",
  "물품 삭제": "Delete Item",
  "물품 상세": "Item Details",
  "물품 목록": "Item List",
  "물품 찾기": "Find an Item",
  "물품 구분": "Item Type",
  "공동 사용": "Shared",
  "공동 사용 물품": "Shared Items",
  "내 물건만": "My Items Only",
  "메시지": "Messages",
  "메시지 관리": "Message Management",
  "받은 메시지": "Received Messages",
  "보낸 메시지": "Sent Messages",
  "읽음": "Read",
  "읽지 않음": "Unread",
  "안 읽음": "Unread",
  "답장": "Reply",
  "삭제": "Delete",
  "설정": "Settings",
  "계정": "Account",
  "프로필": "Profile",
  "프로필 사진": "Profile photo",
  "도움말 및 지원": "Help & Support",
  "로그아웃": "Log out",
  "알림": "Notifications",
  "언어": "Language",
  "외관": "Appearance",
  "테마": "Theme",
  "라이트": "Light",
  "다크": "Dark",
  "저장": "Save",
  "취소": "Cancel",
  "확인": "Confirm",
  "닫기": "Close",
  "뒤로": "Back",
  "다음": "Next",
  "이전": "Previous",
  "완료": "Done",
  "수정": "Edit",
  "보기": "View",
  "자세히 보기": "View details",
  "검색": "Search",
  "검색어": "Search term",
  "초기화": "Reset",
  "필터": "Filters",
  "필터 초기화": "Reset filters",
  "상태": "Status",
  "카테고리": "Category",
  "전체": "All",
  "전체 상태": "All statuses",
  "모든 상태": "All statuses",
  "전체 카테고리": "All categories",
  "모든 카테고리": "All categories",
  "등록됨": "Registered",
  "분실": "Lost",
  "찾음": "Found",
  "활성": "Active",
  "비활성": "Inactive",
  "활성화": "Activate",
  "비활성화": "Deactivate",
  "사용자": "Users",
  "사용자 관리": "User Management",
  "관리자": "Administrator",
  "관리자 관리": "Admin Management",
  "권한": "Role",
  "일반 사용자": "Regular user",
  "관리자 계정": "Administrator account",
  "관리자 권한": "Administrator role",
  "앱 버전": "App version",
  "법률문서": "Legal documents",
  "법적 고지": "Legal",
  "이용약관": "Terms of Service",
  "개인정보 처리방침": "Privacy Policy",
  "개인정보처리방침": "Privacy Policy",
  "신고": "Report",
  "신고하기": "Report",
  "공유": "Share",
  "양도": "Transfer",
  "공유 · 양도": "Share · Transfer",
  "QR": "QR",
  "QR 코드": "QR code",
  "QR코드": "QR code",
  "QR 스캔": "QR scan",
  "스캔": "Scan",
  "스캔 기록": "Scan history",
  "스캔 위치": "Scan location",
  "위치": "Location",
  "위치 수정": "Edit location",
  "스캔 정보": "Scan information",
  "시간": "Time",
  "날짜": "Date",
  "메모": "Note",
  "소유자": "Owner",
  "발신자": "Sender",
  "수신자": "Recipient",
  "이름": "Name",
  "이메일": "Email",
  "비밀번호": "Password",
  "비밀번호 확인": "Confirm password",
  "새 비밀번호": "New password",
  "비밀번호 변경": "Change password",
  "비밀번호를 잊으셨나요?": "Forgot your password?",
  "로그인": "Log in",
  "회원가입": "Sign up",
  "로그인으로 돌아가기": "Back to login",
  "로그인으로 이동": "Go to login",
  "이메일 인증": "Email verification",
  "이메일 인증 필요": "Email verification required",
  "인증 메일": "Verification email",
  "인증 메일 다시 보내기": "Resend verification email",
  "회원가입 완료": "Signup complete",
  "이메일을 확인해주세요": "Check your email",
  "환영합니다!": "Welcome!",
  "이메일로 로그인": "Log in with email",
  "이메일로 회원가입": "Sign up with email",
  "Google로 로그인": "Continue with Google",
  "카카오로 로그인": "Continue with Kakao",
  "네이버로 로그인": "Continue with Naver",
  "Google로 계속하기": "Continue with Google",
  "카카오로 계속하기": "Continue with Kakao",
  "네이버로 계속하기": "Continue with Naver",
  "회원가입을 시작하지 못했습니다.": "Unable to start signup.",
  "이메일 로그인에 실패했습니다.": "Email login failed.",
  "로그인에 실패했습니다.": "Login failed.",
  "로그인이 필요합니다.": "Please log in.",
  "권한이 없습니다.": "You do not have permission.",
  "저장에 실패했습니다.": "Failed to save.",
  "삭제에 실패했습니다.": "Failed to delete.",
  "물품을 찾을 수 없습니다.": "Item not found.",
  "검색 결과가 없습니다.": "No search results.",
  "결과가 없습니다.": "No results.",
  "메시지가 없습니다.": "No messages.",
  "알림이 없습니다.": "No notifications.",
  "관련 메시지가 없습니다.": "No related messages.",
  "관련 스캔 기록이 없습니다.": "No related scan records.",
  "등록된 물건이 없습니다.": "No registered items.",
  "등록된 물품이 없습니다.": "No registered items.",
  "등록 물품 없음": "No registered items",
  "최근 활동 없음": "No recent activity",
  "최근 활동이 없습니다.": "No recent activity.",
  "불러오는 중...": "Loading...",
  "처리 중...": "Processing...",
  "저장 중...": "Saving...",
  "전송 중...": "Sending...",
  "변경 중...": "Updating...",
  "검색 중...": "Searching...",
  "다시 시도해주세요.": "Please try again.",
  "잠시 후 다시 시도해주세요.": "Please try again later.",
  "오류가 발생했습니다.": "An error occurred.",
  "알 수 없음": "Unknown",
  "없음": "None",
  "선택사항": "Optional",
  "필수": "Required",
  "안내": "Notice",
  "물건 이름": "Item name",
  "물품명": "Item name",
  "설명": "Description",
  "색상": "Color",
  "사진": "Photo",
  "사진 업로드": "Upload photo",
  "사진 변경": "Change photo",
  "사진 삭제": "Delete photo",
  "기본 정보": "Basic information",
  "추가 정보": "Additional information",
  "미리보기": "Preview",
  "카테고리 없음": "No category",
  "전자기기": "Electronics",
  "의류": "Clothing",
  "가방": "Bags",
  "지갑": "Wallets",
  "열쇠": "Keys",
  "귀중품": "Valuables",
  "기타": "Other",
  "등록일": "Registered",
  "수정일": "Updated",
  "가입일": "Joined",
  "마지막 수정": "Last updated",
  "마지막 수정자": "Last updated by",
  "현재 버전": "Current version",
  "새 버전": "New version",
  "다운로드": "Download",
  "인쇄": "Print",
  "물품 ID": "Item ID",
  "사용자 ID": "User ID",
  "소유자 이름": "Owner name",
  "스캔 사용자": "Scanned by",
  "비로그인": "Not signed in",
  "비로그인 발신": "Guest sender",
  "내 물품 등록": "My item registration",
  "등록 한도": "Item limit",
  "표시 결과": "Results",
  "총": "Total",
  "개의 물품": "items",
  "개의 물건": "items",
  "표시됨": "shown",
  "서비스": "Service",
  "도움말": "Help",
  "기능": "Features",
  "이용방법": "How it works",
  "서비스 둘러보기": "Explore the service",
  "무료로 시작하기": "Get started for free",
  "무료 사용": "Free to use",
  "앱 설치 불필요": "No app installation",
  "자주 묻는 질문": "Frequently asked questions",
  "문의하기": "Contact us",
  "홈으로": "Home",
}

const korean = /[가-힣]/
const originals = new WeakMap<Text, string>()

export default function LanguageCompleteBridge() {
  const { language } = useLanguage()

  useEffect(() => {
    if (language !== "en") return

    const translate = (node: Text) => {
      const original = originals.get(node) ?? node.nodeValue ?? ""
      if (!originals.has(node)) originals.set(node, original)
      const parent = node.parentElement
      if (parent?.closest("[data-language-option], [data-no-translate]")) return
      const value = original.trim()
      if (!value || !korean.test(value)) return
      const translated = UI_TRANSLATIONS[value]
      if (translated && node.nodeValue !== translated) {
        const leading = original.match(/^\s*/)?.[0] ?? ""
        const trailing = original.match(/\s*$/)?.[0] ?? ""
        node.nodeValue = `${leading}${translated}${trailing}`
      }
    }

    const scan = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      let node: Node | null = walker.nextNode()
      while (node) {
        const parent = (node as Text).parentElement
        if (parent && !["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "OPTION"].includes(parent.tagName)) {
          translate(node as Text)
        }
        node = walker.nextNode()
      }
    }

    const observer = new MutationObserver(mutations => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach(node => {
          if (node.nodeType === Node.TEXT_NODE) translate(node as Text)
          else scan(node)
        })
        if (mutation.type === "characterData") translate(mutation.target as Text)
      }
    })

    scan(document.body)
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [language])

  return null
}
