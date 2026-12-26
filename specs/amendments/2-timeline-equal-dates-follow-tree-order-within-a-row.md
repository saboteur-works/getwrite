# AMD-2: On the Timeline, equal dates follow tree order within a row

(Gate 8, 2026-12-26)

Driven by the feature `flexible-dates`.

## What it supersedes

- `specs/features/flexible-dates/flexible-dates.requirements.md`, FR-275, replaced by the requirement below. Supersedes FR-275
- The same file's Decisions, OQ-271, "equal positions fall back to tree order", which on the Timeline now holds only within a folder's row.

## The change

- FR-282: Dates MUST be ordered by where their period starts, the earliest point in time it covers. On equal starts the broader date MUST come first, so a day precedes the times on that day. An approximate mark MUST NOT move a date. Dates before the common era MUST come before dates in it. Dates in equal positions MUST follow tree order; on the Timeline, this applies within each folder's row, and rows keep their own order.

Where another requirement or decision refers to FR-275, read FR-282.

## Evidence

- The Timeline gives each folder its own row, and tree order across rows would make keyboard focus jump between rows.
- The owner approved this amendment at Gate 8 on 2026-12-26.
