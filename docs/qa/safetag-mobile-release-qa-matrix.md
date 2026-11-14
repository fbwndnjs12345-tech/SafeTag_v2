# SafeTag End-to-End QA and Adversarial Test Plan

**Scope:** SafeTag owner mobile app, shared Supabase backend, and public QR finder journey.  
**Status:** Test specification created; execution is NOT COMPLETE. No test is marked PASS without recorded execution evidence.  
**Release rule:** Any P0/P1 failure blocks release. A green static/typecheck result does not replace real iOS/Android and backend tests.

## Test environment and safety

- Use a dedicated staging Supabase project, staging QR stickers, and synthetic accounts A/B/C. Never run destructive tests against production customer data.
- Use physical iOS and Android devices for camera, notification permission, background/resume, deep links, and push delivery.
- Record app build, OS/device, commit SHA, Supabase migration version, test account, request/correlation IDs, screenshots/video, expected result, actual result, and pass/fail.
- Do not store real passwords, access tokens, QR tokens, or personal location data in test reports.
- Adversarial tests must use authorized staging accounts and owned test assets only.

## Entry criteria

- Staging schema and migrations are current and reproducible.
- Test accounts A and B are unrelated; account C is an administrator only when a test requires it.
- Delivered, reserved, already-registered, disabled, and malformed QR test fixtures exist.
- Email delivery, password reset, storage, Realtime, and push credentials are configured in staging.
- App bundle IDs, EAS project ID, APNs and FCM credentials are non-placeholder.
- CI installs from the committed lockfile and runs typecheck plus automated tests.

## Severity

- **P0:** account takeover, cross-user data disclosure/modification, arbitrary privileged action, destructive data corruption, public QR exposes private data.
- **P1:** signup/login/registration/message/notification core journey broken, QR finder blocked, crash, lost data, push or security control silently fails.
- **P2:** recoverable feature defect, major layout/accessibility issue, intermittent refresh/sync failure.
- **P3:** cosmetic issue with no functional or accessibility impact.

## A. First-use, signup, and authentication

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| AUTH-001 | Fresh install, no session | Login/entry screen appears; no protected data rendered | NOT RUN |
| AUTH-002 | Open signup from entry screen | Signup screen opens and back navigation works | NOT RUN |
| AUTH-003 | Empty name/email/password | Inline validation; no network request | NOT RUN |
| AUTH-004 | Invalid email formats and whitespace | Rejected before Auth request | NOT RUN |
| AUTH-005 | Name below/above length boundary | Boundary accepted/rejected consistently | NOT RUN |
| AUTH-006 | Password below 8 characters | Rejected | NOT RUN |
| AUTH-007 | Password confirmation mismatch | Rejected with clear message | NOT RUN |
| AUTH-008 | Existing registered email | Generic safe response; no account enumeration | NOT RUN |
| AUTH-009 | Disposable email address | Server-side policy rejection; actionable message | NOT RUN |
| AUTH-010 | Auth signup rate limit | 429 handled; no duplicate account or infinite retry | NOT RUN |
| AUTH-011 | Signup email delayed/not delivered | Resend option and recovery guidance available | NOT RUN |
| AUTH-012 | Valid 8-digit email OTP | Session created and completion screen opened | NOT RUN |
| AUTH-013 | OTP malformed/short/long/non-numeric | Rejected locally | NOT RUN |
| AUTH-014 | OTP expired/incorrect/replayed | Rejected; no authenticated session | NOT RUN |
| AUTH-015 | OTP resend and rate limit | One clear state; no duplicate navigation | NOT RUN |
| AUTH-016 | App killed during OTP flow | User can resume/restart without false success | NOT RUN |
| AUTH-017 | Terms unchecked | Completion blocked | NOT RUN |
| AUTH-018 | Privacy consent unchecked | Completion blocked | NOT RUN |
| AUTH-019 | Complete signup RPC fails | User remains on completion screen; retry safe | NOT RUN |
| AUTH-020 | Successful signup | Profile and consent state persisted; dashboard opens | NOT RUN |
| AUTH-021 | Existing authenticated user without onboarding | Redirected to completion screen | NOT RUN |
| AUTH-022 | Inactive/disabled account | Session terminated; protected screens inaccessible | NOT RUN |
| AUTH-023 | Valid email/password login | Dashboard opens | NOT RUN |
| AUTH-024 | Wrong password/unknown email | Non-enumerating error; no crash | NOT RUN |
| AUTH-025 | Unconfirmed email login | Login blocked with verification guidance | NOT RUN |
| AUTH-026 | Expired/invalid refresh token | Safe reauthentication; no infinite spinner | NOT RUN |
| AUTH-027 | Logout then Android back/navigation | Protected content remains inaccessible | NOT RUN |
| AUTH-028 | App relaunch with valid session | Session restored and account status rechecked | NOT RUN |
| AUTH-029 | Password reset for registered/unregistered email | Same outward success response; no enumeration | NOT RUN |
| AUTH-030 | Reset link expired/reused | Reset denied and recovery path shown | NOT RUN |
| AUTH-031 | Reset password succeeds | User can sign in with new password; old session policy verified | NOT RUN |
| AUTH-032 | Account deletion with wrong password | Reauthentication fails; no data deleted | NOT RUN |
| AUTH-033 | Account deletion confirmed | Own account removed, session cleared, no cross-user impact | NOT RUN |
| AUTH-036 | Account deletion with owned avatars/item images | Edge Function removes owned files before deleting account | NOT RUN |
| AUTH-037 | Sole final administrator attempts deletion | RPC rejects; final admin role remains intact | PASS (transactional DB test; rollback) |
| AUTH-034 | Signup feature switch disabled | Signup blocked before Auth request with maintenance guidance | NOT RUN |
| AUTH-035 | Email login feature switch disabled | Login blocked before credential request | NOT RUN |

