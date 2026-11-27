import { useEffect } from "react"
import { useLanguage } from "@/lib/language"
import { UI_TRANSLATIONS, COMPLETE_UI_TRANSLATIONS } from "@/components/language-complete-bridge"

// Strings that are rendered directly by pages/components and are not yet part of
// the shared language dictionary. Keep this list UI-only; user-entered values
// must never be translated.
const EXTRA_TRANSLATIONS: Record<string, string> = {
  "공동 사용": "Shared",
  "자세히 보기": "View details",
  "스캔 위치": "Scan location",
  "물품 확인": "View item",
  "보기": "View",
  "위치": "Location",
  "알 수 없음": "Unknown",
  "등록 한도 도달": "Item limit reached",
  "물건 등록": "Register item",
  "공유 · 양도": "Share · Transfer",
  "물건 검색": "Search items",
  "물건 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load items. Please try again later.",
  "공동 사용 중인 물품을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load shared items. Please try again later.",
  "필터 초기화": "Reset filters",
  "모든 상태": "All statuses",
  "모든 카테고리": "All categories",
  "내 물건": "My Items",
  "검색 결과가 없습니다.": "No search results.",
  "물품 구분": "Item type",
  "필터": "Filters",
  "상태": "Status",
  "카테고리": "Category",

  // Landing page
  "기능": "Features",
  "이용방법": "How it works",
  "도움말": "Help",
  "로그인": "Log in",
  "무료로 시작하기": "Get started for free",
  "무료로 시작하세요": "Start for free",
  "잃어버린 물건,": "Lost something?",
  "다시 찾을 수 있게.": "Find it again.",
  "서비스 둘러보기": "Explore the service",
  "앱 설치 불필요": "No app installation",
  "무료 사용": "Free to use",
  "왜 SafeTag일까요?": "Why SafeTag?",
  "분실물을 더 쉽고 안전하게": "Return lost items more easily and safely",
  "주인에게 돌려줄 수 있도록": "to their owners",
  "필요한 기능만 담았습니다.": "with only the features you need.",
  "개인정보 보호": "Privacy protection",
  "전화번호나 이메일을": "Your phone number or email",
  "직접 공개하지 않아도 됩니다.": "does not need to be shared directly.",
  "빠른 연결": "Fast connection",
  "QR을 스캔하면": "When a QR code is scanned,",
  "주인에게 바로 알려드립니다.": "the owner is notified right away.",
  "앱 설치 없이": "No app required",
  "습득자는 별도의 앱 설치 없이": "Finders do not need to install an app",
  "바로 이용할 수 있습니다.": "to use the service.",
  "간편한 관리": "Easy management",
  "등록한 물건과 QR을": "Manage your registered items and QR codes",
  "한 곳에서 쉽게 관리할 수 있습니다.": "easily in one place.",
  "사용 방법은 간단합니다.": "It's simple to use.",
  "물건 정보를 입력하고": "Enter your item information and",
  "QR을 생성합니다.": "generate a QR code.",
  "QR 부착": "Attach QR",
  "생성된 QR을": "Attach the generated QR code",
  "물건에 붙여주세요.": "to your item.",
  "QR 스캔": "Scan QR",
  "습득자가 QR을 스캔하면": "When a finder scans the QR code,",
  "주인에게 안전하게 연결됩니다.": "they are safely connected to the owner.",
  "다시 찾기": "Get it back",
  "익명으로 연락을 주고받고": "Communicate anonymously",
  "안전하게 물건을 돌려받습니다.": "and safely get your item back.",
  "자주 묻는 질문": "Frequently asked questions",
  "개인정보가 공개되나요?": "Is my personal information exposed?",
  "아니요. SafeTag는 개인정보를 직접 공개하지 않습니다.": "No. SafeTag never directly exposes your personal information.",
  "앱을 설치해야 하나요?": "Do I need to install an app?",
  "아니요. QR 코드만 스캔하면 바로 사용할 수 있습니다.": "No. Just scan the QR code to start using it.",
  "무료인가요?": "Is it free?",
  "네. 기본적인 물건 등록, QR 생성, 분실물 연결 기능은 무료로 이용할 수 있습니다. 앞으로도 누구나 쉽게 사용할 수 있도록 무료 플랜을 제공합니다.": "Yes. Item registration, QR generation, and lost-item connection are free. We will continue to offer a free plan so everyone can use SafeTag easily.",
  "지금 바로 시작해보세요.": "Get started now.",
  "첫 번째 물건을 등록하는 데": "It only takes",
  "1분이면 충분합니다.": "one minute to register your first item.",
  "소중한 물건을 안전하게 지켜드립니다.": "Keeping your valuable items safe.",
  "서비스": "Service",
  "법적 고지": "Legal",
  "신고": "Report",
  "신고하기": "Report",

  // Login / email authentication
  "홈으로": "Home",
  "소중한 물건을": "Keep your valuable items",
  "안전하게 지키세요.": "safe and secure.",
  "SafeTag의 QR 태그 하나로": "With one SafeTag QR tag,",
  "분실물을 빠르게 찾아올 수 있습니다.": "you can quickly recover a lost item.",
  "개인정보 노출 없이 연락 가능": "Contact without exposing personal information",
  "QR 스캔 즉시 주인에게 알림": "Notify the owner immediately after a QR scan",
  "안전한 물품 관리": "Secure item management",
  "환영합니다!": "Welcome!",
  "계속하려면 로그인하거나 새 계정을 만드세요.": "Log in or create a new account to continue.",
  "Google로 계속하기": "Continue with Google",
  "카카오로 계속하기": "Continue with Kakao",
  "네이버로 계속하기": "Continue with Naver",
  "로그인 중...": "Signing in...",
  "또는": "OR",
  "이메일": "Email",
  "비밀번호": "Password",
  "비밀번호를 잊으셨나요?": "Forgot your password?",
  "비밀번호를 입력하세요": "Enter your password",
  "비밀번호 보기": "Show password",
  "비밀번호 숨기기": "Hide password",
  "이메일로 로그인": "Log in with email",
  "이메일 로그인에 실패했습니다.": "Email login failed.",
  "아직 계정이 없나요?": "Don't have an account yet?",
  "이메일로 회원가입": "Sign up with email",
  "로그인 후 최초 이용 시 회원가입 완료 과정에서 SafeTag의": "When you first use SafeTag after logging in, you must separately agree to SafeTag's",
  "및": "and",
  "보안 연결": "Secure connection",
  "회원가입 완료 과정": "signup completion process",
  "이메일 인증 후 SafeTag 이용을 시작할 수 있습니다.": "Verify your email to start using SafeTag.",
  "이름": "Name",
  "이름을 입력하세요": "Enter your name",
  "비밀번호는 8자 이상으로 설정해주세요.": "Password must be at least 8 characters.",
  "8자 이상": "8 or more characters",
  "비밀번호 확인": "Confirm password",
  "비밀번호를 다시 입력하세요": "Enter your password again",
  "비밀번호가 일치하지 않습니다.": "Passwords do not match.",
  "이용약관": "Terms of service",
  "에 동의합니다.": "I agree to the",
  "필수": "Required",
  "처리 중...": "Processing...",
  "회원가입": "Sign up",
  "회원가입을 시작하지 못했습니다.": "Unable to start signup.",
  "비밀번호는 Supabase Auth에서 안전하게 관리됩니다.": "Your password is securely managed by Supabase Auth.",
  "이메일을 확인해주세요": "Check your email",
  "입력하신 이메일": "the email address you entered",
  "으로 인증 메일을 보냈습니다.": "A verification email has been sent to",
  "메일의 인증 버튼을 눌러 회원가입을 완료해주세요.": "Click the verification button in the email to complete signup.",
  "인증 메일이 보이지 않으면 스팸함을 확인해주세요. 메일 발송에는 잠시 시간이 걸릴 수 있습니다.": "If you do not see the verification email, check your spam folder. It may take a few moments to arrive.",
  "인증 메일을 다시 보냈습니다.": "The verification email has been sent again.",
  "인증 메일을 다시 보내지 못했습니다.": "Unable to resend the verification email.",
  "전송 중...": "Sending...",
  "인증 메일 다시 보내기": "Resend verification email",
  "로그인으로 돌아가기": "Back to login",
  "가입한 이메일로 비밀번호 재설정 링크를 보내드립니다.": "We'll send a password reset link to your registered email.",
  "입력한 이메일로 재설정 메일을 보냈습니다. 메일함을 확인해주세요.": "A password reset email was sent to your email. Please check your inbox.",
  "재설정 메일을 보내지 못했습니다.": "Unable to send the reset email.",
  "재설정 메일 보내기": "Send reset email",
  "새 비밀번호 설정": "Set a new password",
  "새 비밀번호를 입력하면 계정 비밀번호가 변경됩니다.": "Enter a new password to change your account password.",
  "비밀번호가 변경되었습니다.": "Your password has been changed.",
  "새 비밀번호로 다시 로그인해주세요.": "Please log in again with your new password.",
  "로그인으로 이동": "Go to login",
  "비밀번호를 변경하지 못했습니다.": "Unable to change the password.",
  "변경 중...": "Updating...",
  "비밀번호 변경": "Change password",

  // Common dynamic/empty-state labels
  "총": "Total",
  "개의 물품": "items",
  "개의 물건": "items",
  "표시됨": "shown",
  "표시 결과": "Results",
  "내 물품 등록": "My item registration",
  "등록 한도": "Item limit",
  "물품 목록": "Item list",
  "물품 목록을 확인하세요.": "View your item list.",
  "검색어를 입력해주세요.": "Please enter a search term.",
  "검색 중...": "Searching...",
  "불러오는 중...": "Loading...",
  "잠시 후 다시 시도해주세요.": "Please try again later.",
  "신고 관리": "Report management", "접수된 신고를 확인하고 처리 상태를 기록합니다.": "Review submitted reports and record their processing status.", "새로고침": "Refresh", "신고 ID / 이메일 / 내용 검색": "Search report ID, email, or content", "신고가 없습니다.": "No reports.", "미처리": "Open", "검토 중": "Under review", "처리 완료": "Resolved", "기각": "Dismissed", "관리자 처리 메모": "Admin processing note", "메모 저장": "Save note",
  "관리자 관리": "Admin management", "관리자 추가": "Add administrator", "해당 관리 영역을 조회할 수 있습니다.": "You can view this admin area.", "해당 영역의 변경 작업을 사용할 수 있습니다.": "You can make changes in this area.", "먼저": "First,", "권한이 필요합니다.": "permission is required.", "권한": "Permissions", "최종 관리자": "Final administrator",
  "점검 모드 관리 권한이 없습니다.": "You do not have permission to manage maintenance mode.", "점검 설정 조회만 가능합니다.": "You can only view maintenance settings.", "전체 점검 설정 변경은 최종 관리자만 할 수 있습니다.": "Only the final administrator can change global maintenance settings.", "QR 공개 페이지 허용": "Allow public QR pages", "전체 점검 중에도 공개 QR 페이지는 기본적으로 이용할 수 있습니다.": "Public QR pages remain available during maintenance by default.", "전체 점검 설정이 저장되었습니다.": "Global maintenance settings saved.", "점검 중 관리자 로그인": "Administrator login during maintenance",
  "QR 재고": "QR inventory", "진행 중 주문": "Open orders", "미처리 신고": "Open reports", "24시간 스캔": "24-hour scans", "주문 / 배송 관리": "Order / shipping management", "24시간 메시지": "24-hour messages", "예약": "Reserved", "배송": "Shipping", "등록": "Registered",
  "QR 스티커": "QR stickers", "실물 SafeTag QR 스티커의 재고와 등록 상태를 관리합니다.": "Manage physical SafeTag QR sticker inventory and registration status.", "QR코드 관리": "QR code management", "물건에 부착할 QR코드를 관리하세요": "Manage the QR code attached to your item", "QR 활성 상태": "QR active status",
  "스캔 위치가 저장되었습니다.": "Scan location saved.", "정확도 약": "Accuracy about", "스캔 기록이 저장되었습니다.": "Scan record saved.", "스캔 기록 저장에 실패했습니다.": "Failed to save scan record.", "스캔 기록이 삭제되었습니다.": "Scan record deleted.", "스캔 기록 삭제에 실패했습니다.": "Failed to delete scan record.",
  "비활성화되었습니다.": "has been deactivated.", "메시지가 전송되었습니다.": "Message sent.", "주인이 확인하면 답변을 보낼 수 있습니다.": "The owner can reply after reviewing it.", "신고가 접수되었습니다.": "Your report has been submitted.", "보내주신 내용을 확인 후 필요한 조치를 진행하겠습니다.": "We will review your submission and take any necessary action.", "랜딩 페이지로 돌아가기": "Back to landing page",
  "계정이 삭제되었습니다.": "Account deleted.", "SafeTag 계정과 연결된 데이터가 삭제되었습니다.": "Data associated with your SafeTag account has been deleted.", "새 비밀번호": "New password", "새 비밀번호 확인": "Confirm new password", "설정으로 돌아가기": "Back to settings", "보안을 위해 다시 로그인해주세요.": "Please log in again for security.",
  "이 QR의 토큰을 새로 발급할까요? 기존 QR은 더 이상 사용할 수 없습니다.": "Issue a new token for this QR? The existing QR will no longer work.", "QR 토큰을 새로 발급했습니다. 기존 인쇄물은 폐기해야 합니다.": "A new QR token has been issued. The existing printed material must be discarded.", "가입된 사용자를 찾을 수 없습니다.": "Registered user not found.", "내 주문 보기": "View my orders", "주문 내역": "Order history", "배송 상태": "Shipping status", "주문 상태": "Order status", "결제 완료": "Payment completed", "배송 준비": "Preparing shipment", "배송 중": "In transit", "배송 완료": "Delivered",
  "서비스 점검 중": "Service maintenance", "서비스를 점검하고 있습니다.": "We are currently performing maintenance.", "잠시 후 다시 이용해주세요.": "Please try again later.", "관리자 로그인": "Administrator login", "서비스 이용을 위해 로그인해주세요.": "Please log in to use the service.", "이전": "Previous", "다음": "Next", "닫기": "Close", "확인": "Confirm", "상세": "Details", "상세 보기": "View details", "뒤로": "Back", "계속": "Continue", "완료": "Done", "재시도": "Retry", "오류": "Error", "성공": "Success", "주의": "Warning",

}

