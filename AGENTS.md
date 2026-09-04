<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# amoter1.com project rules

## Product and data boundaries

- This is a private, single-user portal. Every authenticated flow must continue to enforce the configured allowlisted email on the server.
- Do not change Supabase table or column names, RLS policies, Storage paths, authentication behavior, or existing API semantics unless the requested feature explicitly requires a data migration.
- Never add a service-role key to browser code. Never persist plaintext passwords or private image URLs.
- Preserve published timestamps when editing. Destructive deletion must remain explicit and recoverable through the trash flow until permanent deletion is confirmed.

## Architecture

- Keep route files focused on authentication, data loading, and composition.
- Put shared page structure in `src/components/layout`, reusable primitives in `src/components/common`, and feature UI in its domain folder (`timeline`, `transfer`, or `auth`).
- Keep server-only data access in `src/lib/<domain>/server.ts`; keep browser helpers out of server import graphs.
- Add a hook only when stateful behavior is reused. Do not hide one-off component state in a generic hook.
- Prefer Server Components. Add `"use client"` only at the smallest boundary that needs browser state or events.

## UI and interaction

- Use the design tokens in `src/styles/tokens.css`; feature-specific styles should be locally scoped when practical.
- Use Lucide through `src/components/common/icons.tsx`. Icon-only controls require an accessible label, tooltip, focus state, and disabled state.
- Use stable database IDs as list keys. Never use an array index as the key for persisted content.
- After a successful mutation, update only the affected local item and then reconcile with authoritative server data when needed. Avoid remounting the entire timeline or discarding loaded pages.
- A file upload uses a duplicate-submit lock, not debounce. One item being deleted must not disable unrelated controls.
- Honor `prefers-reduced-motion`, reserve image space, and prefer `transform`/`opacity` for animation.

## Validation and quality

- Keep TypeScript strict. Validate new external request payloads with Zod at the route boundary and validate ownership again in server/domain code.
- A change is complete only after `npm run check` and `npm run build` pass. Add focused tests for new validation, state reconciliation, or business rules.
- Run `npm run format` before final verification. Do not bypass lint or type errors with broad disables.

## Working with the owner

- Translate abstract requests into a short statement of the intended result and concrete acceptance criteria.
- Decide routine, reversible implementation details without asking. Ask in plain language only when a choice materially affects appearance, feature scope, privacy/security, recurring cost, or irreversible data.
- Flag ambiguity or conflicts early. Keep explanations outcome-focused and avoid overwhelming the owner with implementation jargon.