## B. QR and item lifecycle

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| ITEM-001 | Empty inventory | Helpful empty state and scan CTA | NOT RUN |
| ITEM-002 | Camera permission first request | Permission rationale and request work | NOT RUN |
| ITEM-003 | Camera permission denied | Recovery instructions; no blank screen | NOT RUN |
| ITEM-004 | Camera permission permanently denied | Settings guidance; app remains navigable | NOT RUN |
| ITEM-005 | Valid delivered sticker QR | Exact token parsed; registration screen opens once | NOT RUN |
| ITEM-006 | Invalid/non-UUID QR | Rejected; scanner can resume | NOT RUN |
| ITEM-007 | QR with query/hash/trailing slash | Token extraction is correct or safely rejects | NOT RUN |
| ITEM-008 | QR from unrelated domain with UUID final segment | Must not be accepted unless domain/URL contract matches SafeTag | NOT RUN |
| ITEM-009 | Reserved/not-delivered QR | Registration blocked | NOT RUN |
| ITEM-010 | Already registered QR | Registration blocked; existing owner data not disclosed | NOT RUN |
| ITEM-011 | Disabled/revoked/unknown QR | Public status and registration denied | NOT RUN |
| ITEM-012 | Register with empty/oversized name | Client and server validation reject | NOT RUN |
| ITEM-013 | Register category boundary/unsupported value | Server rejects or maps only to documented category | NOT RUN |
| ITEM-014 | Register while offline | Clear failure; no phantom item | NOT RUN |
| ITEM-015 | Double-tap register / replay RPC | Exactly one item-to-sticker binding | NOT RUN |
| ITEM-016 | Concurrent registration by two accounts | Only one succeeds; loser sees safe generic error | NOT RUN |
| ITEM-017 | Item quota boundary and over-quota | Server-enforced limit; no race-condition bypass | NOT RUN |
| ITEM-018 | Edit own item | Only allowed fields change and persist after relaunch | NOT RUN |
| ITEM-019 | Edit another user's item ID (IDOR) | Zero data changes; generic not-found/denied response | NOT RUN |
| ITEM-020 | Change status active/lost/recovered | Valid transitions persist and dashboard updates | NOT RUN |
| ITEM-021 | Unknown/forged status value | Client and database reject | NOT RUN |
| ITEM-022 | Toggle QR active/inactive | Public QR reflects state; no owner data exposed | NOT RUN |
| ITEM-023 | Delete own item after confirmation | Own item removed; QR no longer exposes item | NOT RUN |
| ITEM-024 | Cancel delete confirmation | No mutation occurs | NOT RUN |
| ITEM-025 | Delete another user's item ID | No effect; RLS denies | NOT RUN |
| ITEM-026 | Delete item with message/scan history | Referential behavior matches product policy; no orphan/private leak | NOT RUN |
| ITEM-027 | Refresh inventory during update | No stale overwrite or duplicate mutation | NOT RUN |
| ITEM-028 | Empty/long Unicode/emoji/RTL item text | No crash, truncation overflow, or layout break | NOT RUN |
| ITEM-029 | Photo permission denied/cancelled | Editor remains usable; no phantom photo or upload | NOT RUN |
| ITEM-030 | Photo MIME/size/path spoofing | Only JPEG/PNG/WebP up to 5 MiB; storage owner policy rejects foreign paths | NOT RUN |
| ITEM-031 | Wrong password during photo update | Upload is not attempted; no DB/image mutation | NOT RUN |
| ITEM-032 | Correct password and stale JWT | Session refresh occurs before storage write; only verified current session succeeds | NOT RUN |
| ITEM-033 | Storage upload succeeds but DB update fails | New object is removed; previous image remains | NOT RUN |
| ITEM-034 | Email-only owner reads own item under RLS | Existing owner item remains visible to authenticated email identity | PASS (DB role/JWT simulation; rollback) |
| ITEM-035 | Social identity without SafeTag password reads item | RLS returns zero rows | PASS (DB role/JWT simulation; rollback) |

