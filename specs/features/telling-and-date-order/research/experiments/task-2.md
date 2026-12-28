# Task 2: ordering, places and jumps

Base commit: `a091c779`. Date: 2026-12-28.

## Built

`frontend/src/lib/models/telling-order.ts`, with
`frontend/tests/unit/telling-order.test.ts`.

```ts
orderByTelling<T extends TellingDocument>(
  documents: readonly T[],   // As written order, already narrowed
  dateField: string,         // userMetadata key: storyDate, storyEndDate, custom
): TellingOrder<T>
```

- `TellingOrder<T>`: `asWritten` (every document), `chronological` (dated
  only), `undated` (As written order), `jumps`.
- `TellingEntry<T>` is `DatedEntry<T> | UndatedEntry<T>`, told apart by
  `status`. Both carry `document` (the caller's object) and `writtenPlace`.
- `DatedEntry<T>`: `chronologicalPlace`, `date` (`FlexibleDate`), `jump`
  (the jump arriving at it, or null).
- `UndatedEntry<T>`: `notUnderstood`, the stored text, or null for no value
  (absent, null or empty text). Test it against null, not for truth.
- `TellingJump`: `fromId`, `toId`, `direction` (`"back"` or `"ahead"`).
- `TellingDocument`: `id`, `type`, `userMetadata?`. `AnyResource` satisfies it.

## Choices

- Jumps follow FR-288: a step, as written, between consecutive dated documents
  whose arrival is not the next one in chronological order.
- A jump is recorded on the document it arrives at.
- Chronological places count dated documents only, from 1.
- Entries with `type === "folder"` are dropped before any place is counted.
- A stored value that is not text is reported as `String(value)`, so it does
  not read as absent.
- The module imports only `flexible-date` and `flexible-date-format`. Its test
  checks that list and that the code names neither `Date` nor `JSON`;
  `flexible-date-import-graph.test.ts` covers those two imports.

## Commands (from `frontend/`)

| Command | Result |
| --- | --- |
| `pnpm test:ci telling-order` before the module existed | 1 file failed, module not found |
| `pnpm test:ci telling-order` | exit 0, 20 tests passed |
| `pnpm test:ci flexible-date-import-graph` | 6 tests passed |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0, 0 errors, 458 warnings |
| `pnpm exec prettier --check` on the two code files | passed |

## Not verified

- No app code calls the module yet. The whole test suite, `pnpm knip` and the
  CLI build were not run.
- Nothing was measured on a large list.
