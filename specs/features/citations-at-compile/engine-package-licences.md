# Licences of the packages compiled into the citation engine

Checked 2026-12-22 (FU-11). The app shipped notices for Hayagriva, the citation style and the locale, and none for the other Rust packages in the engine.

## What was found

- `cargo tree` for the wasm32 target, without build-time packages, gives 57 packages besides Hayagriva and this repository's wrapper. The versions of those named in the shipped `.wasm` match `Cargo.lock`.
- All are under permissive licences: MIT, Apache-2.0 or both, Unicode-3.0 (the ICU packages), and single packages that also offer BSL-1.0, the Unlicense or 0BSD/CC0. None is copyleft.
- The MIT and Unicode-3.0 licences ask for their notice to go with every copy. The app did not include those notices.
- The Rust standard library is also inside the engine. The shipped file names the commit of Rust 1.100.0, whose toolchain lists the library's own third-party packages and their notices.

## What changed

- `tools/hayagriva-wasm/licences.mjs` writes all the notices to `frontend/public/licences/citations-engine-packages.txt`, and `build.sh` runs it. App Settings, Licences, names the file.
- Where a package offers a choice, its MIT text is used (BSL-1.0 for `ryu`).
- `roman-numerals-rs` ships no licence file. It is offered under 0BSD or CC0-1.0, neither of which asks for a notice.
- `addr2line`, `adler2`, `miniz_oxide` and `object` are built with the standard library but are not in rustc's list of its notices, and their names do not appear in the engine, so they are not credited.

This is a reading of the licence texts, not legal advice. Only the citation engine was checked, not the app's npm packages.
