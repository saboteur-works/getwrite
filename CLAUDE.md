# CLAUDE.md

Repo-wide rules only. Each package has its own `CLAUDE.md`, which Claude Code loads when working there: `frontend/`, `electron/`, `cli/` and `android/`.

## Project Overview

**GetWrite** is a local-first, file-system backed writing workspace. There is no database: projects, resources and metadata persist as JSON files and directory structures under `projects/` at the repo root (one UUID-named folder per project). The stack is Next.js (App Router), React 19, Redux Toolkit, TipTap and Zod. It ships as a hosted Next.js app, as a desktop Electron app that bundles the Next.js standalone server, and has a Capacitor Android shell (ADR-021) whose app build is the frontend's `pnpm build:native`; its Gradle build is still a placeholder.

## Documents

This repository follows the [Saboteur document structure](https://github.com/saboteur-labs/standards/blob/main/project-structure/documents/README.md) and is moving into it feature by feature. Start from:

- `specs/product.md`: the product spec, fixed as it stands. Its decisions are in `specs/product.decisions.md`.
- `planning/questions.md`: open questions. `planning/defects.md` and `planning/follow-ups.md`: open defects and deferred work.
- `planning/index.md`: every feature with its status, milestone and requirements. The older numbered list, `specs/product/getwrite.features.md`, is history: use it only to look up a feature number.
- `docs/glossary.md`: what each product term means. Look a term up there before you use it or name a new one.
- `docs/areas/`: how each area works now; areas not moved yet are in `docs/features/`. `docs/architecture/code-map/`: where things are in `frontend/`.

A feature's records are in `specs/features/<slug>/`, as `<slug>.spec.md`, `<slug>.tasks.md` and `research/`. Not moved yet: most older specs, at `specs/features/<slug>.md`, and the earlier numbered specs in `specs/001-…` to `005-…`. A task records its own results in `specs/features/<slug>/research/experiments/task-<n>.md`, never directly in `research/experiments.md`, so tasks running in parallel never edit the same file; the lead links or summarises them in `experiments.md` at close-out.

## Commands

A pnpm workspace (pnpm@10.28.0, pinned; Node managed by Volta).

Repo-root scripts:

```bash
pnpm start            # alias for: pnpm --filter getwrite-frontend dev
pnpm electron:dev     # tsc + electron dist/main.js (electron workspace)
pnpm electron:build   # build frontend + electron
pnpm electron:package # electron-builder
pnpm storybook        # frontend storybook (port 6006)
pnpm knip             # dead-code / unused export check
```

Frontend checks run from `frontend/`: `pnpm typecheck`, `pnpm lint`, `pnpm test:ci`, `pnpm test:e2e` (builds and serves Storybook itself on :6006; stop `pnpm storybook` first, or the run refuses the port). Full list in `frontend/CLAUDE.md`.

**Next.js DevTools MCP**: when a task involves running, debugging, or modifying the Next.js app itself (dev server, App Router routing, server components, build config, caching), call the `init` tool from `next-devtools` first. Skip it for tasks that only touch unrelated files (CLI, models, Electron, docs).

## Running git from outside the repo

Claude Code's command sandbox allows writes only under the session's working
directory. If the session's cwd is _not_ this repo, writes into `.git/` are denied:

```
$ touch /path/to/getwrite/.git/probe
touch: ... Operation not permitted
```

This splits git commands into two cases:

- **Read-only (`git log`, `git diff`, `git show`, `git status`) — works from anywhere.**
  These only _opportunistically_ refresh `.git/index`; git tolerates that write failing
  and still prints correct output. Use `git -C /path/to/getwrite …` rather than `cd`.
- **Mutating (`git commit`, `git checkout`, `git merge`, `git rebase`) — needs cwd inside
  the repo.** These genuinely must write to `.git/`, so they fail rather than degrade.
  `-C` is not a workaround; start the session in the repo.

**Do not disable the sandbox to run read-only git.** `git log --oneline main..HEAD` and
`git diff --stat main..HEAD` both succeed sandboxed — a `dangerouslyDisableSandbox`
prompt on those is a preemptive guess, not a real denial, and escaping buys nothing.

A PreToolUse Bash hook, `.claude/hooks/guard-worktree-git.py` (registered in
`.claude/settings.json`), separately blocks whole-tree `git checkout`/`restore … .`
and `git reset --hard <other ref>` in the main worktree, and — while
`.claude/.pipeline-active` exists — also blocks bare `git reset --hard`, `git switch`,
and `git checkout <existing ref>`; single-path restores, `git show <ref>:<path>`,
`git worktree add`, and other worktrees are unaffected. It exists because a subagent
once overwrote the main worktree from another ref during a pipeline run.

## Standards & Authority Hierarchy

When resolving conflicts, precedence is: **specs (`specs/`) → existing code → `docs/standards/*` → explicit instructions → conventions**

Key standards (read these before making significant changes):

- `docs/standards/typescript-implementation.md` — No `any`, explicit types, pure functions, single responsibility
- `docs/standards/testing.md` — Test structure and node version requirements
- `docs/standards/template-integrity.md` — Minimal patch-style edits to template-derived files
- `docs/standards/storybook-implementation.md` — Component documentation requirements
- `docs/standards/code-documentation.md` — Code documentation conventions
- `docs/standards/package-selection.md` — Guidance on adding dependencies
- `docs/standards/storage-context.md` — Request-scoped `StorageContext` seam: when routes/CLI/background jobs must establish it
- `docs/standards/security.md` — Fail-closed defaults, no client-supplied paths, boundary validation, tenancy, crypto, secrets
- `docs/standards/failure-visibility.md` — A failure must not render as absence: narrow catches, never return the same value for "failed" and "empty"
- `docs/standards/accessibility.md` — WCAG 2.1 AA target, semantic roles, keyboard operability, a11y test conventions

## Styling

Brand name: **GetWrite** (one word, camelCase). Parent brand: **Saboteur LLC**.

- **Color tokens**: `black`, `white`, `red` (#D44040), `mid`, `surface` variants, and `fg-tertiary`/`fg-inv-tertiary` (AA-contrast secondary text — `mid` is structural/decorative only, never text)
- **Red is reserved** for position/canonical state indicators only — never for actions or alerts. The `destructive` Button variant is styled identically to `secondary` (no red); danger is conveyed by label and confirmation dialog only. The rule covers colors the UI chooses; a color the writer picks (e.g. a highlight color) may be red, and UI defaults stay non-red
- **Typography**: IBM Plex Sans (UI), IBM Plex Mono (code), IBM Plex Serif (editor body only)
- **Editor line height**: 1.8+ minimum — this is essential for writers
- Dark/light mode support via CSS tokens defined in `styles/`
- Tailwind CSS 4 with brand tokens extended in theme config

Detailed styling guidance exists in STYLING.md

## Testing

Unit, integration, component and a11y tests live in `frontend/tests/`; E2E (`frontend/e2e/`, Playwright, Chromium only) runs against a built Storybook that `pnpm test:e2e` builds and serves itself. Prefer TDD and extend an existing test file before creating one. Never use a prop on an in-project component without opening its source and stories first. Details in `frontend/CLAUDE.md` and `docs/standards/testing.md`.

## Surfaces

The environments a user-facing change must work in. The saboteur-ship pipeline reads this list: done conditions name the surfaces a task can behave differently on, command smokes run after the last wave, run books are followed before handover, and only `hardware` surfaces are handed to the owner.

Command smokes that build (`smoke:sharing`, the packaged desktop app) run in the main checkout: `next build` fails in a git worktree here (Turbopack: "Symlink … points out of the filesystem root"), with the sandbox on or off.

- Desktop browser, 1280×800 — `pnpm dev`, a real browser — agent
- Phone width, 412×915 (layout switches at `max-width: 767px`) — `pnpm dev`, a real browser at that size; jsdom has no layout — agent
- Dark colour scheme — `pnpm dev` with the browser's `prefers-color-scheme: dark` — agent
- Home-network sharing, server gate — the built standalone server with sharing on, checked over loopback; no desktop window needed — agent
  Smoke: `pnpm smoke:sharing`
- Home-network sharing, a second device — desktop app with sharing on, opened from another device at `http://<LAN address>:7340`, an insecure origin; pair with the code shown in the desktop window — hardware
- Hosted auth (Postgres, SMTP, production build) — Docker Compose — agent
  Smoke: run book `scripts/hosted-smoke/README.md`
- Packaged desktop app — `pnpm electron:build && pnpm --filter getwrite-electron exec electron-builder --config electron-builder.yml --dir -c.mac.forceCodeSigning=false` (unpacked, no DMG or notarization; needs the sandbox off to download Electron into `~/Library/Caches/electron`), then run `dist-electron/mac-arm64/GetWrite.app` — agent
- Android app on a device — `pnpm --filter getwrite-frontend build:native`, installed on the owner's phone — hardware