const COMPLETE_UI_TRANSLATIONS: Record<string, string> = {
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
  "지원하지 않는 이미지 형식입니다. JPG, PNG, WEBP 파일만 사용할 수 있습니다.": "Unsupported image format. Only JPG, PNG, and WEBP files are allowed.",
  "위치정보를 사용할 수 없습니다.": "Location information is unavailable.",
  "이 브라우저에서는 위치정보를 사용할 수 없습니다.": "Location information is unavailable in this browser.",
  "메시지를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load messages. Please try again later.",
  "대화를 시작하지 못했습니다. QR 코드를 다시 확인해주세요.": "Could not start the conversation. Please check the QR code again.",
  "대화를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load the conversation. Please try again later.",
  "이미 다른 물건에 등록된 QR 스티커입니다.": "This QR sticker is already registered to another item.",
  "구매 후 배송 처리된 SafeTag QR 스티커만 등록할 수 있습니다.": "Only SafeTag QR stickers that have been shipped after purchase can be registered.",
  "이 SafeTag QR 스티커는 현재 계정에 배송된 스티커가 아닙니다.": "This SafeTag QR sticker was not shipped to the current account.",
  "회원가입을 완료하지 못했습니다.": "Unable to complete signup.",
  "네이버 로그인 인증을 완료하지 못했습니다. 다시 시도해주세요.": "Unable to complete Naver sign-in verification. Please try again.",
  "일회용 또는 임시 이메일 주소는 사용할 수 없습니다. 일반 이메일 주소를 사용해주세요.": "Temporary or disposable email addresses cannot be used. Please use a regular email address.",
  "이미 가입된 이메일입니다. 로그인해주세요.": "This email address is already registered. Please log in.",
  "결제가 취소되었거나 실패했습니다.": "Payment was canceled or failed.",
  "결제가 완료되지 않았습니다": "Payment was not completed",
  "예약된 QR 재고가 다시 판매 가능 상태로 복구되었습니다.": "The reserved QR inventory is available for sale again.",
  "스마트스토어 상품 주소가 아직 설정되지 않았습니다.": "The Smart Store product URL has not been configured yet.",
  "관리자: VITE_SMARTSTORE_PRODUCT_URL 환경변수에 실제 스마트스토어 상품 URL을 설정해주세요.": "Admin: set the actual Smart Store product URL in the VITE_SMARTSTORE_PRODUCT_URL environment variable.",
  "일시적인 오류가 발생했습니다. 페이지를 새로고침해 주세요.": "A temporary error occurred. Please refresh the page.",
  "SafeTag를 불러오지 못했습니다.": "Unable to load SafeTag.",
  "관리자 권한을 확인할 수 없습니다.": "Unable to verify administrator permissions.",
  "현재 관리자 계정에는 이 페이지를 사용할 권한이 없습니다. SafeTag 루트 관리자가 권한을 변경할 수 있습니다.": "Your administrator account does not have permission to use this page. The SafeTag root administrator can change your permissions.",
  "서비스 기능 설정을 저장하지 못했습니다.": "Failed to save service feature settings.",
  "예약 시간을 확인해주세요.": "Please check the scheduled time.",
  "허용 형식: JPG, JPEG, PNG, WEBP · 최대 용량: 5MB": "Allowed formats: JPG, JPEG, PNG, WEBP · Max size: 5MB",
  "이메일은 변경할 수 없습니다.": "Your email address cannot be changed.",
  "내 QR이 스캔되면 SafeTag 알림으로 알려드립니다.": "You will be notified by SafeTag when your QR code is scanned.",
  "SafeTag 로그인에 사용할 비밀번호를 관리합니다.": "Manage the password used to sign in to SafeTag.",
  "SafeTag 자체 비밀번호가 설정되어 있지 않습니다.": "A SafeTag password has not been set.",
  "물품명 또는 메시지 검색": "Search item name or message",
  "등록한 물품을 한곳에서 관리하세요.": "Manage your registered items in one place.",
  "QR 디자인": "QR design",
  "기본형": "Basic",
  "일반 사각형 모듈": "Standard square modules",
  "라운드형": "Rounded",
  "둥근 모서리 모듈": "Rounded modules",
  "도트형": "Dots",
  "원형 점 모듈": "Circular dot modules",
  "물건 등록 시 선택된 디자인은 이후 변경할 수 없습니다.": "The design selected when registering the item cannot be changed later.",
  "QR코드 다운로드": "Download QR code",
  "물건에 부착할 QR코드를 다운로드하세요.": "Download the QR code to attach to your item.",
  "고해상도 PNG": "High-resolution PNG",
  "QR코드 관리": "QR code management",
  "실물 SafeTag QR 스티커의 활성 상태를 관리할 수 있습니다.": "Manage the active status of your physical SafeTag QR sticker.",
  "QR코드 비활성화": "Deactivate QR code",
  "QR코드 활성화": "Activate QR code",
  "비활성화됨": "Deactivated",
  "QR 토큰": "QR token",
  "표시": "Show",
  "숨기기": "Hide",
  "물건을 찾을 수 없습니다": "Item not found",
  "삭제되었거나 접근 권한이 없는 물건입니다.": "This item was deleted or you do not have access to it.",
  "내 물건으로 돌아가기": "Back to My Items",
  "6개의 대화": "6 conversations",
  "대화": "Conversation",
  "대화 목록": "Conversations",
  "대화 내용을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load the conversation. Please try again later.",
  "SafeTag는 QR 코드 하나로": "With one SafeTag QR code,",
  "분실물의 주인과 습득자를 안전하게 연결합니다.": "SafeTag safely connects lost-item owners with finders.",
  "개인정보는 보호하고, 앱 설치 없이 바로 연락할 수 있습니다.": "Your privacy is protected, and you can connect without installing an app.",
  "전화번호나 이메일을 직접 공개하지 않아도 됩니다.": "You do not need to reveal your phone number or email address.",
  "빠른 연결": "Fast connection",
  "QR을 스캔하면 주인에게 바로 알려드립니다.": "Scanning the QR code immediately notifies the owner.",
  "습득자는 별도의 앱 설치 없이 바로 이용할 수 있습니다.": "Finders can use the service without installing an app.",
  "등록한 물건과 QR을 한 곳에서 쉽게 관리할 수 있습니다.": "Easily manage your registered items and QR codes in one place.",
  "배송받기": "Receive your sticker",
  "다시 찾기": "Get it back",
  "QR 스티커는 어떻게 구매하나요?": "How do I buy a QR sticker?",
  "네이버 스마트스토어에서 QR 스티커 상품을 선택하고 결제하면 됩니다. 배송받은 스티커를 물건에 부착한 뒤 SafeTag에서 등록할 수 있습니다.": "Select the SafeTag QR sticker product on Naver Smart Store and complete the purchase. After receiving the sticker, attach it to your item and register it in SafeTag.",
  "SafeTag 서비스 이용과 물건 관리는 무료입니다. 실물 QR 스티커는 제작·배송 비용이 포함된 유료 상품입니다.": "Using SafeTag and managing your items is free. Physical QR stickers are paid products that include production and shipping costs.",
}

