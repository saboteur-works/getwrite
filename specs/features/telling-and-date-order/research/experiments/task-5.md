# Task 5: D-53, a title click must not swallow the next view switch

**Date:** 2026-12-28. **Base commit:** `046d9344`. Task 1 recorded that D-53 happens in the card list and the grid, so branch (a) applies.

**Test:** `frontend/tests/appShellOrganizerTitleClickViewSuppression.test.tsx`, extended with five cases. Each clicks the title "Text Card A" 0, 1 or 2 times, then selects "Text Card B" through the store (as the tree does) and expects the Edit view.

## Before any fix

2 failed, 5 passed (the 2 existing cases included).

| View | Title clicks | Result |
|---|---|---|
| Card list | 1 (control) | passes |
| Card list | 2 | **fails**, stays on the Organizer |
| Grid | 0 (control) | passes |
| Grid | 1 (control) | passes |
| Grid | 2 | **fails**, stays on the Organizer |

This is the same pattern Task 1 saw in the app.

## Testing D-53's reading of the code

A temporary probe, removed afterwards, printed `suppressNextViewAutoSwitch` after each click.

- In both views it read `false` after the first click and `true` after the second click on the same title.
- With nothing else changed, clearing the flag by hand before selecting "Text Card B" made all 7 cases pass.

So in this test the flag left `true` by the second click is what stops the next switch. The effect in `AppShell.tsx` that clears the flag runs when the selected id or type changes, and a second click on the selected card changes neither.

## Fix

`handleSelect` in `OrganizerView.tsx` and `OrganizerGridView.tsx` returns early when the card is already selected, so the flag is not set. `AppShell.tsx` is unchanged.

## After the fix

- The test file: 7 passed.
- `pnpm typecheck`: exit 0.
- `pnpm lint`: exit 0 (0 errors, 458 warnings).
- `pnpm test:ci appShell`: exit 0, 88 passed.
- `pnpm test:ci organizer`: exit 0, 722 passed, 1 expected fail.

## Not checked

The in-app check after the fix is Task 18's.