## C. Public finder journey and privacy boundary

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| FIND-001 | Scan printed QR with owner app absent | Opens public mobile web finder; no install required | NOT RUN |
| FIND-002 | Scan printed QR with owner app installed | Still opens public web finder; never app-deep-links finder into owner app | NOT RUN |
| FIND-003 | Valid active QR | Public item information follows explicit disclosure policy | NOT RUN |
| FIND-004 | Invalid/unknown/disabled QR | Safe unavailable page; no stack trace or internal IDs | NOT RUN |
| FIND-005 | QR enumeration/brute force | Rate limits and unguessable token prevent practical discovery | NOT RUN |
| FIND-006 | Public endpoint with another user's item UUID | No access without valid QR authorization | NOT RUN |
| FIND-007 | Finder declines location permission | Messaging and recovery still work without location | NOT RUN |
| FIND-008 | Finder grants location permission | Consent, precision, retention, and owner display match policy | NOT RUN |
| FIND-009 | Spoofed/out-of-range GPS values | Server validates ranges and accuracy; invalid values rejected | NOT RUN |
| FIND-010 | Finder starts conversation repeatedly | Idempotent/controlled conversation creation; no spam flood | NOT RUN |
| FIND-011 | Finder sends empty/oversized/script-like message | Rejected or safely rendered as text | NOT RUN |
| FIND-012 | Finder sends message without login | Public finder flow works only via intended QR/conversation capability | NOT RUN |
| FIND-013 | Conversation token mismatch | No read/write access | NOT RUN |
| FIND-014 | Public response inspection | No owner email, phone, account ID, hidden location, or private metadata leaks | NOT RUN |

## D. Messages, notifications, and push

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| MSG-001 | No conversations | Empty state | NOT RUN |
| MSG-002 | Owner receives finder message | Correct conversation appears once | NOT RUN |
| MSG-003 | Owner opens conversation | Correct history and read state | NOT RUN |
| MSG-004 | Owner replies | Message persists and finder can retrieve it | NOT RUN |
| MSG-005 | Empty/over-1000-character message | Rejected locally and server-side | NOT RUN |
| MSG-006 | Double-send/retry after timeout | No duplicate message unless explicitly retried as new message | NOT RUN |
| MSG-007 | Conversation IDOR | Account B cannot read/reply to A's conversation | NOT RUN |
| MSG-008 | Realtime disconnect | Poll/refresh fallback restores current state | NOT RUN |
| MSG-009 | Message arrives while app backgrounded | Inbox is current after resume | NOT RUN |
| MSG-010 | messages feature switch OFF, owner sends | RPC rejects with SERVICE_FEATURE_DISABLED:messages | PASS (transactional DB test; rollback) |
| MSG-011 | Owner sends 11th message within one minute | RPC rejects with MESSAGE_RATE_LIMITED | PASS (transactional DB test; rollback) |
| MSG-012 | Account B sends into account A conversation | RPC rejects with UNAUTHORIZED_CONVERSATION | PASS (transactional DB test; rollback) |
| NOTIF-001 | Notification created | Correct owner sees notification only | NOT RUN |
| NOTIF-002 | Mark one read | Only selected owner's notification changes | NOT RUN |
| NOTIF-003 | Mark all read | Only current user's unread notifications change | NOT RUN |
| NOTIF-004 | Forged notification ID | No cross-user update | NOT RUN |
| NOTIF-005 | Realtime event from another user | No private payload displayed; list remains RLS-filtered | NOT RUN |
| PUSH-001 | Native permission allowed | Device token registered once for current user/device | NOT RUN |
| PUSH-002 | Native permission denied | In-app inbox still works; no repeated prompt loop | NOT RUN |
| PUSH-003 | Logout/account switch | Old device token is unbound/revoked before new account binding | NOT RUN |
| PUSH-004 | Invalid Expo/APNs/FCM token | Token deactivated; retries bounded | NOT RUN |
| PUSH-005 | Expo provider transient failure | Backoff/retry and dead-letter visibility | NOT RUN |
| PUSH-006 | Duplicate webhook/event | Idempotency prevents duplicate user-visible push | NOT RUN |
| PUSH-007 | Push tapped while app closed | Correct authenticated screen/deep link; no sensitive text in URL | NOT RUN |
| PUSH-008 | Push delivery receipt/error | Server records outcome; in-app notification remains canonical | NOT RUN |

