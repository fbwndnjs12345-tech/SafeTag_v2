---
name: SafeTag private finder conversations
description: Finder message history must be authorized by a separate conversation credential, never by the QR item token alone.
---

The QR token is only a public item locator. Finder message reads and writes must require a separate unpredictable conversation token bound server-side to one scan/conversation; owner RPCs remain authenticated and item-owner scoped.

**Why:** sharing a QR code is expected, so QR-only message history would let later scanners read earlier finders' private conversations.

**How to apply:** persist the finder credential client-side for refresh continuity, pass it to SECURITY DEFINER RPCs, and never return owner identity or use the QR token as a conversation credential.