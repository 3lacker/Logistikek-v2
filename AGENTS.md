<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

Architecture Rules

Follow a server-first, modular monolith architecture.

Use Server Components by default for reading data, filtering, searching, and pagination.

Use Server Actions by default for mutations (create, update, delete).

Use API Routes only when necessary: Auth.js, polling, autocomplete, webhooks, file downloads, or external consumers.

Never call internal API Routes from Server Components.

Use Client Components only when browser-side interactivity is required.

Keep business logic in shared services and database access in repositories. Avoid duplication.

Enforce Auth.js authentication, PBAC permissions, resource ownership, and input validation server-side for every operation.

Perform filtering, sorting, searching, pagination, and aggregation at the database level.

Select only necessary fields, prevent N+1 queries, and minimize client-side JavaScript.

Use permission-aware caching and appropriate revalidation after mutations.

Do not remove existing API Routes without migrating and testing their consumers.

Run type checking, linting, relevant tests, and production build before declaring completion.
