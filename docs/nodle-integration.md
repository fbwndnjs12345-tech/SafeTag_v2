# SafeTag × Nodle BLE sighting integration

## What this adds

This integration is an additive BLE-sighting path. It does not change or reinterpret existing QR scans.

- `asset_beacon_bindings`: maps a SafeTag item to a Nodle fleet/device identifier.
- `asset_sightings`: stores each accepted sighting, including optional coordinates, RSSI, observation time, and the original event payload.
- `supabase/functions/nodle-webhook`: verifies Nodle's HMAC-SHA256 webhook signature and stores sightings using the Supabase service role.

A sighting is an opportunistic detection by a participating phone/device. It is not continuous GPS tracking. Coordinates are stored only when the provider event actually includes them; no location is fabricated from a beacon ID or a reader's presumed location.

## Provider access prerequisite

Nodle's published IoT API documentation currently labels the IoT dashboard as private beta and instructs enterprise customers to contact `partners@nodle.com` for access. SafeTag must obtain an organization, fleet, device provisioning, webhook configuration, and a real sample webhook payload from Nodle before production activation.

Official references:
- https://docs.nodle.com/nodle-apis
- https://www.nodle.com/nodle-connectx
- https://docs.nodle.com/nodle-explorer

## Deploy

1. Apply `supabase/migrations/20261208010000_nodle_asset_tracking.sql`.
2. Set the webhook secret in the Supabase project:
   `supabase secrets set NODLE_WEBHOOK_SECRET='the-secret-issued-for-this-webhook'`
3. Deploy:
   `supabase functions deploy nodle-webhook --no-verify-jwt`
4. Configure the Nodle fleet webhook URL as:
   `https://<project-ref>.supabase.co/functions/v1/nodle-webhook`
5. Configure the same secret in Nodle's webhook settings.

The endpoint rejects unsigned requests. Keep the secret out of browser/mobile code and Git.

## Register a beacon binding

After a SafeTag item and its Nodle fleet/device are provisioned, an authenticated owner can create a mapping. Example SQL for an administrator during the pilot:

```sql
insert into public.asset_beacon_bindings (item_id, fleet_identifier, device_identifier)
values (
  '<SAFEtag-item-uuid>',
  'ibeacon:<fleet-uuid>',
  'ibeacon:<fleet-uuid>#<major>#<minor>'
);
```

The fleet and device identifiers above are examples of the identifier format documented by Nodle; use the exact values returned by the Nodle dashboard/API for the provisioned beacon.

## Webhook payload compatibility gate

Nodle's public API page documents the `ping.detected` and `tracked.registered` event names and the HMAC header, but does not publish a complete example of the event body schema. The handler therefore accepts common field aliases and retains the raw event payload. Before enabling production tracking, obtain a real signed sample from Nodle and verify that its device/fleet identifiers and coordinate fields map correctly. If the provider uses a different field shape, update `normalizeRecord` in the function and add a fixture test first.

## Current limits

- No Nodle credentials, beta approval, real beacon, or signed webhook sample are included in this repository change.
- South Korea coverage and sighting density have not been independently verified. Inspect the Nodle Network Explorer and run a local pilot before making coverage claims.
- iOS/Android background scanning and battery/permission policies apply when SafeTag's own mobile app is used as a reader. This webhook integration instead receives sightings from Nodle's existing reader network.
- This does not make a passive RFID sticker detectable at a distance. The beacon must be a compatible BLE device; battery-free performance depends on the actual Nodle-supported ambient-powered beacon hardware.
