# SafeTag

SafeTag is a QR-based lost-and-found service. A person who finds a registered item can scan its QR code, view the public item information, and contact its owner through a private in-app conversation without receiving the owner's personal contact details.

## Project status

This repository contains the SafeTag application source and database migrations. Deployment configuration, Supabase project settings, and external provider credentials are managed separately through environment variables and provider dashboards.

## Main capabilities

- Register items and manage their QR codes
- Open a public item page by scanning a QR code
- Send private messages between a finder and the item owner
- Manage registered items through an authenticated dashboard

## Development setup

1. Install the repository's dependencies using the package manager indicated by the lockfile.
2. Create `artifacts/safetag/.env.local` from `artifacts/safetag/.env.example`.
3. Set the Supabase project URL and the Supabase anon/public key.
4. Apply the documented SQL schema and migrations to the intended Supabase project.
5. Start the app using the scripts defined in the package manifests.

Never place a Supabase service-role key, database password, signing secret, or other privileged credential in frontend environment variables or committed files. Use deployment-platform secrets for server-side functions.

## Security notes

- Public QR pages must expose only explicitly approved item fields.
- Finder conversation access is scoped by a separate private conversation token; a QR token alone must not grant access to conversation history.
- Database authorization and Row Level Security must enforce access boundaries. Frontend checks are not an authorization boundary.
- Review Supabase RLS policies, RPC grants, Edge Function authorization, storage policies, and deployment settings before production use.

## Important

This repository's presence on GitHub does not itself mean the deployed service has been independently security-audited. Verify the database state and deployment configuration separately before handling real user data.
