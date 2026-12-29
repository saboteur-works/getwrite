# Task 11: unavailable date orders and the open grid

Base commit: `66eda491`. Date: 2026-12-28.

## When a date order cannot apply

One rule, `getDateOrderProblem` in `organizerArrangementAvailability.ts`, used
for saved arrangements and for the open grid. In this order:

| State | Reason | Text |
| --- | --- | --- |
| Event Date, Timeline fields off | `event-date-off` | "This arrangement is ordered by Event Date, and the Timeline fields are off." |
| Event End Date, Timeline fields off | `event-end-date-off` | "This arrangement is ordered by Event End Date, and the Timeline fields are off." |
| Field not in the schema | `date-field-missing` | "The date field this arrangement is ordered by no longer exists." |
| Field not of type `date` | `date-field-retyped` | "The field this arrangement is ordered by is no longer a date field." |

The four reasons were added to `OrganizerUnavailableReason`
(`src/lib/models/organizer-grid-types.ts`, outside the task's file list).

## The open grid

`useOrganizerPicks` drops a chosen date order when the rule reports a problem,
which leaves no choice: the source's default, with source and Rows unchanged.
No message, for Event Date and Event End Date as well as for custom fields.
Nothing is judged while the selected project is not in the store. Undoing the
change does not bring the date order back. An applied arrangement stays named
and reads "Changed since applied". `OrganizerView.tsx` did not change.

## Readings of the spec made here

- A deprecated date field is neither deleted nor retyped: an arrangement using
  it stays available and an open grid keeps the order. Task 8 does not offer a
  deprecated field in the picker.
- A date field the sidebar offers for none of the current cards (subtype or
  folder group) is not lost.

## Also changed

Availability now reads the schema through `selectActiveProjectMetadataSchema`,
as the pickers do. A project with no stored schema was read as having no
fields; it is now read as having the default ones, which also applies to
arrangements grouped by a field.

## Checks

The new tests failed before the implementation (26 failures under
`organizerArrangement useOrganizerArrangements`). After it:

| Command | Result |
| --- | --- |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0 (warnings only) |
| `pnpm test:ci organizer` | 43 files; 827 passed, 1 expected fail |

Not run: the app (so not the desktop or phone widths in a real browser; the
reason text is covered in jsdom), the full suite, e2e and any build.
