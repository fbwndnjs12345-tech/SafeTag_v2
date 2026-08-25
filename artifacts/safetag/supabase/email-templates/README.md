# SafeTag 이메일 6자리 인증번호 설정

SafeTag 이메일 회원가입은 Supabase Auth의 서버 측 이메일 OTP를 사용합니다.
클라이언트에서 인증번호를 생성하거나 저장하지 않습니다.

## Supabase Dashboard

Authentication → Email Templates → Confirm signup에서 다음을 적용합니다.

- Subject: `SafeTag 이메일 인증`
- Body: `confirm-signup-otp.html`의 전체 HTML
- 기존 `{{ .ConfirmationURL }}` 대신 `{{ .Token }}` 사용

`{{ .Token }}`은 Supabase Auth가 생성하는 6자리 OTP입니다.

## Auth 설정

Authentication → Providers → Email에서 이메일 확인을 유지하고 OTP 만료 시간을 운영 정책에 맞게 설정합니다. SafeTag의 목표값은 600초(10분)입니다.

Authentication → Rate Limits에서 OTP/Signup 요청 제한도 확인합니다. 앱에서는 재전송 버튼에 60초 cooldown을 적용하고, Supabase Auth의 서버 측 rate limit도 함께 사용합니다.

## 코드 흐름

`signUp()` → Supabase Auth가 OTP 이메일 발송 → `/verify-email`에서 6자리 입력 → `verifyOtp({ email, token, type: "email" })` → Supabase가 서버에서 OTP 검증 및 이메일 인증 → 기존 `/signup` onboarding → Dashboard.

인증번호를 DB, localStorage, URL 또는 API 응답에 저장하지 않습니다.
