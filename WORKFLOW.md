# WORKFLOW: Ipunka! — A saved peso is considered ipon

Tracks the current product spec and architecture aligned with `Ipunka_Roadmap.md` (December 30, 2026).

## Navigation (3 Tabs)
- **Ipon:** Landing tab. Starts at `₱0`. Requires pressing **Confirm** before calculating or showing results. Editing inputs hides old results until re-confirmed. Guilt-free percentage displays large with peso preview and shows a soft, non-blocking dismissible warning when `pct > GUILT_FREE_WARNING_THRESHOLD` (`30`) and `dailyMoney > 0`.
- **Goal:** Multiple goal cards (`active`, `on_hold`, `completed`), create/edit modal (Title, Start date, Target date, Note + optional Target amount & Starting saved), single action button menu (**Confirm**, **Set back**, **Hold/Resume**, **Delete** with confirmation), and once-per-day **goal-day toast** for active goals due on the current date.
- **Log:** Searchable, expandable detailed log entries storing date, daily money, expenses, leftover, guilt-free % and peso value, recommended hulog, and total saved. Manual **Export / Restore** uses **`.docx` only** with template ID `IPUNKA-BACKUP-v1`, strict schema check, SHA-256 checksum, and preview screen before overwriting current data.

## Storage
- Local-only, no backend: primary `localStorage` (`ipunka_peso_savings_v1`), rolling secondary backup key (`ipunka_peso_savings_v1_backup`), IndexedDB mirror (`ipunka_local_db`), toast dedupe key (`ipunka_goal_toasts_seen_v1`).
- Manual backup/restore: **`.docx` only** (`src/lib/docxBackup.ts`).
