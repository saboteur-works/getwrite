# Licences of the npm packages the app ships

Checked 2026-12-22, after the same check on the citation engine.

## What was found

- The standalone server that the desktop app packages holds 75 npm packages and no licence file. Next's build leaves them out.
- None of the 84 files in the built browser chunks contains a licence comment, though they contain MIT-licensed code.
- The app already shipped notices for its fonts, its spell checker and its citation engine, and for nothing else from npm. electron-builder adds Electron's and Chromium's.
- One package that ships is copyleft: `libvips` (LGPL-3.0, with other LGPL libraries inside it), about 15 MB, copied in by Next for `sharp`. The app turns image optimization off, and the config describes it as never loaded. It was removed the same day (below).
- Every other package found in the build declares a permissive licence. The list also names packages that are installed but were not in the build, two of them under other terms: `@vercel/og` (MPL-2.0) and `caniuse-lite` (CC-BY-4.0).

## What changed

`frontend/scripts/npm-licences.mjs` writes the notices of 471 packages to `frontend/public/licences/npm-packages.txt`. App Settings, Licences, names the file, and a test fails when it no longer matches the installed packages.

Packages that come with no licence file are listed with the licence, author and source their `package.json` gives. That is all the installed package offers.

## The image library is no longer packaged

`electron/scripts/after-pack.cjs` removes `sharp`'s platform binaries and `libvips` from the packaged app (FU-12), and fails the build if a compiled `libvips` file is left. Releases up to 2.3.0 were built without this step.

Checked 2026-12-22 with an unnotarized arm64 build on macOS, using a temporary profile and projects folder: the window opened, and creating a project, uploading and showing a PNG, and compiling a PDF and a DOCX all worked. The Intel, Windows and Linux builds were not run.

## How the list was checked

It follows the frontend's declared dependencies, so it needs no build. It was compared with what the build of 2026-11-23 contains: the server bundles' source maps, the standalone server's `node_modules`, and the two desktop import workers. Everything found there is in the list except `sharp`'s platform binaries and `libvips`, which are now left out of the desktop app. The browser chunks have no source maps, so a package used only in the browser and never rendered on the server was not checked that way.

Not checked: the Android app's Java libraries. This is a reading of declared licences, not legal advice.
