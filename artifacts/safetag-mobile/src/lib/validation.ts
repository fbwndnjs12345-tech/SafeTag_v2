export const SAFE_TAG_QR_TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}
export function isValidEmail(value: string): boolean {
  const email = normalizeEmail(value);
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
export function validateSignupInput(input: { name: string; email: string; password: string; confirmPassword: string }): string | null {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 40) return "이름은 2~40자로 입력해주세요.";
  if (!isValidEmail(input.email)) return "올바른 이메일 주소를 입력해주세요.";
  if (input.password.length < 8 || input.password.length > 72) return "비밀번호는 8~72자로 입력해주세요.";
  if (input.password !== input.confirmPassword) return "비밀번호가 일치하지 않습니다.";
  return null;
}
export function validateItemInput(input: { name: string; category: string; description: string }): string | null {
  if (!input.name.trim() || input.name.trim().length > 50) return "물건 이름은 1~50자로 입력해주세요.";
  if (!input.category.trim() || input.category.trim().length > 40) return "분류는 1~40자로 입력해주세요.";
  if (input.description.trim().length > 300) return "설명은 300자 이하로 입력해주세요.";
  return null;
}
export function validateMessageInput(value: string): string | null {
  const message = value.trim();
  if (!message || message.length > 1000) return "메시지는 1~1,000자로 입력해주세요.";
  return null;
}
export function parseSafeTagQrToken(value: string, appUrl = "https://safetag.kr"): string | null {
  const candidate = value.trim();
  if (SAFE_TAG_QR_TOKEN_PATTERN.test(candidate)) return candidate;
  try {
    const url = new URL(candidate);
    const expected = new URL(appUrl);
    if (url.protocol !== "https:" || url.origin !== expected.origin) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length !== 2 || parts[0] !== "scan") return null;
    return SAFE_TAG_QR_TOKEN_PATTERN.test(parts[1]) ? parts[1] : null;
  } catch {
    return null;
  }
}

export function validateItemEditInput(input: { name: string; category: string; description: string }): string | null {
  if (!input.name.trim() || input.name.trim().length > 80) return "물건 이름은 1~80자로 입력해주세요.";
  if (!input.category.trim() || input.category.trim().length > 40) return "분류는 1~40자로 입력해주세요.";
  if (input.description.trim().length > 500) return "설명은 500자 이하로 입력해주세요.";
  return null;
}
