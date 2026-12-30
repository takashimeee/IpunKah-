# Ipunka! — A saved peso is considered ipon

A local-first, mobile-friendly Philippine peso daily savings ("ipon") tracker built with React, TypeScript, Vite, and Vitest.

No backend or database is required — everything is stored locally on your device.

## Features

- **Ipon:** Starts at `₱0`, lets you enter daily money, commute, food, other needs, and adjust your guilt-free treat percentage (large readout + peso preview + soft non-blocking warning above 30%) **before** pressing **Confirm** to calculate and reveal your breakdown and comparison chart.
- **Goal:** Supports **multiple goals** with a create/edit modal (Title, Start date, Target date, Note, plus optional peso target & starting saved for the progress gauge), a **single action menu** per goal (**Confirm**, **Set back**, **Hold/Resume**, **Delete** with confirmation), and a once-per-day **goal-day toast** for active goals due on the current date.
- **Log:** Stores and displays **detailed expandable entries** (date, daily amount, commute, food, other needs, leftover, guilt-free % and peso value, recommended hulog, and total saved) with search, inline edit/replace/delete, and one-tap **Use rec. hulog** prefill from your confirmed Ipon calculation.
- **Ipunka-only `.docx` Backup & Restore:** Exports a Word-readable `.docx` backup stamped with template ID `IPUNKA-BACKUP-v1`, embedded payload XML, and a SHA-256 checksum. Restoring accepts `.docx` only, runs strict 4-step validation, rejects non-Ipunka or tampered files, and shows a preview with an overwrite warning before applying.
- **Resilient Local Persistence:** Primary `localStorage`, rolling secondary backup key, IndexedDB mirror snapshot, and best-effort `navigator.storage.persist()`.

## Commands

Run inside `my-app/`:

```bash
npm install
npm test          # Run Vitest unit tests
npm run lint      # Run Oxlint
npm run build     # Type-check and build dist/
npm run dev       # Start local dev server
npm run preview   # Preview production build
```

## Project Structure

```
src/
  animation/transitions.css   # Motion primitives (reduced-motion safe)
  assets/IpunkaLogo.png       # App header logo
  components/                 # Ipon, Goal, Log, Backup, Modal, Toast & shared UI
  designs/                    # tokens.css, layout.css, status.css
  lib/
    calc.ts                   # Pure centavo math, threshold & status engine
    docxBackup.ts             # Ipunka-only .docx generator, SHA-256 & validator
    money.ts                  # Peso parsing, formatting & local dates
    storage.ts                # Local persistence, migration & toast dedupe
    *.test.ts                 # Unit tests
  App.tsx                     # 3-tab shell (Ipon, Goal, Log)
  main.tsx                    # App entry point
```
