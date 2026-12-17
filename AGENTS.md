<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project: Logistikek — Yazen Delivery Platform

Operations and logistics management platform for courier and delivery agencies in Morocco (French UI). Covers parcels, pickups, inter-agency dispatch, driver deliveries, returns, billing, expenses, stocks, network partners, public tracking, and PBAC-based staff permissions.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict), Tailwind CSS v4
- shadcn/ui + Base UI + Radix primitives, lucide-react, sonner
- NextAuth v5 (Credentials + bcrypt, JWT sessions)
- Prisma ORM + PostgreSQL 17 (local dev via `docker-compose-dev.yml`)
- Zod for validation, React Hook Form for complex forms, jsPDF for documents
- Tests: Node test runner via `tsx --test`; E2E via Playwright

## Commands

- `npm run dev` — start dev server (Turbopack)
- `npm run build` / `npm start` — production build / serve
- `npm run db:up` / `npm run db:down` — start/stop local PostgreSQL
- `npm run db:migrate` / `npm run db:studio` — Prisma migrations / Studio
- `npm run lint` — ESLint
- `npx tsc --noEmit` — type check
- `npm test` — unit tests (only files matched by the `test` script globs)
- `npm run test:e2e` — Playwright

## Repository Structure

- `src/app/` — routes: `(public)` public pages, `(auth)` auth pages (`/connexion`), `(dashboard)` app pages, `api/` route handlers
- `src/core/authorization/` — permission catalog (`catalogue/permissionCatalog.ts`), guards, session helpers
- `src/modules/<module>/` — feature modules (`auth`, `permissions`, and future `colis`, `agencies`, `couriers`, `billing`, ...)
- `src/components/ui/` — shared shadcn/Base UI primitives
- `src/lib/` — `db.ts` (Prisma client), `auth.ts` (NextAuth config), types, utils
- `prisma/` — `schema.prisma`, migrations, seed scripts (`seed.ts`, `seed-realistic.ts`)
- `example/` — **reference implementation** of the complete platform (SQLite-backed) and target architecture docs in `example/docs/`. Use it as the behavioral/feature blueprint when porting modules to the root PostgreSQL app; do not import from it at runtime.

## Domain Model (`prisma/schema.prisma`)

- Auth/RBAC: `User`, `TeamMember`, `Agent`
- Network: `Agence`, `ClientAccount`, `Boutique`, `Livreur`, `Ramasseur`
- Parcels: `Colis`, `ParcelEvent`, `ColisMessage`
- Logistics: `BonRamassage`, `ExpeditionAgence`, `LivraisonLivreur`, `RetourColis`
- Finance: `FactureClient`, `FactureAgence`, `FactureLivreur`, `Depense`
- Inventory: `ProductStock`, `StockIncreaseRequest`
- Support/Config: `Reclamation`, `BlacklistEntry`, `Annonce`, `ContactMessage`, `SystemConfiguration`
- Roles: `admin`, `agent`, `client`, `client_user`, `livreur`, `ramasseur`, `agence` (see `src/lib/types.ts`)

## Module Conventions

Each module in `src/modules/<module>/` follows:

- `types.ts` — module-specific types; re-export shared types
- `schemas.ts` — Zod input schemas shared between forms and server actions
- `permissions.ts` — module PBAC checks (reuse the central catalog)
- `repository.ts` — server-only Prisma queries with scoping, filtering, sorting, pagination, aggregation in SQL
- `service.ts` — server-only business logic, authorization/ownership checks, transactions, typed results
- `actions.ts` — `"use server"` actions: parse `FormData`, validate with Zod, call service, `revalidatePath`/`redirect`
- `components/`, `forms/` — server components and minimal client leaves

Do not import `repository.ts`, `service.ts`, Prisma, or server-only helpers into Client Components. Never trust hidden form inputs for actor, tenant, price, or status.

## Architecture Rules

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

## UI Components (shadcn)

- Always build new pages, forms, dialogs, tables, and custom components using the existing shadcn/ui primitives in `src/components/ui/` (Button, Input, Form, Dialog, Sheet, Table, Select, Card, Tabs, etc.).
- Do not create raw HTML equivalents (`<button>`, `<input>`, `<select>`, `<dialog>`, custom modal/table markup) when a shadcn component exists — compose and extend the shadcn primitives instead.
- Add missing shadcn components through the shadcn CLI (`components.json` is configured) rather than hand-rolling replacements, and keep them consistent with the current styling tokens and variants.
- Style with Tailwind utility classes and `cn()`; avoid ad-hoc CSS or inline styles unless unavoidable.

## Additional Project Rules

- Never hard-delete business records; use status/cancellation/archiving flags.
- Enforce maker-checker on billing/expense validation and other sensitive workflows where the creator cannot also validate.
- Keep secrets and credentials out of source: no hard-coded demo passwords/API tokens in client code; read auth secrets from environment (`AUTH_SECRET`, required in production).
- Use `@/` path aliases inside `src/`. `example/` uses relative imports and is self-contained — do not mix its aliasing.
- Keep `AGENTS.md`'s Next.js block intact; `next dev` regenerates it.
