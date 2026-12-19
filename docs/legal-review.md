# 개인정보·법률 문구 검토 초안

> 아래 내용은 코드 및 migration에서 확인한 데이터 흐름의 기술 목록이다. 법적 적합성이나 처리 근거에 대한 결론이 아니며, 실제 운영 설정·보관 기간·고지 문구는 담당자 검토가 필요하다.

## 확인된 처리 항목

| 흐름 | 데이터 항목 | 확인된 저장/전달 경로 | 확인 상태 |
|---|---|---|---|
| 일반 QR 스캔 | QR 대상 물품 ID, 대화 UUID, 스캔 시각 | start_finder_conversation → public.scans | 소스 확인 |
| 일반 QR 위치 공유 | 위도, 경도, 정확도, 업데이트 시각 | update_finder_scan_location → public.scans | 소스 확인 |
| 일반 QR 대화 | 메시지 본문, 발신자 유형, 생성 시각, 대화 토큰 | send_finder_message → public.messages; 대화 토큰은 브라우저 localStorage에도 저장 | 소스 확인 |
| 조직 위치 QR 습득 접수 | 물품명, 설명, 분류, 신고자 이름, 연락처 | organization_submit_found_item → organization_lost_found_items.reporter_name/reporter_contact | 소스 확인 |
| 조직 물품 QR 반환 요청 | 신청자 이름, 연락처, 메시지 | organization_submit_return_request → organization_return_requests.claimant_name/claimant_contact/claim_message | 소스 확인 |
| 조직 QR 조회 응답 | 조직 ID·이름·유형, QR 유형, 물품/위치의 일부 메타데이터 | organization_scan_qr JSON 응답 | 소스 확인 |

## 확인이 필요한 사항
- 각 데이터 항목의 운영 보관 기간, 자동 삭제, 백업 보관 기간: 미확인(운영 DB 및 운영 정책 확인 필요).
- 위치의 세부 정확도, 지도/푸시 알림에 전달되는 실제 범위: 미확인.
- 조직 접수 연락처에 대한 접근 주체, 운영상 조회/내보내기 권한 및 삭제 절차: 미확인.
- localStorage 접근 차단·공유 기기·브라우저 데이터 삭제 시 세션 복원 동작: 미확인.
- 개인정보 처리방침/이용약관의 최신 게시본과 실제 데이터 흐름 일치 여부: 사람 검토 필요.

## 화면 문구 초안
- “위치는 소유자에게만 전달돼요.”
- “조직 접수에는 이름과 연락처가 필요해요. 접수 전에 안내 내용을 확인해 주세요.”

위 문구는 실제 운영 처리 주체·보관 기간 확인 및 법률 검토 전까지 초안으로만 취급한다.