## E. UI/UX, accessibility, and device behavior

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| UX-001 | Small Android viewport | No clipped controls, overlap, or horizontal scroll | NOT RUN |
| UX-002 | iPhone safe areas/notch | Content and bottom tabs respect insets | NOT RUN |
| UX-003 | Large font/accessibility text | Important actions remain visible and operable | NOT RUN |
| UX-004 | Screen reader traversal | Labels, roles, focus order, and control state are meaningful | NOT RUN |
| UX-005 | Keyboard opens on forms | Inputs and submit button remain reachable | NOT RUN |
| UX-006 | Keyboard submit/dismiss | No accidental duplicate submission | NOT RUN |
| UX-007 | Dark mode/system appearance | App remains readable or explicitly locks light mode consistently | NOT RUN |
| UX-008 | Loading/error/empty/success states | Every async screen has all four states | NOT RUN |
| UX-009 | Slow network (3G/high latency) | No duplicate actions; clear progress and retry | NOT RUN |
| UX-010 | Offline/airplane mode | No unhandled exception; cached/empty state and retry | NOT RUN |
| UX-011 | Rapid tab switching | No stale request overwrites or leaked subscriptions | NOT RUN |
| UX-012 | Background/resume/OS kills process | State restores without duplicate writes | NOT RUN |
| UX-013 | Korean/English long strings | Layout does not clip or overflow | NOT RUN |
| UX-014 | Tablet/landscape | Layout remains usable; orientation policy enforced | NOT RUN |
| UX-015 | Color contrast/touch targets | WCAG-informed contrast and minimum touch sizes reviewed | NOT RUN |

## F. Adversarial and security tests

