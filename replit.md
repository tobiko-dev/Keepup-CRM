# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

- **`artifacts/orbit`** — Keepup, a personal CRM web app (React + Vite + Tailwind v4 + Clerk auth). Sold as a one-time $39 lifetime purchase (free tier capped at 25 contacts). Uses warm earth-tone palette with Fraunces serif + Inter sans. (Directory/package name `orbit` is the original internal slug and is kept for routing stability; the product brand is Keepup.)
- **`artifacts/api-server`** — Express 5 API backing Keepup. Routes: `/api/contacts`, `/api/contacts/:id/interactions`, `/api/dashboard/*`, `/api/me`, `/api/billing/checkout`, `/api/billing/webhook` (raw body Stripe webhook). Auth via Clerk; user records auto-provisioned on first authenticated request.
- **`artifacts/mockup-sandbox`** — design canvas sandbox (scaffolding, unused for Keepup production).

## Domain schema (`lib/db/src/schema`)

- `users` — id, clerkUserId (unique), email, lifetime (bool), createdAt
- `contacts` — id, userId, name, email, phone, company, role, location, circle (inner|close|casual|distant), cadenceDays, birthday (date), notes, tags[], lastInteractionAt, createdAt, updatedAt
- `interactions` — id, userId, contactId, kind (call|message|email|meeting|note|gift|other), summary, occurredAt, createdAt

## Billing

- Real Stripe Checkout when `STRIPE_SECRET_KEY` is set; webhook at `/api/billing/webhook` requires `STRIPE_WEBHOOK_SECRET` and flips `users.lifetime=true` on `checkout.session.completed`.
- In **development only** (`NODE_ENV !== 'production'`) and with no Stripe key, `/api/billing/checkout` grants lifetime locally as a demo. In production this returns 503 instead.
