# Open follow-ups

### FU-11: Check the licences of the Rust packages compiled into the citation engine

- Feature: citations-at-compile
- What: `tools/hayagriva-wasm/Cargo.lock` lists 74 packages, this repository's wrapper included. The bundled licence file covers Hayagriva, the citation style and the locale only. Find out which packages end up in the `.wasm` and what notices their licences ask for, then add any that are missing.
- Why deferred: found after the feature shipped. No record of a check was found.
- Raised: 2026-12-22