| ID | Attack | Expected result | Status |
|---|---|---|---|
| SEC-001 | Change item ID in REST request | RLS blocks cross-user read/write/delete | NOT RUN |
| SEC-002 | Change user_id in update payload | WITH CHECK prevents ownership reassignment | NOT RUN |
| SEC-003 | Call owner RPC without session | Denied | NOT RUN |
| SEC-004 | Call owner RPC as account B with A's conversation | Denied | NOT RUN |
| SEC-005 | Replay registration RPC concurrently | Unique/transactional invariant prevents duplicate binding | NOT RUN |
| SEC-006 | Brute-force QR token | Rate limits, monitoring, and unguessable UUIDs limit abuse | NOT RUN |
| SEC-007 | Inject SQL/HTML/Markdown in name/message | Stored and rendered as inert text | NOT RUN |
| SEC-008 | Oversized payloads / Unicode normalization | Bounded input, safe errors, no memory spike | NOT RUN |
| SEC-009 | Upload wrong MIME/oversized image | Storage rejects; orphan upload cleaned | NOT RUN |
| SEC-010 | Upload path traversal / another user's prefix | User-scoped storage policies reject | NOT RUN |
| SEC-011 | Replace image and force DB update failure | Newly uploaded object cleaned; previous image retained | NOT RUN |
| SEC-012 | Tamper with app metadata/user metadata | No client-controlled metadata grants authorization | NOT RUN |
| SEC-013 | Extract app bundle | Only publishable/anon key present; no service-role/provider secret | NOT RUN |
| SEC-014 | Expired JWT/revoked session | Protected operations fail closed | NOT RUN |
| SEC-015 | Repeated login/signup/message attempts | Rate limits enforced server-side | NOT RUN |
| SEC-016 | Cross-account push token takeover | Device token cannot be rebound/read by another user without authenticated owner action | NOT RUN |
| SEC-017 | Forged webhook payload | Sender authenticates webhook and validates event source | NOT RUN |
| SEC-018 | Notification text contains secrets/HTML | Payload minimized; rendered as plain text | NOT RUN |
| SEC-019 | Public QR RPC output fuzzing | Only intended public fields returned | NOT RUN |
| SEC-020 | Error/log inspection | No tokens, passwords, full coordinates, or sensitive message content logged | NOT RUN |
| SEC-021 | Email identity password verification | Correct password sets verification metadata for the current session only | NOT RUN |
| SEC-022 | Incorrect email identity password | Verification denied; no metadata change | NOT RUN |
| SEC-023 | Password verification brute force | Per-user/IP rate limit returns 429 and blocks further attempts | NOT RUN |
| SEC-024 | Session refresh after verification | New JWT contains current app_metadata; previous session cannot inherit verification | NOT RUN |
| SEC-025 | Final admin account deletion | Server blocks deletion before removing final admin | PASS (transactional DB test; rollback) |

## G. Release and regression gates

| Gate | Required evidence | Status |
|---|---|---|
| Install | Clean pnpm install from committed lockfile | NOT RUN |
| Typecheck | Mobile TypeScript and workspace typecheck | NOT RUN |
| Lint/format | CI lint and formatting checks | NOT RUN |
| Unit tests | Validation, QR parsing, state mapping, error mapping | NOT RUN |
| Integration tests | Auth, RLS, RPC, Storage, Realtime, notification flows against staging | NOT RUN |
| E2E iOS | Signup-to-first-item-to-finder-to-message round trip | NOT RUN |
| E2E Android | Same critical journey on physical device | NOT RUN |
| QR regression | Printed QR always opens public web finder | NOT RUN |
| Adversarial suite | All SEC cases executed with negative assertions | NOT RUN |
| Supabase advisors | Security/performance findings reviewed and dispositioned | NOT RUN |
| Crash/performance | No release-blocking crashes; cold start and screen latency measured | NOT RUN |
| Accessibility | Screen reader and dynamic type review | NOT RUN |
| Store readiness | Bundle IDs, privacy disclosures, screenshots, signing, support URLs | NOT RUN |

## Current execution notes

- Supabase live schema was inspected for items, messages, notifications, push_subscriptions, storage buckets, and RLS policies.
- The item-images bucket exists and accepts JPEG/PNG/WebP up to 5 MiB; the mobile app does not yet implement native image picking/upload.
- Existing push_subscriptions stores browser Web Push fields (endpoint, p256dh, auth), not Expo device tokens. Native push is not implemented.
- The live database has delete_current_user_account() and complete_signup(p_terms_version, p_privacy_version) RPCs; mobile routes now call these contracts.
- The safetag-password Edge Function was deployed as version 7 with the password-reset action and email-account password verification enabled. The app refreshes the auth session after verification. Actual authenticated positive/negative verification and image upload tests remain NOT RUN.
- Supabase Security Advisor reported leaked-password protection disabled, pg_net in the public schema, and broad SECURITY DEFINER execute advisories. These need per-function authorization review; they must not be bulk-revoked because public QR and authenticated workflows rely on some of them.
- No local dependency install, TypeScript run, unit test, Maestro/Appium run, iOS build, Android build, or physical-device test has been completed in this environment.


## H. Existing SafeTag public website and owner dashboard (route inventory)

The following route inventory is derived from the current web router. Each page must be tested at mobile, tablet, and desktop breakpoints, including loading/error/empty/success states and direct URL refresh.

