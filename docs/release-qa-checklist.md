# SafeTag release QA checklist

Status is intentionally conservative: unchecked means not verified in this work session.

## Automated checks
- [ ] GitHub Actions: web-build
- [ ] GitHub Actions: typecheck
- [ ] GitHub Actions: verify
- [ ] Vercel Preview READY for the latest PR head
- [ ] Supabase migration dry-run / schema diff for new additive migration
- [ ] RPC regression tests for finder and owner message flows

## Personal owner flows
- [ ] Register a physical QR and a virtual QR
- [ ] Verify quota display and server enforcement for free, upgraded, and manually limited accounts
- [ ] Toggle lost/recovered states and confirm the public QR page reflects the correct state
- [ ] Search/filter/sort items on mobile and desktop
- [ ] Download QR PNG and PDF; print labels at actual size
- [ ] Disable/re-enable QR and confirm scan behavior
- [ ] Review scan location history, edit/delete controls, and retention notice

## Finder flows
- [ ] Open a QR without login or app installation
- [ ] Send each one-tap report and verify owner notification/message
- [ ] Send a custom message and verify unread/read state
- [ ] Test phone/email rejection at client and database layers after migration application
- [ ] Deny location permission and use manual location entry
- [ ] Test GPS timeout, inaccurate location, and non-secure-context fallback
- [ ] Verify recovered items lock further finder/owner messages

## B2B workspace
- [ ] Verify each of the six roles against read/write permissions
- [ ] Create workspace, locations, lost-property records, tasks, invitations, and QR batches
- [ ] Verify CSV exports, label print/download, and QR activation/deactivation
- [ ] Verify retention countdown and expiry behavior against the production schedule
- [ ] Verify audit log actor, action, timestamp, and permission boundaries
- [ ] Verify workspace branding on the public scan experience (logo host allowlist, theme color, item QR and location QR)

## Administrator
- [ ] Verify platform admin and final-admin gates
- [ ] Verify user/item/QR/order/message/report moderation actions and audit logs
- [ ] Verify inline limits and sorting against actual DB values
- [ ] Verify destructive actions require confirmation and cannot affect protected accounts

## Accessibility and device QA
- [ ] Keyboard-only navigation and visible focus
- [ ] Screen reader labels, headings, live regions, dialogs, and form errors
- [ ] 320px, 360px, 390px, tablet, and desktop layouts
- [ ] Light/dark themes and reduced-motion preference
- [ ] iOS Safari and Android Chrome camera, QR scan, location permission, and file upload
- [ ] Network offline/slow, expired sessions, API errors, and retry paths

## Release decision
- [ ] All blocking automated checks pass
- [ ] All critical manual flows pass on supported devices
- [ ] Legal review complete
- [ ] Production DB migration applied and verified
- [ ] Rollback and incident response plan reviewed

## Current automated evidence
- [x] Vercel Preview READY for application code commit `067d8253ff4d5bfde881acf8d2013fdc9bc429c6` (TypeScript passed; Vite production build completed).
- [ ] GitHub Actions `typecheck` and `verify` (failure with no executed steps/log artifact; runner issue unresolved).
- [ ] Supabase additive migrations dry-run and application.
