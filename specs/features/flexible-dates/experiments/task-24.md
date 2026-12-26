# Task 24: e2e run and app checks

Run 2026-12-25 on macOS, by the pipeline lead. The app checks used a seeded
throwaway project in a temporary folder.

## End-to-end suite

`pnpm test:e2e`, main checkout, outside the command sandbox.

| Commit     | Passed | Skipped | Failed | Notes                                                                                                                                          |
| ---------- | ------ | ------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `15f25824` | 325    | 1       | 3      | One `query-date` case at desktop, phone and dark. The test expected a read-back without `c. `; the app followed SR-9. The test was corrected. |
| `6f04b7be` | 332    | 1       | 0      | Run on the working tree committed as this.                                                                                                     |
| `c25bfed2` | 335    | 1       | 0      | Run on the working tree committed as this.                                                                                                     |
| `ff4ac342` | 335    | 1       | 0      | After the SR-9 wording change.                                                                                                                 |
| `eeb540a7` | 338    | 1       | 0      | After the code review fixes; run on the working tree committed as this.                                                                        |

## Agent checks

"First" is `15f25824`; "final" is `c25bfed2`. Checks marked first were not
repeated on the final commit.

| Check                                                            | Result | Commit                                     |
| ---------------------------------------------------------------- | ------ | ------------------------------------------ |
| Desktop browser: typing, read-back, Enter, Escape, leaving a box | Pass   | first                                      |
| Desktop browser: Timeline, count of dates not understood         | Pass   | first                                      |
| Desktop browser: tooltip                                         | Pass   | `b5dc93cb`, with the media fix in progress |
| Desktop browser: panel, for text items                           | Pass   | first                                      |
| Desktop browser: panel, for an image item                        | Pass   | final; failed at first (see below)         |
| Queries over HTTP, each operator and refusal                     | Pass   | first                                      |
| Query builder: entry, refusal, saving, reopening "is between"    | Pass   | first; box fit on final                    |
| Smart folder results, goal filter, folder sidebar                | Pass   | `b5dc93cb`, with the media fix in progress |
| Organizer cards, merge dialog                                    | Pass   | `b5dc93cb`, with the media fix in progress |
| Label rename on opening an older project                         | Pass   | first                                      |
| Old stored values, host time zone west of UTC                    | Pass   | first                                      |
| Reload with uncommitted text (Chromium)                          | Pass   | first                                      |
| Phone width 412×915: panel by tap, no horizontal overflow        | Pass   | first                                      |
| Dark scheme: panel and dashed bars                               | Pass   | first                                      |
| `pnpm smoke:sharing`: 37 checks, 0 failures                      | Pass   | final                                      |
| Unpacked desktop app: window closed with uncommitted text        | Pass   | final                                      |
| Unpacked desktop app: app quit with uncommitted text             | Pass   | final                                      |

No audio item on the Timeline was opened in the running app; component tests
cover it.

## Faults found and fixed

- `6f04b7be`: the outline of a dashed bar nearly vanished on hover (SR-18);
  some saved date conditions reopened without their value (SR-16); the daily
  writing log failed on a malformed metadata schema (SR-15); a value of only
  spaces had two messages in a query (SR-16).
- `c25bfed2`: activating an image on the Timeline switched to the media view,
  so its panel was never seen (SR-21). The owner decided on 2026-12-25 that the
  Timeline stays open. The second "is between" box ran 24px past its condition
  in a 1280px window (SR-16).
- `eeb540a7`, from the code review of pull request #352: right-clicking a date
  box stored unfinished text, and Paste then landed at the wrong place (SR-11).
  Checked afterwards in the desktop browser: Paste, Cut, closing the menu, and
  selecting another item with unfinished text. Not checked on a phone. The
  other review fixes are covered by component and unit tests.

## Hardware checks (owner)

Run 2026-12-25 to 2026-12-26 by the owner, on builds from `c25bfed2`.

| Check                                                                                                                                                                    | Result |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| Second device over home-network sharing: pairing, typing a date, leaving a box without Enter, the Timeline and its panel, and the dates on the Mac afterwards             | Pass   |
| Android app (debug build installed over the existing app): typing a date, leaving a box without Enter, the Timeline and its panel, a confirmed date kept after reopening | Pass   |

The phone's keyboard offered a correction but changed nothing unless it was
accepted.

The owner's decision on the SR-9 read-back wording (2026-12-26) came from these
checks. The change was made after them, so it was not repeated on hardware.

## Not verified

Safari and Firefox, and older GetWrite builds opening a project with new-form
dates.
