# WORKFLOW: Peso Savings Web App

This file is the source of truth. Read all of it before doing anything.

## Agent rules
1. Do one phase at a time, in order. After each phase, report what changed and the check results, then STOP and wait for the user to say "next".
2. A phase is complete only when every "Done when" item passes. Actually run the commands. Never claim a result you did not see.
3. Build only what is written here. Do not add features, pages, a backend, a login or extra libraries without asking.
4. If something is unclear or contradicts itself, ask before coding.
5. At the end of each phase, update the checklist under "Progress".

## Product
A one-page web app that splits daily money in Philippine pesos into needs, guilt-free spending and savings, and recommends how much to save per day for one goal. All interface text is in English.

## Tech (fixed)
- React, TypeScript (strict), Vite, Vitest
- Plain CSS, mobile-first (must work at 360px width)
- Storage: browser localStorage only

## Files
- `src/lib/calc.ts`: all formulas, pure functions, no React, no storage
- `src/lib/calc.test.ts`: tests
- `src/lib/money.ts`: peso parsing and formatting
- `src/lib/storage.ts`: load and save
- `src/components/`: UI
- `src/App.tsx`: page layout

## Data
```ts
type AppData = {
  version: 1;
  dailyMoney: number;     // centavos
  dailyNeeds: number;     // centavos, default 0
  guiltFreePct: number;   // whole number 0-100, default 30
  goal: {
    name: string;
    target: number;       // centavos, greater than 0
    startingSaved: number; // centavos, default 0
    targetDate: string | null; // YYYY-MM-DD
  } | null;
  log: { date: string; amount: number }[]; // one entry per date, centavos
};
```

## Money and date rules
- Store and calculate money as whole centavos. Convert only at input and display.
- Display as ₱1,234.56.
- Reject negative, empty or non-numeric input, and more than 2 decimal places.
- Dates use the device's local date, not UTC.

## Formulas
- `available = dailyMoney - dailyNeeds`
- `guiltFree = floor(available * guiltFreePct / 100)`
- `dailySavings = available - guiltFree`
- `saved = startingSaved + sum(log amounts)`
- `remaining = max(0, target - saved)`
- `daysNeeded = ceil(remaining / dailySavings)`
- `estimatedDate = today + daysNeeded days`
- `daysLeft = targetDate - today` in calendar days
- `required = ceil(remaining / daysLeft)`
- `maxGuiltFreePct = floor((available - required) * 100 / available)`
- `earliestDate = today + ceil(remaining / available) days`

## Status (check in this order, use the first match)
| Status | Condition | Show |
|---|---|---|
| `needs_exceed` | dailyNeeds > dailyMoney | Warning that needs are higher than daily money |
| `no_goal` | goal is null | Daily split and a prompt to add a goal |
| `completed` | remaining = 0 | Goal reached |
| `date_passed` | targetDate set and daysLeft <= 0 | Ask for a later date |
| `no_savings` | no targetDate and dailySavings = 0 | No savings at this setting |
| `impossible` | targetDate set and required > available | Not possible by that date, show earliestDate (if available = 0, show no date) |
| `reduce_spending` | targetDate set and required > dailySavings | Save `required` per day, lower guilt-free to maxGuiltFreePct or less |
| `on_track` | otherwise | With targetDate: save at least `required` per day. Without: save `dailySavings`, show daysNeeded and estimatedDate |

## Required test cases
Base: dailyMoney ₱200, dailyNeeds ₱0, guiltFreePct 30, target ₱5,000, startingSaved ₱0, empty log, no targetDate.

| Change from base | Expected |
|---|---|
| none | guiltFree ₱60, dailySavings ₱140, daysNeeded 36, `on_track` |
| targetDate = today + 50 | required ₱100, `on_track` |
| targetDate = today + 30 | required ₱166.67, maxGuiltFreePct 16, `reduce_spending` |
| targetDate = today + 20 | required ₱250, `impossible`, earliestDate = today + 25 |
| targetDate = today | `date_passed` |
| dailyNeeds ₱50 | guiltFree ₱45, dailySavings ₱105, daysNeeded 48 |
| dailyNeeds ₱250 | `needs_exceed` |
| guiltFreePct 100 | `no_savings` |
| startingSaved ₱5,000 | remaining ₱0, `completed` |

## Phases

### Phase 1: Plan
Skill: project-planning
- Confirm you understand this file, list any questions, and give a short task list. No code.
- Done when: the user approves the plan.

### Phase 2: Setup and logic
Skills: frontend-web, testing-quality
- Create the project in this folder without deleting WORKFLOW.md.
- Write `calc.ts`, `money.ts` and tests for every required test case and input rule.
- Done when: `npm test` and `npm run build` pass. No UI beyond the starter page.

### Phase 3: Interface
Skill: frontend-web
- Inputs for daily money, needs and goal; guilt-free slider; daily split; recommendation; progress bar.
- Components call `calc.ts`. No formulas inside components.
- Done when: the screen updates as inputs change, works at 360px, and `npm run build` passes.

### Phase 4: Saving and daily log
Skill: frontend-web
- Save to localStorage. Add, edit and delete log entries. Saving an existing date replaces that entry.
- If stored data is missing or broken, start with defaults without crashing.
- Done when: data survives a refresh, progress follows the log, and tests and build pass.

### Phase 5: Review
Skills: code-review-security, debugging
- Check the app against every section of this file. List problems, then fix them.
- Done when: tests and build pass and no listed problem is left open.

### Phase 6: Release
Skill: git-release-automation
- Initialize git with a `.gitignore`, commit, and explain free deployment options.
- Ask before pushing or deploying.
- Done when: the commit exists and the user has the deployment steps.

## Progress
- [x] Phase 1: Plan
- [x] Phase 2: Setup and logic
- [x] Phase 3: Interface
- [x] Phase 4: Saving and daily log
- [x] Phase 5: Review
- [x] Phase 6: Release