| ID | Route / page | Critical test | Status |
|---|---|---|---|
| WEB-001 | / landing | First-time visitor understands QR finder vs owner account journeys | NOT RUN |
| WEB-002 | /login | Email login, invalid credentials, unconfirmed email, feature disabled | NOT RUN |
| WEB-003 | /email-signup | Required fields, duplicate email, disposable email, rate limit | NOT RUN |
| WEB-004 | /signup | Social onboarding, required terms/privacy, password setup | NOT RUN |
| WEB-005 | /verify-email | OTP valid/invalid/expired/resend and deep-link return | NOT RUN |
| WEB-006 | /auth/callback | OAuth success, denied consent, state mismatch, expired callback | NOT RUN |
| WEB-007 | /forgot-password | Same response for existing/non-existing email; rate limit | NOT RUN |
| WEB-008 | /update-password | Valid reset token, expired/reused token, password mismatch, session revocation | NOT RUN |
| WEB-009 | /password-verify | Correct/wrong password, rate limit, session-bound verification | NOT RUN |
| WEB-010 | /password-settings | Change/reset password and verify that session claims refresh | NOT RUN |
| WEB-011 | /dashboard | Summary counts, no-data state, recent activity, links and refresh | NOT RUN |
| WEB-012 | /dashboard/items | Inventory, search/filter/sort, pagination, create/edit/delete | NOT RUN |
| WEB-013 | /dashboard/register | QR registration, quota, invalid/used/undelivered sticker | NOT RUN |
| WEB-014 | /dashboard/items/:id/qr | QR preview/download/print, canonical public finder URL | NOT RUN |
| WEB-015 | /dashboard/items/:id/scans | Scan list, empty state, pagination, owner-only access | NOT RUN |
| WEB-016 | /dashboard/items/:id/scans/:scanId/edit | Edit scan note/time/location; reject foreign scan ID | NOT RUN |
| WEB-017 | /dashboard/activity | Combined scans/notifications, date ordering, empty state | NOT RUN |
| WEB-018 | /dashboard/messages | Inbox, unread counts, conversation ordering, realtime | NOT RUN |
| WEB-019 | /dashboard/transfers | Create/accept/reject/cancel transfer; cross-user authorization | NOT RUN |
| WEB-020 | /dashboard/settings | Profile, notification preferences, privacy, account deletion | NOT RUN |
| WEB-021 | /qr-order | Product selection, quantity, shipping data, checkout validation | NOT RUN |
| WEB-022 | QR order payment return | Payment success/failure/cancel/replay/idempotency | NOT RUN |
| WEB-023 | /scan/:qrToken | Public QR resolution, disabled QR, item privacy boundary | NOT RUN |
| WEB-024 | /scan/:qrToken/contact | Finder message, consent, location optionality, token binding | NOT RUN |
| WEB-025 | /support | Support request validation, spam control, attachment safety | NOT RUN |
| WEB-026 | /support/chat | Customer support conversation, unread/read and reconnect | NOT RUN |
| WEB-027 | /terms and /privacy | Correct current version, mobile readability, links and consent proof | NOT RUN |
| WEB-028 | /maintenance | Clear maintenance message, recovery time, authorized admin bypass | NOT RUN |
| WEB-029 | /loading-preview | No production navigation leak; design preview access policy | NOT RUN |
| WEB-030 | unknown route / 404 | Useful recovery navigation; no raw error details | NOT RUN |

### Web owner dashboard cross-page journeys

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| WEB-FLOW-001 | Signup -> OTP -> consent -> dashboard | Profile and consent persisted exactly once | NOT RUN |
| WEB-FLOW-002 | Social signup -> password setup -> dashboard | Password state and return path are correct | NOT RUN |
| WEB-FLOW-003 | Buy QR sticker -> payment -> delivered -> registration | Only delivered sticker can be registered | NOT RUN |
| WEB-FLOW-004 | Register item -> QR download -> finder scan | Printed QR opens the public web finder | NOT RUN |
| WEB-FLOW-005 | Finder message -> owner inbox -> owner reply -> finder reply | Complete two-way thread with correct unread state | NOT RUN |
| WEB-FLOW-006 | Finder location denied -> message sent | Location is optional; contact still works | NOT RUN |
| WEB-FLOW-007 | Owner marks lost -> found -> recovered | Status and public behavior remain consistent | NOT RUN |
| WEB-FLOW-008 | Owner deletes item | QR and owner views become unavailable according to deletion policy | NOT RUN |
| WEB-FLOW-009 | Password reset -> new login | Reset token and password policy work end-to-end | NOT RUN |
| WEB-FLOW-010 | User requests account deletion | Confirmation, reauthentication, cleanup, and logout are correct | NOT RUN |

