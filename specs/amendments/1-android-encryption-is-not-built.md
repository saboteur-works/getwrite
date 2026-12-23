# AMD-1: Encryption on Android is planned, not shipped

(Owner, 2026-12-22)

## What it supersedes

- `specs/concept.md`, Core Concept ("Writers can encrypt a project end-to-end on desktop and Android") and Feature Milestones ("End-to-end encryption — *shipped* on desktop and native Android"), as far as they say it ships on Android.
- `specs/product.md`, US-16 and the encryption constraint, in the same respect. US-16 stays: the desktop part is delivered, and Android is still wanted.
- `specs/product.md`, FR-25, replaced by the two requirements below. Supersedes FR-25

## The change

- FR-266: The desktop app MUST support per-project, opt-in end-to-end encryption: a workspace keyring with an unlock and lock session, sealed (AES-256-GCM, Argon2id-derived) file bodies for project content, crash-safe and resumable conversion between plaintext and encrypted storage in both directions, and a plaintext export escape hatch. [US-16]
- FR-267: The Android app MUST support the same encryption, on the same terms. Until it does, it MUST NOT offer encryption or describe its files as encrypted. [US-16]

The hosted deployment stays excluded behind its fail-closed, server-side gate. Where another requirement refers to FR-25, read FR-266 for desktop and FR-267 for Android.

## Evidence

- `native-bootstrap.ts` binds the plain Capacitor filesystem adapter with no encrypting layer, so files on Android are written as they are (`docs/features/inbox.md`, "Native storage has no encryption layer").
- `ProjectEncryptionPanel.tsx` shows nothing on Android, and the Android build leaves out the encryption route.
- `native-encrypted-project-guard.ts` refuses a capture into a project marked as encrypted.
- The owner confirmed on 2026-12-22 that encryption on Android is still planned.
