# Open questions

## Product

### OQ-266: Where do a Source's attachments go on a split, and on a merge, where do the absorbed Source's attachments go?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-266)
- Raised: Owner, 2026-11-16
- Impact: FR-265, FR-261; US-55, US-56. Read 2026-11-16: `docs/features/sources.md` (attachments are not tree items and have no revisions; a removed or replaced attachment goes to Trash as its own item kind).

### OQ-267: What happens to a text excerpt whose marked passage moves in a split or merge, and to a citation that targets it?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-267)
- Raised: Owner, 2026-11-16
- Impact: FR-265, FR-242; US-55, US-56. Read 2026-11-16: `docs/features/sources.md`, `docs/features/annotations.md`.

### OQ-268: What happens to an attachment excerpt, which has a locator and no mark, when its attachment's Source is split or merged?

- Concerns: [product.md](../specs/product.md); what is known so far is in the [notes](../specs/research/open-product-questions.md#oq-268)
- Raised: Owner, 2026-11-16
- Impact: FR-265; US-55, US-56. Read 2026-11-16: `docs/features/sources.md`.

## home-network-sharing

### OQ-269: Does a paired device stay paired when the desktop app is upgraded?

- Concerns: [home-network-sharing.md](../specs/features/home-network-sharing.md)
- Raised: Owner, 2026-10-09
- Impact: FR-17 and FR-26 of that spec (its OQ-8). Settled by upgrading the desktop app with a paired device at the next release.

### OQ-270: Does the development server honour `HOSTNAME`?

- Concerns: [home-network-sharing.md](../specs/features/home-network-sharing.md)
- Raised: Owner, 2026-10-09
- Impact: FR-4 of that spec (its OQ-3), in development only. A phone connected with `HOSTNAME=0.0.0.0`, but no control run was made without it.
