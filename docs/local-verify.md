# SafeTag 로컬 검증 (Windows)

## 1. 준비물 설치
1. Node.js LTS 설치: https://nodejs.org/
2. Git for Windows 설치: https://git-scm.com/download/win
3. pnpm 10.28.0 활성화:
   ```powershell
   corepack enable
   corepack prepare pnpm@10.28.0 --activate
   node --version
   pnpm --version
   git --version
   ```

## 2. 저장소 받기
PowerShell에서 작업할 폴더로 이동한 뒤 실행합니다.
```powershell
git clone https://github.com/fbwndnjs12345-tech/SafeTag_v2.git
cd SafeTag_v2
git fetch origin
git switch ux-overhaul
git pull --ff-only origin ux-overhaul
```

## 3. 의존성 설치
저장소 루트(SafeTag_v2)에서 실행합니다.
```powershell
pnpm install --frozen-lockfile
```

## 4. 환경 변수
필요한 경우 `artifacts/safetag/.env.local`을 만들고 아래 변수 이름만 설정합니다.
```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```
실제 값은 본인의 Supabase 프로젝트 설정에서 확인합니다. 값은 저장소나 보고서에 올리지 않습니다. 브라우저용 anon/publishable 키만 사용하고 service_role 키는 절대 넣지 않습니다. 환경 변수가 없어도 빌드는 가능할 수 있지만 실제 데이터 요청은 실패합니다.

## 5. 전체 검증 한 줄
저장소 루트에서 실행합니다.
```powershell
pnpm --dir artifacts/safetag run verify
```
순서: typecheck → root Vitest → copy lint → Vite production build → 습득자 번들 리포트. 앞 단계가 실패하면 즉시 중단합니다. 성공 후 `artifacts/safetag/dist/public`의 Vite manifest를 기준으로 번들 크기를 출력합니다.

## 6. 선택적 번들 시각화
`rollup-plugin-visualizer`가 이미 설치된 환경에서만 실행합니다. 이 저장소 변경에서는 새 의존성을 추가하지 않았습니다.
```powershell
$env:ANALYZE="1"
pnpm --dir artifacts/safetag run build
Remove-Item Env:ANALYZE
```
설치되어 있지 않으면 경고를 출력하고 시각화 플러그인을 건너뜁니다. 생성되는 `artifacts/safetag/bundle-analysis.html`은 Git에서 무시됩니다.

## 자주 발생하는 오류
- `pnpm: command not found`: 위 Corepack 활성화 명령을 다시 실행하고 새 PowerShell 창을 엽니다.
- Node 버전 오류: Node.js LTS를 설치하고 `node --version`을 확인합니다.
- `ERR_PNPM_OUTDATED_LOCKFILE`: lockfile을 임의 수정하지 말고 현재 브랜치와 lockfile 상태를 확인합니다.
- 패키지 다운로드 DNS/프록시 오류: 네트워크 또는 회사 프록시 설정을 확인한 뒤 install을 다시 실행합니다.
- `VITE_SUPABASE_URL` 또는 anon key 누락: `.env.local`에 변수 이름과 본인 프로젝트 값을 설정합니다. 비밀키는 공유하지 않습니다.
- TypeScript/Vitest/lint/build 실패: 첫 번째 실패 단계의 전체 오류와 커밋 SHA를 함께 전달합니다.
- 번들 리포트에서 manifest 누락: verify 전체 실행이 아닌 경우 먼저 Vite build를 성공시킨 뒤 리포트를 실행합니다.


## 7. GitHub Codespaces에서 검증
1. GitHub 저장소에서 `ux-overhaul` 브랜치를 선택합니다.
2. **Code → Codespaces → Create codespace on ux-overhaul**을 선택합니다.
3. Codespace 터미널에서 저장소 루트인지 확인한 뒤 실행합니다.
   ```bash
   corepack enable
   corepack prepare pnpm@10.28.0 --activate
   pnpm install --frozen-lockfile
   pnpm --dir artifacts/safetag run verify
   ```
4. Codespace가 중지되거나 다시 열려도 먼저 `git status --short --branch`와 `git rev-parse HEAD`로 브랜치/커밋을 확인합니다. 작업 파일을 수정하거나 커밋하지 말고 검증만 수행합니다.

## 8. 선택 의존성 설치 절차 (사용자 승인 후 별도 작업)
현재 저장소에는 아래 선택 의존성을 추가하지 않았습니다. 컴포넌트 테스트나 모듈 시각화가 필요할 때 사용자가 직접 설치하면 해당 패키지의 `package.json` 항목이 생성됩니다. 이 변경에서는 설치·lockfile 수정·의존성 추가를 수행하지 않습니다.

- React 컴포넌트 테스트:
  ```powershell
  pnpm --dir artifacts/safetag add -D @testing-library/react jsdom
  ```
  설치 후 `artifacts/safetag/package.json`의 `devDependencies`에 `@testing-library/react`, `jsdom`이 기록됩니다. Vitest 테스트 파일에는 `// @vitest-environment jsdom`을 지정해야 합니다.
- 번들 시각화:
  ```powershell
  pnpm --dir artifacts/safetag add -D rollup-plugin-visualizer
  ```
  설치 후 같은 `devDependencies`에 `rollup-plugin-visualizer`가 기록됩니다. 그 다음에만 `ANALYZE=1`(PowerShell은 `$env:ANALYZE="1"`) 실행이 시각화 파일을 생성합니다.

선택 의존성 설치 시 lockfile도 함께 변경되므로, 설치 전 사용자 승인과 별도 코드 검수가 필요합니다.
