# Open defects

### D-44: A desktop app built on a developer's computer contains their projects

- Area: desktop-app
- What happens: `next build` copies the repository's `projects/` folder into the standalone server, and electron-builder packages the whole server. The app does not show these projects, but anyone with the disk image can read them. Other files that are not needed ship the same way, such as `tests/`, `storybook-static/` and `test_output.log`. Release builds run in GitHub Actions from a clean checkout, where `projects/` is not present, so they should not be affected; no released file was opened to confirm it.
- Reproduce: with projects in `projects/`, run `pnpm electron:build` and package the app, then look in `Contents/Resources/frontend/.next/standalone/projects`.
- Evidence: a build of 2026-12-22 held 14 entries (12 MB); the local 2.1.0, 2.2.0 and 2.3.0 arm64 disk images in `dist-electron/` hold 9, 13 and 14.
- Found: signed-desktop-builds, 2026-12-22
