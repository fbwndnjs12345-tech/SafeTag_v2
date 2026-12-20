import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { supabase } from "@/lib/supabase"

export type AppLanguage = "ko" | "en"

const STORAGE_KEY = "safetag_lang"
const LEGACY_STORAGE_KEY = "safetag-language"

function readStoredLanguage(): AppLanguage {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY)
    return stored === "en" ? "en" : "ko"
  } catch {
    return "ko"
  }
}

function persistLanguage(language: AppLanguage) {
  try {
    window.localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // Storage can be unavailable in private browsing or restricted webviews.
  }
}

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
  "사용자": "Users", "물품": "Items", "스캔 기록": "Scan history", "관리자 관리": "Admin management", "서비스의 주요 데이터를 확인합니다.": "View key SafeTag service data.", "전체 사용자": "Total users", "전체 물품": "Total items", "전체 스캔": "Total scans", "전체 메시지": "Total messages", "데이터를 불러오지 못했습니다. 다시 시도해주세요.": "Failed to load data. Please try again.", "최근 가입 사용자": "Recently joined users", "최근 물품 등록": "Recently registered items", "최근 스캔": "Recent scans", "최근 메시지": "Recent messages", "최근 활동이 없습니다.": "No recent activity.", "불러오는 중...": "Loading...",
  "등록된 SafeTag 사용자 정보를 조회하고 계정 상태를 관리합니다.": "View registered SafeTag users and manage account status.", "이름, 이메일, 사용자 ID 검색": "Search name, email, or user ID", "검색": "Search", "초기화": "Reset", "전체 상태": "All statuses", "활성": "Active", "비활성": "Inactive", "최신 가입순": "Newest first", "오래된 가입순": "Oldest first", "계정 상태 필터": "Account status filter", "가입일 정렬": "Sort by registration date", "사용자 정보를 불러오는 중...": "Loading user information...", "사용자 정보를 불러오지 못했습니다.": "Failed to load user information.", "검색 결과가 없습니다.": "No search results.", "조건에 맞는 사용자가 없습니다.": "No users match the selected conditions.", "등록된 사용자가 없습니다.": "No registered users.", "상세 →": "Details →", "권한": "Role", "일반 사용자": "Regular user", "관리자": "Administrator", "이름 없음": "No name", "이메일 없음": "No email", "상태": "Status", "가입일": "Joined", "이전": "Previous", "다음": "Next", "활성화": "Activate", "비활성화": "Deactivate", "계정 활성화": "Activate account", "계정 비활성화": "Deactivate account", "처리 중...": "Processing...", "현재 로그인한 관리자 계정은 상태를 변경할 수 없습니다.": "The currently signed-in administrator cannot change this account's status.", "관리자 계정은 사용자 계정 상태 변경 대상에서 제외됩니다.": "Administrator accounts are excluded from user status changes.", "최근 활동 없음": "No recent activity", "등록 물품 없음": "No registered items", "최근 30일 내 확인된 물품 활동이 없습니다.": "No item activity was found in the last 30 days.", "현재 등록된 물품이 없습니다.": "There are no registered items.", "사용자 계정을 활성화하시겠습니까?": "Activate this user account?", "사용자 계정을 비활성화하시겠습니까?": "Deactivate this user account?", "다시 활성화하면 사용자가 SafeTag 서비스를 이용할 수 있습니다.": "Reactivating allows the user to use SafeTag again.", "비활성화하면 해당 사용자는 SafeTag 서비스를 정상적으로 이용할 수 없습니다. 기존 데이터는 삭제되지 않습니다.": "Deactivating prevents normal SafeTag use. Existing data is not deleted.", "계정 상태를 변경하지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to change account status. Please try again later.",
  "등록된 SafeTag 물품 정보를 조회합니다.": "View registered SafeTag item information.", "물품명, 물품 ID, 소유자 이름·이메일 검색": "Search item name, item ID, owner name, or email", "전체 카테고리": "All categories", "물품 정보를 불러오는 중...": "Loading item information...", "물품 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load item information. Please try again later.", "조건에 맞는 물품이 없습니다.": "No items match the selected conditions.", "소유자": "Owner", "QR": "QR", "등록일": "Registered", "QR 활성": "QR active", "QR 비활성": "QR inactive", "물품 상세": "Item details", "등록된 물품의 정보를 조회합니다.": "View information for the registered item.", "← 물품 목록": "← Item list", "등록된 이미지가 없습니다.": "No image uploaded.", "QR 활성 상태": "QR status", "수정일": "Updated", "설명이 없습니다.": "No description.", "물품 ID": "Item ID", "사용자 보기": "View user", "사용자 ID": "User ID", "스캔 사용자": "Scanned by", "비로그인": "Not signed in", "위치": "Location", "메모": "Note", "관련 스캔 기록이 없습니다.": "No related scan records.", "관련 메시지": "Related messages", "발신자": "Sender", "비로그인 발신": "Guest sender", "관련 메시지가 없습니다.": "No related messages.",
  "메시지 관리": "Message management", "물품별 메시지": "Messages by item", "메시지 정보를 불러오지 못했습니다.": "Failed to load message information.", "메시지 수": "Messages", "최근 메시지 시각": "Latest message time", "메시지 검색": "Search messages", "전체 기간": "All time", "최근 7일": "Last 7 days", "최근 30일": "Last 30 days",
  "관리자 계정": "Administrator account", "현재 로그인한 관리자 계정 정보입니다.": "Information about the signed-in administrator account.", "관리자 권한": "Administrator role", "확인되지 않음": "Not verified", "앱 버전": "App version", "사용자 화면에 표시되는 SafeTag 버전을 관리합니다.": "Manage the SafeTag version shown to users.", "현재 버전": "Current version", "새 버전": "New version", "마지막 수정": "Last updated", "마지막 수정자": "Last updated by", "서비스 정보": "Service information", "SafeTag에서 사용하는 기본 연락처입니다.": "SafeTag contact information.", "지원 이메일": "Support email", "신고 이메일": "Report email", "법률 문서 관리": "Legal document management", "SafeTag의 공식 문서를 확인하고 관리자 권한으로 수정합니다.": "View and edit official SafeTag documents as an administrator.", "개인정보 처리방침": "Privacy policy", "버전": "Version", "보기": "View", "법률 문서 바로가기": "Legal document shortcuts", "사용자에게 공개되는 현재 문서를 확인합니다.": "View the current documents published to users.", "문의 및 신고": "Contact & report", "SafeTag 이용 안내와 문의 방법을 확인합니다.": "Get SafeTag help and contact information.", "자주 묻는 질문과 문제 해결 방법": "Frequently asked questions and troubleshooting", "SafeTag 서비스 이용약관": "SafeTag terms of service", "개인정보 처리 및 보호에 관한 안내": "Information about personal data processing and protection.", "앱 버전은 1~32자 이내로 입력해주세요.": "Enter an app version between 1 and 32 characters.", "앱 버전 정보를 불러오지 못했습니다.": "Failed to load app version information.",
  "이용약관 수정": "Edit terms of service", "개인정보 처리방침 수정": "Edit privacy policy", "저장하면 일반 사용자에게 공개되는 문서 내용이 즉시 변경됩니다.": "Saving immediately changes the document shown to users.", "제목": "Title", "본문": "Content", "제목, 버전, 본문은 모두 입력해야 합니다.": "Title, version, and content are required.", "다른 관리자가 문서를 먼저 수정했습니다. 최신 내용을 다시 불러온 후 수정해주세요.": "Another administrator updated this document first. Reload the latest version and try again.",
  "최종 관리자": "Final administrator", "권한 제거": "Remove access", "권한을 변경할 수 없습니다.": "Permissions cannot be changed.",
  "안녕하세요": "Hello",
  "SafeTag에서 내 물건과 분실물 정보를 한눈에 관리하세요.": "Manage your items and lost-item information in one place with SafeTag.",
  "SafeTag QR 스티커가 필요하신가요?": "Need a SafeTag QR sticker?",
  "실물 QR 스티커를 주문하고 배송받은 뒤 물건에 부착하세요.": "Order a physical QR sticker, receive it, and attach it to your item.",
  "QR 구매": "Buy QR",
  "의 QR 스캔을 기다리는 중입니다.": "is waiting for a QR scan.",
  "등록한 물품을 한곳에서 관리하세요.": "Manage your registered items in one place.",
  "공유 · 양도": "Share · Transfer",
  "공동 사용 중인 물품을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load shared items. Please try again later.",
  "물건 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load the item list. Please try again later.",
  "물품 검색": "Search items",
  "물건 이름, 설명 또는 소유자 검색...": "Search item name, description, or owner...",
  "물품 구분": "Item type",
  "상세 필터": "Advanced filters",
  "모든 상태": "All statuses",
  "모든 카테고리": "All categories",
  "필터 초기화": "Reset filters",
  "아직 등록된 물건이 없습니다.": "You have not registered any items yet.",
  "QR코드로 물건을 안전하게 지켜보세요. 첫 물건을 등록하고 나만의 QR 태그를 만들어보세요.": "Protect your items with QR codes. Register your first item and create your own QR tag.",
  "검색어나 필터 조건을 변경해보세요.": "Try changing your search term or filter.",
  "전체 활동": "All activity",
  "내 물건과 관련된 전체 활동 내역입니다.": "All activity related to your items.",
  "활동 내역을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load activity. Please try again later.",
  "QR 스캔이나 알림 같은 실제 활동이 생기면 여기에 표시됩니다.": "Activity such as QR scans and notifications will appear here.",
  "스캔 위치 보기": "View scan location",
  "위치 정보 없음": "No location information",
  "물품을 선택하면 해당 물품의 대화를 확인할 수 있습니다.": "Select an item to view its conversations.",
  "대화 목록": "Conversations",
  "대화": "Conversation",
  "습득자": "Finder",
  "습득자가 메시지를 보내면 이곳에서 대화를 확인할 수 있습니다.": "Conversations will appear here when a finder sends a message.",
  "물품 목록": "Item list",
  "이 물품과 연결된 습득자별 대화입니다.": "Conversations with finders connected to this item.",
  "물품명 또는 메시지 검색": "Search item name or message",
  "계정과 SafeTag 사용 환경을 관리하세요.": "Manage your account and SafeTag preferences.",
  "SafeTag의 문제나 콘텐츠를 신고합니다": "Report problems or content on SafeTag",
  "문의처": "Contact",
  "서비스 이용 안내": "Service guide",
  "이용 안내": "Usage guide",
  "세션": "Session",
  "최근 등록한 물건": "Recently registered items",
  "내 물건을 안전하게 관리하세요.": "Manage your items securely.",
  "등록한 물건을 한눈에 확인하고 관리할 수 있습니다.": "View and manage all your registered items in one place.",
  "물건을 등록하고 QR 코드를 관리하세요.": "Register items and manage their QR codes.",
  "최근 활동과 알림을 확인하세요.": "Check your recent activity and notifications.",
  "QR 코드가 스캔되면 알림을 받을 수 있습니다.": "Get notified when your QR code is scanned.",
  "현재 세션": "Current session",
  "로그인 상태": "Sign-in status",
  "안전한 서비스 이용을 위해 추가 인증이 필요합니다.": "Additional verification is required to use the service securely.",
  "비밀번호 재설정": "Password reset",
  "비밀번호 재설정 메일": "Password reset email",
  "비밀번호 재설정 링크": "Password reset link",
  "비밀번호 재설정 메일을 보내지 못했습니다. 잠시 후 다시 시도해주세요.": "We couldn't send the password reset email. Please try again later.",
  "비밀번호 재설정 링크를 보내드립니다.": "We'll send you a password reset link.",
  "비밀번호를 잊으셨나요?": "Forgot your password?",
  "새 비밀번호 설정": "Set a new password",
  "새 비밀번호": "New password",
  "새 비밀번호 확인": "Confirm new password",
  "새 비밀번호를 입력하면 SafeTag 비밀번호가 변경됩니다.": "Enter a new password to change your SafeTag password.",
  "새 비밀번호로 다시 로그인해주세요.": "Please sign in again with your new password.",
  "비밀번호가 변경되었습니다.": "Your password has been changed.",
  "비밀번호를 변경하지 못했습니다.": "We couldn't change your password.",


  "액세서리": "Accessories",
  "자전거": "Bicycles",
  "반려동물": "Pets",
  "스포츠 용품": "Sports equipment",
  "스포츠용품": "Sports equipment",
  "QR코드가 비활성화되었습니다.": "The QR code has been deactivated.",
  "QR코드가 활성화되었습니다.": "The QR code has been activated.",
  "QR코드 상태 변경에 실패했습니다.": "Failed to change the QR code status.",
  "등록한 물품을 한곳에서 관리하세요. 총 4개 표시됨": "Manage your registered items in one place. Total 4 items shown",
  "전화번호나 이메일을\n직접 공개하지 않아도 됩니다.": "You do not need to reveal\nyour phone number or email address.",
  "QR을 스캔하면\n주인에게 바로 알려드립니다.": "Scanning the QR code\nimmediately notifies the owner.",
  "습득자는 별도의 앱 설치 없이\n바로 이용할 수 있습니다.": "Finders can use the service\nwithout installing an app.",
  "등록한 물건과 QR을\n한 곳에서 쉽게 관리할 수 있습니다.": "Easily manage your registered items and QR codes\nin one place.",
  "SafeTag QR 스티커를\n온라인으로 주문합니다.": "Order a SafeTag QR sticker\nonline.",
  "결제 후 배송된\nQR 스티커를 확인합니다.": "Check the QR sticker\nafter payment and delivery.",
  "스티커의 QR을 스캔해\n내 물건을 등록합니다.": "Scan the sticker's QR code\nto register your item.",
  "습득자가 QR을 스캔하면\n안전하게 연락할 수 있습니다.": "When a finder scans the QR code,\nyou can connect safely.",
  "QR 스티커 구매": "Buy QR sticker",
  "소중한 물건을 안전하게 지켜드립니다.": "Keeping your belongings safe.",
  "무료로 시작하세요": "Start for free",
  "잃어버린 물건,": "Lost something?",
  "다시 찾을 수 있게.": "Make it easier to find.",
  "개인정보는 보호하고, 앱 설치 없이 바로 연락할 수 있습니다.": "Your privacy stays protected, and no app installation is required.",
  "서비스 둘러보기": "Explore the service",
  "왜 SafeTag일까요?": "Why SafeTag?",
  "분실물을 더 쉽고 안전하게\n주인에게 돌려줄 수 있도록\n필요한 기능만 담았습니다.": "Everything you need to return lost items safely and easily.\nNo unnecessary complexity.",
  "사용 방법은 간단합니다.": "How it works",
  "지금 바로 시작해보세요.": "Get started today.",
  "첫 번째 물건을 등록하는 데\n1분이면 충분합니다.": "It only takes a minute to register your first item.",
  "법적 고지": "Legal",
  "신고": "Report",

  "QR코드가 비활성화되어 있습니다": "The QR code is currently deactivated.",
  "지금은 이 QR코드를 스캔해도 정보가 표시되지 않습니다. 다시 사용하려면 활성화하세요.": "This QR code will not display any information while deactivated. Activate it to use it again.",

  "도움말": "Help",
  "물건 정보 불러오는 중": "Loading item information",
  "QR 코드를 다시 스캔하거나 코드를 직접 입력해 주세요.": "Scan the QR code again or enter the code manually.",
  "코드를 직접 입력": "Enter code manually",
  "계속": "Continue",
  "제보를 전송하지 못했습니다. 다시 시도해 주세요.": "Couldn't send the report. Please try again.",
  "위치를 공유하지 못했습니다.": "Couldn't share your location.",
  "아직 주인이 등록하지 않은 태그예요": "This tag hasn't been registered by its owner yet.",
  "이 QR은 아직 물품에 연결되지 않았어요. 소유자가 등록하면 제보를 받을 수 있어요.": "This QR code isn't linked to an item yet. The owner can receive reports after registration.",
  "내 스티커라면 등록하기": "Register this sticker",
  "사용할 수 없는 QR 태그예요": "This QR tag is unavailable",
  "QR 태그가 비활성화되었거나 만료됐어요. 담당자에게 확인해 주세요.": "This QR tag is inactive or expired. Please contact the person responsible.",
  "물품 정보를 불러오지 못했어요": "Couldn't load item information",
  "네트워크 연결을 확인한 뒤 다시 시도해 주세요.": "Check your network connection and try again.",
  "다시 시도": "Try again",
  "내 소지품 미리보기입니다. 제보는 전송되지 않아요.": "This is a preview of your item. Reports won't be sent.",
  "이미 주인에게 돌아갔어요. 고맙습니다.": "This item has already been returned. Thank you.",
  "물품 정보": "Item information",
  "빠른 제보": "Quick report",
  "제가 갖고 있어요": "I'm holding it",
  "안내데스크·경비실에 맡겼어요": "I left it at a help desk or security",
  "경찰서에 맡길게요": "I'll leave it at a police station",
  "직접 쓰기": "Write a message",
  "위치 공유": "Share location",
  "위치는 주인에게만 전달돼요": "Your location is shared only with the owner",
  "관련 안내": "Information links",
  "신고하기": "Report a problem",
  "주인의 메모": "Owner's note",
  "더 보기": "Show more",
  "위치를 공유할까요?": "Share your location?",
  "지금 위치를 한 번만, 대략적으로 주인에게 보내요": "Share an approximate one-time location with the owner.",
  "나중에": "Not now",
  "허용하고 보내기": "Allow and send",
  "전송 중…": "Sending…",
  "주인이 지금 찾고 있어요": "The owner is looking for this item",
  "QR 링크 전체 붙여넣기": "Paste the full QR link",
  "QR 코드가 포함된 전체 링크를 붙여넣어 주세요.": "Paste the complete link that contains the QR code.",
  "QR 링크 전체를 붙여넣어 주세요.": "Paste the full QR link.",
  "감사 사례 약속": "A thank-you offer is noted",
  "위치 권한이 거부됐어요. 위치 없이 제보하거나 장소를 글로 적어 보낼 수 있어요.": "Location permission was denied. You can still report without location or type the place.",
  "위치 확인 시간이 초과됐어요. 장소를 글로 적어 보낼 수 있어요.": "Location request timed out. You can type the place instead.",
  "이 브라우저에서는 위치를 사용할 수 없어요. 장소를 글로 적어 보낼 수 있어요.": "Location isn't available in this browser. You can type the place instead.",
  "발견 장소를 글로 적기": "Type where you found it",
  "예: 서울역 2층 안내데스크": "e.g. Main station, level 2 help desk",
  "글로 위치 보내기": "Send place as text",
  "잘못된 QR 코드예요": "This QR code is invalid",
  "QR 링크를 다시 확인하거나 전체 링크를 붙여넣어 주세요.": "Check the QR link or paste the complete link.",
  "조직 QR 접수": "Organization QR intake",
  "조직 QR": "Organization QR",
  "조직 분실물 안내": "Organization lost and found",
  "어떤 도움이 필요하신가요?": "How can we help?",
  "물건을 주웠어요": "I found an item",
  "제 물건을 찾아요": "I'm looking for my item",
  "이 QR은 습득물 접수용입니다. 반환 요청은 물품 QR에서 진행해 주세요.": "This QR is for found-item reports. Use an item QR to request a return.",
  "이 QR은 반환 요청용입니다. 습득물 접수는 장소 QR에서 진행해 주세요.": "This QR is for return requests. Use a location QR to report a found item.",
  "선택으로 돌아가기": "Back to choices",
  "습득물 접수가 완료됐어요": "Found-item report submitted",
  "반환 요청이 접수됐어요": "Return request submitted",
  "담당자가 접수 내용을 확인한 뒤 처리합니다.": "The organization team will review your report.",
  "조직 담당자가 소유 확인 후 연락드립니다.": "The organization team will contact you after reviewing ownership.",
  "접수 번호": "Reference number",
  "QR 정보를 확인하지 못했어요": "Couldn't verify this QR code",
  "QR이 만료됐어요. 담당자에게 알려 주세요.": "This QR code has expired. Please tell the organization contact.",
  "조직 정보를 사용할 수 없어요. 조직 담당자에게 확인해 주세요.": "This organization is unavailable. Please contact the organization team.",
  "접수 장소가 비활성화됐어요. 담당자에게 알려 주세요.": "This intake location is inactive. Please contact the organization team.",
  "물품 정보를 찾을 수 없어요. 담당자에게 확인해 주세요.": "Couldn't find the item. Please contact the organization team.",
  "이미 반환 또는 처리된 물품이에요.": "This item has already been returned or processed.",
  "요청이 잠시 많아요. 10분 후 다시 시도해 주세요.": "There have been too many requests. Please try again in 10 minutes.",
  "물품명": "Item name",
  "분류": "Category",
  "연락처": "Contact",
  "분류 선택": "Choose a category",
  "물품 정보를 남기면 조직 담당자가 확인합니다.": "The organization team will review the item details.",
  "사진 첨부는 현재 조직 접수 API에서 저장을 지원하지 않습니다.": "Photo attachments aren't supported by the current organization intake API.",
  "담당자가 접수 확인과 반환 안내를 위해 연락드릴 때 사용합니다.": "The organization team uses this to confirm the report and coordinate a return.",
  "수집 목적: 습득물 접수, 담당자 연락, 반환 확인. 수집 항목: 물품명, 분류, 설명, 이름, 연락처. 보관 기간: 조직의 개인정보 처리 기준 확인 필요.": "Purpose: intake, contact from the organization, and return coordination. Data: item name, category, description, name, and contact. Retention: confirm the organization's privacy policy.",
  "소유 확인에 필요한 내용을 남겨 주세요.": "Provide details that can help verify ownership.",
  "소유 확인에 도움이 되는 설명": "Details to help verify ownership",
  "조직 담당자가 소유 확인과 반환 일정을 안내하기 위해 사용합니다.": "The organization team uses this to verify ownership and coordinate the return.",
  "수집 목적: 반환 요청 확인과 담당자 연락. 수집 항목: 이름, 연락처, 소유 확인 설명. 보관 기간: 조직의 개인정보 처리 기준 확인 필요.": "Purpose: review the return request and contact you. Data: name, contact, and ownership details. Retention: confirm the organization's privacy policy.",
  "현재 접수 API는 이름과 연락처를 필수로 요구합니다. 선택 항목 전환은 서버 변경 승인 후 적용할 수 있습니다.": "The current intake API requires a name and contact. Making these optional requires an approved server change.",
  "접수 내용은 조직 담당자에게 전달돼요": "Your report is sent to the organization contact.",
}

