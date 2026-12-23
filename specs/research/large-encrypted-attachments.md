# A 100 MiB attachment in an encrypted project

Measured 2026-12-22 for OQ-149: does an attachment at the size limit survive add, preview, Trash, restore and purge when the project is encrypted?

## Setup

- The built standalone server (build of 2026-11-23) under Node v24.15.0 on macOS, with `GETWRITE_DESKTOP=1`, over loopback, with a throwaway projects folder. The Electron window was not used.
- A Source with one generated PCM WAV file of 104,857,600 bytes (100 MiB, the limit).
- Scripts: [run.mjs](large-encrypted-attachments/run.mjs), [mem.cjs](large-encrypted-attachments/mem.cjs). Run from the repository root after a frontend build: `node specs/research/large-encrypted-attachments/run.mjs blank 104857600` (add `plain` for the unencrypted control, or `browser` for playback).

## Results

| Step | Encrypted project |
| --- | --- |
| Add | 200, in 196 to 258 ms across four runs; the stored file is 104,857,633 bytes and does not contain the plaintext |
| Read back | 200, SHA-256 identical |
| Preview | headless Chromium loaded the bytes as a blob in an audio element, read a duration of 594.4 s, seeked to near the end and played |
| Trash and restore the attachment | both 200, identical after restore |
| Trash and restore the Source | both 200, identical after restore |
| Purge the Source | 200; no file named for the Source or the attachment remained, and Trash was empty |
| Add one byte more (104,857,601) | 400, "File exceeds the 100 MB limit." |

The server's resident memory rose from about 245 MiB to between 1,239 and 1,442 MiB when the file was added. One control run on an unencrypted project rose from 200 to 899 MiB. What accounts for the memory in either case was not investigated.

## Not measured

The app's own attachment player and Trash screen, the packaged Electron app, a hosted server, a paired device, several large files at once, and a computer short of memory.