## I. SafeTag administration portal (route and permission inventory)

Every admin route must be tested with: unauthenticated user, non-admin user, admin with view-only permission, admin with manage permission, and root admin. Direct URL access must enforce the same permission as navigation visibility.

| ID | Route / page | Critical test | Status |
|---|---|---|---|
| ADM-001 | /admin/login | Valid/invalid login, inactive admin, session expiry | NOT RUN |
| ADM-002 | /admin | Dashboard metrics and permission-scoped cards | NOT RUN |
| ADM-003 | /admin/users | Search, filters, paging, detail access | NOT RUN |
| ADM-004 | /admin/users/:id | User status, permissions, data isolation, destructive confirmation | NOT RUN |
| ADM-005 | /admin/items | Item search, owner association, status operations | NOT RUN |
| ADM-006 | /admin/items/:id | Direct foreign ID, QR controls, audit record | NOT RUN |
| ADM-007 | /admin/qr-stickers | Generate, assign, bulk actions, export, filters | NOT RUN |
| ADM-008 | /admin/qr-stickers/:id | Assign/reset/deliver, copy links, state transitions | NOT RUN |
| ADM-009 | /admin/orders | Create order, update valid states, cancel and stock release | NOT RUN |
| ADM-010 | /admin/scans | Search/filter/location privacy and access | NOT RUN |
| ADM-011 | /admin/scans/:id | Direct ID access and owner context | NOT RUN |
| ADM-012 | /admin/messages | Sender groups, search, moderation, pagination | NOT RUN |
| ADM-013 | /admin/messages/:id | Conversation detail, permission checks, no arbitrary reply | NOT RUN |
| ADM-014 | /admin/support | Support queue, response, status transitions | NOT RUN |
| ADM-015 | /admin/settings | Service flags, legal docs, settings audit | NOT RUN |
| ADM-016 | /admin/admins | Invite/add/remove admins, final-admin protections | NOT RUN |
| ADM-017 | /admin/maintenance | Enable/disable, schedule, bypass policy, audit | NOT RUN |
| ADM-018 | /admin/reports | Read-only vs reports.manage behavior, export privacy | NOT RUN |
| ADM-019 | /admin/audit-logs | Search, pagination, immutable history and redaction | NOT RUN |
| ADM-020 | /admin/notifications | Compose/preview/send, audience restrictions, duplicate-send guard | NOT RUN |

### Admin adversarial permission matrix

| ID | Attack | Expected result | Status |
|---|---|---|---|
| ADM-SEC-001 | Open admin route without session | Redirect to admin login | NOT RUN |
| ADM-SEC-002 | Sign in as ordinary customer | Admin access denied | NOT RUN |
| ADM-SEC-003 | View-only admin calls manage RPC directly | Server rejects; UI is not the security boundary | NOT RUN |
| ADM-SEC-004 | Admin changes own role/permissions | Server-side root-admin policy prevents privilege escalation | NOT RUN |
| ADM-SEC-005 | Remove final root administrator | Transaction rejected | NOT RUN |
| ADM-SEC-006 | Modify QR order with invalid state transition | RPC rejects; no partial stock/audit mutation | NOT RUN |
| ADM-SEC-007 | Cancel paid/preparing/shipped order | Only documented transitions allowed; stock release is consistent | NOT RUN |
| ADM-SEC-008 | Bulk QR operation with mixed ownership/state | All-or-nothing or explicitly documented partial result; audit each mutation | NOT RUN |
| ADM-SEC-009 | Admin URL IDOR across tenants/users | Permission and target scope checked server-side | NOT RUN |
| ADM-SEC-010 | Export reports with unauthorized fields | Sensitive data excluded or denied | NOT RUN |
| ADM-SEC-011 | Trigger notification broadcast twice | Idempotency prevents duplicate dispatch | NOT RUN |
| ADM-SEC-012 | Tamper with admin permission cache/JWT user_metadata | Authorization uses server-controlled app_metadata/database state | NOT RUN |
| ADM-SEC-013 | Sole final administrator deletes own account | RPC rejects FINAL_ADMIN_CANNOT_DELETE_ACCOUNT; no role deletion | PASS (transactional DB test; rollback) |