const originals = new WeakMap<Text, { original: string; translated: string }>()

function translateText(value: string, t: (key: string) => string) {
  const leading = value.match(/^\s*/)?.[0] ?? ""
  const trailing = value.match(/\s*$/)?.[0] ?? ""
  const core = value.trim()
  if (!core) return value
  if (core === "한국어" || core === "English") return value

  const direct = EXTRA_TRANSLATIONS[core] ?? COMPLETE_UI_TRANSLATIONS[core] ?? t(core)
  if (direct !== core) return `${leading}${direct}${trailing}`

  const greeting = core.match(/^안녕하세요, (.+)님 👋$/)
  if (greeting) return `${leading}Hello, ${greeting[1]} 👋${trailing}`

  const relativeDays = core.match(/^(\d+)일 전$/)
  if (relativeDays) return `${leading}${relativeDays[1]} days ago${trailing}`

  const countPatterns: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
    [/^(\d+)개의\s*물품$/, m => `${m[1]} items`],
    [/^총\s*(\d+)개의\s*물품$/, m => `Total ${m[1]} items`],
    [/^총\s*(\d+)개\s*표시됨$/, m => `Total ${m[1]} items shown`],
    [/^등록한 물품을 한곳에서 관리하세요\.\s*총\s*(\d+)개\s*표시됨$/, m => `Manage your registered items in one place. Total ${m[1]} items shown`],
    [/^총\s*(\d+)개$/, m => `Total ${m[1]}`],
    [/^(\d+)개의\s*대화$/, m => `${m[1]} conversations`],
    [/^(\d+)개의\s*물건$/, m => `${m[1]} items`],
    [/^표시\s*결과\s*(\d+)개$/, m => `${m[1]} results`],
  ]
  for (const [pattern, formatter] of countPatterns) {
    const match = core.match(pattern)
    if (match) return `${leading}${formatter(match)}${trailing}`
  }

  return value
}