const reverseTranslations = Object.fromEntries(Object.entries(translations).map(([ko, en]) => [en, ko]))

function translateString(value: string, language: AppLanguage) {
  if (!value) return value
  const dictionary = language === "en" ? translations : reverseTranslations
  return dictionary[value] ?? value
}

interface LanguageContextValue {
  language: AppLanguage
  setLanguage: (language: AppLanguage) => Promise<void>
  t: (key: string) => string
}

const LanguageContext = createContext<LanguageContextValue>({
  language: "ko",
  setLanguage: async () => undefined,
  t: (key) => key,
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(readStoredLanguage)
  const { data: authUser } = useCurrentUser()

  useEffect(() => {
    if (!authUser) return
    let cancelled = false
    supabase.from("users").select("language").eq("id", authUser.id).maybeSingle().then(({ data }) => {
      if (cancelled) return
      const saved = data?.language === "en" ? "en" : "ko"
      setLanguageState(saved)
      persistLanguage(saved)
    })
    return () => { cancelled = true }
  }, [authUser])

  useEffect(() => {
    persistLanguage(language)
  }, [language])

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    t: (key) => translateString(key, language),
    setLanguage: async (next) => {
      const previous = language
      setLanguageState(next)
      persistLanguage(next)
      if (authUser) {
        const { error } = await supabase.from("users").update({ language: next, updated_at: new Date().toISOString() }).eq("id", authUser.id)
        if (error) {
          setLanguageState(previous)
          persistLanguage(previous)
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
    supabase.auth.getUser().then(({ data }) => { if (mounted) setUser(data.user ? { id: data.user.id } : null) }).catch(() => { if (mounted) setUser(null) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ? { id: session.user.id } : null))
    return () => { mounted = false; listener.subscription.unsubscribe() }
  }, [])
  return { data: user }
}

export function useLanguage() {
  return useContext(LanguageContext)
}
