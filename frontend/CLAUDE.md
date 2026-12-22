# frontend/CLAUDE.md

Rules for work under `frontend/` (`getwrite-frontend`: Next.js App Router, Redux Toolkit, TipTap, Zod, Storybook, all UI tests). Paths are relative to `frontend/` unless they start with `docs/`, `specs/`, `electron/` or `cli/`. Repo-wide rules are in the root `CLAUDE.md`.

Before changing a module, read its part of the [code map](../docs/architecture/code-map/README.md): it names the files, the invariants and the known gaps. Behaviour is described in `docs/features/`.

## Commands (run from `frontend/`)

```bash
pnpm dev        # dev server
pnpm typecheck  # tsc --noEmit
pnpm lint       # ESLint
pnpm build      # next build
pnpm test       # Vitest (watch)
pnpm test:ci    # Vitest (single pass)
pnpm test:e2e   # Playwright; builds Storybook and serves it on :6006 itself (stop `pnpm storybook` first)
pnpm test:sharing-smoke  # sharing-gate refusal smoke; needs a built standalone server (pnpm build, then copy .next/static into .next/standalone/frontend/.next/static)
pnpm build:native        # Android static export
```

## Testing and Storybook

- Tests live in `tests/`; prefer TDD and extend an existing test file before creating one. E2E (`e2e/`) runs against Storybook. Accessibility conventions: `docs/standards/accessibility.md`.
- Never invent component props: open the component source and its `*.stories.tsx` first; story names may not match prop names.
- A component that starts requiring a React context needs a decorator in `.storybook/preview.tsx`.

## Paths, ids and schemas

- A project route derives its root from a server-validated `projectId` (`src/lib/models/project-path.ts`). Never accept a client-supplied `projectRoot` or path.
- Check resource and folder ids from the client with `src/lib/models/resource-id.ts` at the route.
- Two schema files, deliberately not unified: `src/lib/models/schemas.ts` gates persisted data; `src/lib/api/schemas.ts` gates HTTP responses and strips undeclared keys, so declare a new persisted field there too if a client reads it.
- `field-subtype-scope.ts` must not import `schemas.ts`.
- A revision's stored `filePath` is never sent to clients and never read back.

## Locks and writes

- Write `project.json` only through `updateProjectJson`, and an existing sidecar only through `mutateSidecar`; do the read inside the callback.
- The per-file lock (`withFileLock`) is innermost: take no other lock inside it, including another file lock. Allowed: `acquireLock` then file lock, `withMetaLock` then file lock, `acquireLock(revision-content)` then `withMetaLock`.
- `withMetaLock` and `acquireLock` are not reentrant. Inside `withMetaLock`, do not call `persistMentionIndex` or `persistBacklinks`.
- A config setter touches only its own keys and rejects an invalid number; it does not clamp.
- To clear an optional sidecar key, send it in `clearKeys`: an `undefined` value does not survive JSON.
- `updateSidecarCore` stores only its allowlisted client keys. A server-owned key needs its own writer.

## Transports

- Put logic in `lib/models/<x>-core.ts`; the HTTP route and the native backend both call it, so validation is the same on both.
- `createTransport` is the only place HTTP and native diverge. A native backend needs a `.web-stub.ts` pair and an alias in `next.config.mjs`, so no `node:*` code enters the web build. Split and merge are HTTP only, by design.
- Whether a read rejects or degrades to a fallback is part of each site's contract. Do not change it when adding validation.
- Validate every parsed response body with a schema and report a failure through `reportTransportValidationFailure`. Never log the raw body: it can hold decrypted prose.
- State updates through explicit API calls. There is no optimistic or auto-sync layer.

## Failures

- Rethrow a locked-access error (`isLockedAccessError`) at every catch site; never turn it into `{}`, `null`, `[]`, `false` or `0`. See `docs/standards/failure-visibility.md`.
- A figure or list that could not be read is shown as unavailable, never as 0 or empty.
- A stored value that is not in its list, or does not parse, is shown as stored and never rewritten on load.
- A marked encrypted project with no usable key never falls through to the plain adapter.

## Modules and import graphs

- Model code reachable from `src/lib/core.ts`, and the split, merge, claims, citations and folklore model files, import no React, JSX or JSON. The split, merge, claims and citations ones import no `node:*` either. Import-graph tests in `tests/unit/` check this.
- Only `engine-nspell.ts` imports `nspell`.
- Read a module switch through `isModuleEnabled` and project statuses through `selectActiveProjectStatuses`.

## Auth and home-network sharing

- `isHostedAuthActive()` is the one test for hosted auth. Desktop never runs auth code, and sharing never runs with hosted auth.
- `proxy.ts` only calls `runGate`. Route code learns who is calling only from the `x-getwrite-classification` header the gate sets; never use the peer address or `X-Forwarded-For`.
- A missing or unreadable classification or limits file means restricted.
- No HTTP route changes a limit, manages devices or toggles sharing; those are desktop IPC only.
- Sharing is plain HTTP, so `crypto.randomUUID` is absent there: use `generateUUID`.

## Editor, fonts and media

- Build every `font-family` declaration with `buildFontFamilyValue`. Fonts are bundled; contact no font host.
- Never save a blob URL in a document; the stored `src` stays the web URL.
- Progress toward a goal and noise-word notes are never red.
