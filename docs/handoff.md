# Handoff

## D1 Finder Report Notification Merge

- 상태: **D1 외부 검증 완료, 운영 적용은 사용자가 수행**
- 마이그레이션 및 롤백 SQL은 지정 경로에 준비했다.
- 로컬 PostgreSQL 전후 시나리오 및 롤백 확인 결과를 `docs/security/notification-merge.md`에 원문으로 기록했다.
- 운영 DB 적용, 배포 API 호출 및 `main` 변경은 수행하지 않았다.
- 운영 적용 시 순서: 백업 → 드라이런 → 적용 → 검증 쿼리 → 드라이런 → 폰 테스트 → 필요 시 롤백.
