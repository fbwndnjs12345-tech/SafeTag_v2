import type { CSSProperties } from "react";

type Props = { error?: unknown; onRetry?: () => void; page?: string };

function getMessage(error: unknown) {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const value = error as { message?: unknown; code?: unknown; status?: unknown };
    return [value.message, value.code, value.status].filter(Boolean).map(String).join(" · ") || "Unknown error";
  }
  return error == null ? "Unknown error" : String(error);
}

export function ErrorDiagnosticView({ error, onRetry, page }: Props) {
  const message = getMessage(error);
  const detail = `${message} ${error instanceof Error ? error.name : ""}`;
  const networkError = (typeof navigator !== "undefined" && !navigator.onLine) || /failed to fetch|networkerror|network request failed|load failed|err_network/i.test(detail);
  const authError = !networkError && /\\b401\\b|\\b403\\b|jwt|auth|unauthori[sz]ed|forbidden|session expired|invalid token/i.test(detail);
  const title = networkError ? "와이파이 또는 데이터 연결을 확인해 주세요" : authError ? "로그인 세션이 만료되었거나 계정 권한이 없어요" : "일시적인 서버 지연으로 화면을 열지 못했어요";
  const description = networkError
    ? "인터넷 연결이 불안정해 SafeTag 서버와 통신할 수 없어요. 와이파이나 모바일 데이터 상태를 확인한 뒤 다시 시도해 주세요."
    : authError
      ? "보안을 위해 로그인이 해제되었거나 접근 권한이 없는 계정입니다. 다시 로그인해 주세요."
      : "잠시 후 다시 시도하시면 정상적으로 이용하실 수 있습니다.";
  const buttonLabel = networkError ? "다시 시도하기" : authError ? "다시 로그인하기" : "새로고침";
  const handleAction = () => {
    if (authError) { window.location.assign("/login"); return; }
    if (onRetry) { onRetry(); return; }
    window.location.reload();
  };
  const card: CSSProperties = { width: "100%", maxWidth: 520, boxSizing: "border-box", padding: 24, borderRadius: 20, background: "var(--diagnostic-card, #FFFFFF)", border: "1px solid var(--diagnostic-border, #EAECEF)", color: "var(--diagnostic-ink, #191F28)", textAlign: "center" };
  const button: CSSProperties = { minHeight: 44, marginTop: 18, padding: "0 18px", border: 0, borderRadius: 12, background: "#3182F6", color: "#FFFFFF", fontSize: 14, fontWeight: 700, cursor: "pointer" };
  return <section role="alert" aria-live="assertive" style={card}>
    {page && <p style={{ margin: "0 0 8px", color: "#8B95A1", fontSize: 11, fontWeight: 650 }}>{page}</p>}
    <h2 style={{ margin: 0, fontSize: 17, lineHeight: 1.45, fontWeight: 750 }}>{title}</h2>
    <p style={{ margin: "9px 0 0", color: "#6B7684", fontSize: 13, lineHeight: 1.65 }}>{description}</p>
    {!networkError && !authError && <p style={{ margin: "10px 0 0", color: "#8B95A1", fontSize: 11, lineHeight: 1.5, overflowWrap: "anywhere" }}>오류 코드: {message.slice(0, 180)}</p>}
    <button type="button" onClick={handleAction} style={button}>{buttonLabel}</button>
  </section>;
}