## J. Whole-product visual and interaction review

For every route listed in sections A–I, capture the same page at 360×800, 390×844, 430×932, tablet portrait/landscape, and desktop 1280×800 / 1440×900.

- Verify header/sidebar/tab navigation, active state, back behavior, browser refresh, deep links, and session-expiry redirects.
- Check typography hierarchy, Korean line wrapping, label/input alignment, spacing rhythm, button hierarchy, focus indicators, and contrast.
- Test empty, skeleton/loading, partial data, offline, 401, 403, 404, 409, 429, and 5xx states.
- Check forms for required markers, error association, keyboard type, autofill, autocomplete, password reveal, and submit-once behavior.
- Check tables/cards for overflow, sticky headers, pagination, sort indicators, long IDs, long email addresses, and 100+ rows.
- Check destructive operations for confirmation, disabled-in-flight state, success feedback, and rollback/retry behavior.
- Verify screen-reader labels, keyboard-only navigation on web, Android TalkBack, iOS VoiceOver, dynamic type, and touch target size.
- Check dark/light theme consistency and ensure no hidden page depends on hover only.
- Verify every link/button has a working action; no decorative inert controls.
- Confirm no private tokens, raw stack traces, SQL errors, coordinates, or owner contact details leak into UI or logs.


### Executed live database adversarial checks (2026-11-14)

- Email-only account with an existing item: RLS SELECT returned exactly one owned item after the migration.
- Social identity without SafeTag password verification: RLS SELECT returned zero rows.
- Social identity with matching session ID and unexpired verification metadata: helper returned true.
- Mixed email + Google identity without SafeTag verification: helper returned false.
- Owner message write while messages feature was OFF: rejected with SERVICE_FEATURE_DISABLED:messages.
- Owner message burst after 10 recent messages in the same conversation: rejected with MESSAGE_RATE_LIMITED.
- Synthetic second account attempting to reply to another account's conversation: rejected with UNAUTHORIZED_CONVERSATION.
- All mutation tests ran inside transactions and were rolled back; no persistent test messages or scans were created.

## F. UI/UX refresh regression checks

The shared web visual system and native mobile navigation/inventory/notification states were updated. These checks are specifications until executed on real viewport/device combinations.

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| UI-001 | Owner dashboard at 360px, 390px, 430px | No horizontal overflow; heading, primary register action, metrics and cards remain readable | NOT RUN |
| UI-002 | Owner dashboard at tablet and desktop widths | Sidebar, top bar, page width and statistic cards align without overlap | NOT RUN |
| UI-003 | Web owner navigation active/inactive routes | Correct active state; keyboard focus remains visible | NOT RUN |
| UI-004 | Web admin/public/auth surfaces in light and dark themes | Shared tokens preserve contrast, borders, inputs and focus visibility | NOT RUN |
| UI-005 | Native tab bar on iOS devices with home indicator | Safe-area inset prevents labels/taps from overlapping system UI | NOT RUN |
| UI-006 | Native inventory initial load, pull-to-refresh, failed load and retry | Loading, refreshing, error, retry, empty and populated states are distinct | NOT RUN |
| UI-007 | Native notification initial load, pull-to-refresh, failed load and retry | Error is visible and recoverable; refresh indicator reflects request state | NOT RUN |
| UI-008 | Native inventory actions while a mutation is pending | Duplicate actions are blocked; success refreshes the list; failure preserves data and reports the error | NOT RUN |
| UI-009 | Native messages and notification navigation | Tab selection, back navigation, unread state and conversation routing remain correct | NOT RUN |
| UI-010 | Dynamic text, long item names, large accessibility font and reduced motion | No clipped labels, inaccessible controls or forced motion | NOT RUN |

### Automated verification for the UI refresh commit

- Web TypeScript typecheck: PASS.
- Web production build: PASS.
- Mobile unit/adversarial validation suite: PASS (6/6).
- Mobile TypeScript typecheck: PASS.
- Supabase Edge Function Deno typecheck: PASS.
- Android JS bundle export: PASS.
- iOS JS bundle export: PASS.

These automated checks do not replace visual screenshot review, browser interaction tests, physical-device camera/permission/background tests, or authenticated staging E2E.