export default function LanguageDomBridge() {
  const { language, t } = useLanguage()

  useEffect(() => {
    let restoring = false
    let frame = 0
    const pendingNodes = new Set<Node>()
    const pendingAttributes = new Set<HTMLElement>()

    const isTranslatable = (node: Node): node is Text => {
      if (node.nodeType !== Node.TEXT_NODE) return false
      const parent = node.parentElement
      if (!parent || parent.closest("[data-language-option], [data-no-translate]")) return false
      return !["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "OPTION"].includes(parent.tagName)
    }

    const walk = (root: Node, visit: (node: Text) => void) => {
      if (isTranslatable(root)) visit(root)
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      let current: Node | null
      while ((current = walker.nextNode())) {
        if (isTranslatable(current)) visit(current)
      }
    }

    const translateNode = (node: Text) => {
      const current = node.nodeValue ?? ""
      const previous = originals.get(node)
      // React may reuse a Text node for a different label on a later render.
      // If the DOM no longer contains our last translation, treat it as fresh
      // React-owned content instead of translating stale text from the WeakMap.
      const original = previous && current === previous.translated ? previous.original : current
      const translated = translateText(original, t)
      originals.set(node, { original, translated })
      if (current !== translated) node.nodeValue = translated
    }

    const translateElementAttributes = (element: HTMLElement) => {
      if (element.closest("[data-language-option], [data-no-translate]")) return
      const attributes = [
        { name: "placeholder", original: "languageOriginalPlaceholder", translated: "languageTranslatedPlaceholder" },
        { name: "aria-label", original: "languageOriginalAriaLabel", translated: "languageTranslatedAriaLabel" },
        { name: "title", original: "languageOriginalTitle", translated: "languageTranslatedTitle" },
      ] as const
      for (const attribute of attributes) {
        const value = element.getAttribute(attribute.name)
        if (!value) continue
        const original = element.dataset[attribute.original] ?? value
        if (!element.dataset[attribute.original]) element.dataset[attribute.original] = value
        const translated = translateText(original, t)
        if (translated !== value) {
          element.setAttribute(attribute.name, translated)
          element.dataset[attribute.translated] = "true"
        }
      }
    }

    const restoreAll = () => {
      restoring = true
      walk(document.body, node => {
        const previous = originals.get(node)
        if (previous && node.nodeValue === previous.translated && node.nodeValue !== previous.original) {
          node.nodeValue = previous.original
        }
        if (previous) originals.set(node, { original: previous.original, translated: previous.original })
      })
      document.querySelectorAll<HTMLElement>("[data-language-translated-placeholder], [data-language-translated-aria-label], [data-language-translated-title]").forEach(element => {
        const placeholder = element.dataset.languageOriginalPlaceholder
        const ariaLabel = element.dataset.languageOriginalAriaLabel
        const title = element.dataset.languageOriginalTitle
        if (placeholder !== undefined) element.setAttribute("placeholder", placeholder)
        if (ariaLabel !== undefined) element.setAttribute("aria-label", ariaLabel)
        if (title !== undefined) element.setAttribute("title", title)
        delete element.dataset.languageTranslatedPlaceholder
        delete element.dataset.languageTranslatedAriaLabel
        delete element.dataset.languageTranslatedTitle
      })
      restoring = false
    }

    const flush = () => {
      frame = 0
      if (language === "ko") {
        if (pendingNodes.size || pendingAttributes.size) {
          pendingNodes.clear()
          pendingAttributes.clear()
        }
        return
      }
      const nodes = Array.from(pendingNodes)
      const elements = Array.from(pendingAttributes)
      pendingNodes.clear()
      pendingAttributes.clear()
      nodes.forEach(root => walk(root, translateNode))
      elements.forEach(translateElementAttributes)
    }

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(flush)
    }

    if (language === "ko") {
      restoreAll()
    } else {
      // One initial full pass per language change. Subsequent React updates are
      // translated incrementally, limited to the nodes that actually changed.
      walk(document.body, translateNode)
      document.querySelectorAll<HTMLElement>("body *").forEach(translateElementAttributes)
    }

    const observer = new MutationObserver(mutations => {
      if (restoring) return
      for (const mutation of mutations) {
        if (mutation.type === "characterData") {
          if (isTranslatable(mutation.target)) pendingNodes.add(mutation.target)
          continue
        }
        mutation.addedNodes.forEach(node => pendingNodes.add(node))
        if (mutation.type === "attributes" && mutation.target instanceof HTMLElement) {
          pendingAttributes.add(mutation.target)
        }
      }
      if (pendingNodes.size || pendingAttributes.size) schedule()
    })

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "aria-label", "title"],
    })

    return () => {
      observer.disconnect()
      if (frame) window.cancelAnimationFrame(frame)
      pendingNodes.clear()
      pendingAttributes.clear()
    }
  }, [language, t])

  return null
}
