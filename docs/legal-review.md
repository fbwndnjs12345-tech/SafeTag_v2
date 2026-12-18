# SafeTag legal and privacy review queue

This document records product/legal review items. It is not legal advice and does not certify regulatory compliance.

## Review before production release

- [ ] Confirm the exact controller/processor roles for SafeTag personal accounts and B2B workspaces.
- [ ] Verify the privacy policy's location-data purposes, consent flow, retention periods, deletion schedule, processors, overseas transfers, and data-subject request routes against the production configuration.
- [ ] Verify whether Korean location-information business registration, location-law notice/consent, or other obligations apply to the scan-time GPS feature before operating it commercially.
- [ ] Confirm the actual retention schedule for scan coordinates, finder tokens, messages, moderation reports, and organization lost-property records. The workspace's configurable lost-property retention period is not evidence of an automated deletion job.
- [ ] Review the new phone/email chat filter for false positives, accessibility, appeal/support handling, and alignment with the published terms/privacy notice. The migration is additive and has not been applied to the production database in this task.
- [ ] Confirm whether the service should prohibit direct phone numbers and email addresses in all chat contexts, including B2B staff-to-owner handover notes.
- [ ] Review the handling of student IDs and identity cards: SafeTag should not encourage users to photograph or publish identity documents or disclose the printed personal details.
- [ ] Validate child/teen account flows, legal-representative consent, age gates, and school-workspace responsibilities with qualified counsel.
- [ ] Confirm physical QR order, payment, refund, shipping, and customer-support disclosures against the actual providers and checkout behavior.
- [ ] Verify all Korean/English legal document versions, effective dates, and consent version identifiers are synchronized with the production legal-document records.

## Product safety notes

- QR landing pages should expose only the minimum item information configured for public display.
- Finder location sharing must remain optional and scan-specific; no continuous/background tracking claim should be made.
- Chat should keep return coordination inside SafeTag and discourage sharing direct contact details.
- Do not describe an item as continuously protected, tracked, or guaranteed to be returned. Use factual states such as registered, lost, and recovered.
