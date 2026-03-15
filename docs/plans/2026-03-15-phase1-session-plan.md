# Ora — Phase 1 Session Plan

**Date:** 2026-03-15
**Status:** Approved

---

## Prerequisites (complete before Session 1)

1. Create Supabase project at supabase.com → name it `ora`
2. Copy Project URL, anon key, and service role key from Settings → API
3. Install and link CLI:
   ```bash
   npm install -g supabase
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   ```
4. Set secrets:
   ```bash
   supabase secrets set GEMINI_API_KEY=your_key
   supabase secrets set OPENROUTER_API_KEY=your_key   # optional
   ```
5. Create `apps/mobile/.env.local` with:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

---

## Brand Tokens (apply to all screens)

All UI agents must use Ink & Paper tokens — not the colors in the original impl plan.

| Role | Value |
|---|---|
| Background | `#FAFAFA` |
| Surface (cards) | `#FFFFFF` |
| Surface raised | `#F0F0F0` |
| Border | `#E5E5E5` |
| Text primary | `#0A0A0A` |
| Text secondary | `#737373` |
| Text muted | `#A3A3A3` |
| Record idle | `#0A0A0A` |
| Record active | `#1C0A0A` |
| Record processing | `#F0F0F0` |

- Font: DM Sans everywhere. DM Mono for timestamps and metadata only.
- Card radius: 12px. Input/button radius: 8px. Record button: full circle.
- No shadows. Cards sit on `#FAFAFA` background at `#FFFFFF`.
- NativeWind: use arbitrary values (`bg-[#0A0A0A]`) for brand colors.

---

## Session 1 — Foundation

**Goal:** Monorepo scaffold, shared packages, Expo app boots to a blank screen.

### Agent A — Packages (run in parallel with Agent B)

**Scope:** `packages/types`, root workspace only

**Tasks from impl plan:** 1.1, 1.2, 1.3, 1.4, 1.5

**Delivers:**
- Root `package.json` with workspaces
- `packages/types/` with Zod schemas, DB row types, barrel export
- All type tests passing

**Do not touch:** anything in `apps/`, `packages/supabase/`, `supabase/`

---

### Agent B — Backend scaffold (run in parallel with Agent A)

**Scope:** `packages/supabase`, `supabase/migrations`, `supabase/functions/process-entry` (scaffold only)

**Tasks from impl plan:** 1.6, 2.2, 2.3, 3.1

**Delivers:**
- `packages/supabase/src/client.ts` shared Supabase client
- `supabase/migrations/` — initial schema + RLS migrations pushed (`supabase db push`)
- `supabase/functions/process-entry/index.ts` — scaffold returning `{ ok: true }`
- Function deployed (`supabase functions deploy process-entry`)

**Do not touch:** anything in `apps/`, `packages/types/`

---

### Agent C — Expo scaffold (runs after A and B complete)

**Scope:** `apps/mobile/`

**Tasks from impl plan:** 4.1, 4.2, 4.3, 4.4

**Delivers:**
- Expo app created with blank-typescript template
- NativeWind configured (tailwind.config.js, babel.config.js, global.css)
- Expo Router configured with auth guard layout
- App boots (no crash on `npx expo start`)

**Gate:** `npx expo start` opens without errors.

---

## Session 2 — AI Pipeline + Auth

**Goal:** Edge function fully processes audio. Auth screens work.

### Agent A — Edge function pipeline (run in parallel with Agent B)

**Scope:** `supabase/functions/process-entry/`

**Tasks from impl plan:** 3.2, 3.3, 3.4

**Delivers:**
- `transcribe.ts` — Gemini audio transcription helper + 2 Deno tests passing
- `extract.ts` — Gemini extraction + OpenRouter fallback + 2 Deno tests passing
- `index.ts` — full pipeline: auth → receive audio → transcribe → extract → write all DB rows
- Function redeployed with secrets

**Gate:** `supabase functions invoke process-entry` with a base64 audio blob returns `{ entry_id, transcript, extraction }`.

---

### Agent B — Auth (run in parallel with Agent A)

**Scope:** `apps/mobile/store/useAuthStore.ts`, `apps/mobile/app/(auth)/sign-in.tsx`

**Tasks from impl plan:** 5.1, 5.2

**Brand overrides from impl plan:**
- Background: `bg-[#FAFAFA]` (not `bg-white`)
- Primary button: `bg-[#0A0A0A]` with `text-[#FAFAFA]` (not `bg-indigo-600`)
- Input border: `border-[#E5E5E5]` (not `border-gray-300`)
- Input text: `text-[#0A0A0A]`
- App name text: "Ora" in DM Sans 300 light (not "Voice Journal" bold)
- Tagline: "think out loud." in `text-[#737373]`
- Mode toggle text: active `text-[#0A0A0A]` / inactive `text-[#A3A3A3]`

**Delivers:**
- Auth store with sign-in, sign-up, magic link, sign-out, initialize
- Sign-in screen matching Ink & Paper — no color, no indigo

**Gate:** Sign up creates account in Supabase Auth. Sign in navigates to `/(tabs)/home`.

---

## Session 3 — Core Loop

**Goal:** Record audio → entry appears in home timeline. The app's heartbeat.

### Agent A — Home screen (run in parallel with Agent B)

**Scope:** `apps/mobile/hooks/useEntries.ts`, `apps/mobile/app/(tabs)/home.tsx`

**Tasks from impl plan:** 6.2, 6.3

**Brand overrides from impl plan:**
- Page background: `bg-[#FAFAFA]`
- Header: `bg-[#FFFFFF]` with `border-b border-[#E5E5E5]`
- Header title: "Journal" — DM Sans, `text-[#0A0A0A]`, weight 500 (not bold)
- Entry card: `bg-[#FFFFFF] rounded-[12px] border border-[#E5E5E5]` — no shadow
- Timestamp: DM Mono `text-xs text-[#A3A3A3]` — format: `"10:42 AM · Mar 15"`
- Summary text: DM Sans `text-sm text-[#0A0A0A]` — 3-line clamp
- Processing state: `text-[#A3A3A3] italic` — "processing..."
- Empty state: `text-[#A3A3A3] text-center` — "no entries yet. tap record to start."

**Delivers:** Home screen rendering entry list with correct brand.

---

### Agent B — Record screen (run in parallel with Agent A)

**Scope:** `apps/mobile/utils/habitPrompt.ts`, `apps/mobile/store/useRecordingStore.ts`, `apps/mobile/app/(tabs)/record.tsx`

**Tasks from impl plan:** 7.1, 7.2, 7.3

**Brand overrides from impl plan:**
- Page background: `bg-[#FAFAFA]`
- Prompt text: DM Sans `text-[#737373]` weight 300 (not gray-500)
- Screen title: "ora" lowercase, DM Sans weight 300 `text-[#0A0A0A]`
- Record button idle: `w-28 h-28 rounded-full bg-[#0A0A0A]` — white mic icon
- Record button active: `w-28 h-28 rounded-full bg-[#1C0A0A]` — white stop icon
- Record button processing: `w-28 h-28 rounded-full bg-[#F0F0F0]` — muted icon, no animation
- Status text below button: DM Mono `text-xs text-[#A3A3A3]`
  - idle: "tap to record"
  - recording: "recording..."
  - processing: "processing..."
- Error state: `bg-[#FFFFFF] border border-[#E5E5E5] rounded-[8px]` — `text-[#0A0A0A]`

**Delivers:** Record screen with correct three-state button, habitPrompt tests passing.

**Gate:** Record audio → entry appears in home timeline.

---

## Session 4 — Read Path

**Goal:** All extracted data viewable and confirmable. All 5 tabs populated.

### Agent A — Entry detail (run in parallel with Agent B)

**Scope:** `apps/mobile/hooks/useEntryDetail.ts`, `apps/mobile/app/entry/[id].tsx`

**Tasks from impl plan:** 8.1, 8.2

**Brand overrides from impl plan:**
- Background: `bg-[#FAFAFA]`
- Back link: `text-[#0A0A0A]` (not indigo)
- Timestamp: DM Mono `text-xs text-[#A3A3A3]`
- Section heading: DM Sans `text-base font-medium text-[#0A0A0A]` with `border-b border-[#E5E5E5] pb-1 mb-2`
- Body text: `text-sm text-[#737373] leading-relaxed`
- Task confirm checkbox: unchecked `border border-[#E5E5E5]` / checked `bg-[#0A0A0A] border-[#0A0A0A]` with white ✓
- Task "confirm?" label: DM Mono `text-xs text-[#A3A3A3]`
- Event confirmed badge: `text-xs text-[#0A0A0A]` / unconfirmed `text-[#A3A3A3]`
- Ideas: no emoji. `text-sm text-[#737373]` with DM Mono date.

**Delivers:** Entry detail screen showing all data with confirmation toggles.

---

### Agent B — List screens (run in parallel with Agent A)

**Scope:** `apps/mobile/hooks/useTasks.ts`, `apps/mobile/hooks/useEvents.ts`, `apps/mobile/hooks/useIdeas.ts`, `apps/mobile/app/(tabs)/tasks.tsx`, `apps/mobile/app/(tabs)/events.tsx`, `apps/mobile/app/(tabs)/ideas.tsx`

**Tasks from impl plan:** 9.1, 9.2, 9.3, 9.4

**Brand overrides from impl plan:**
- All page backgrounds: `bg-[#FAFAFA]`
- All headers: `bg-[#FFFFFF] border-b border-[#E5E5E5]`
- All cards: `bg-[#FFFFFF] rounded-[12px] border border-[#E5E5E5]` — no shadow
- Tasks: complete circle `bg-[#0A0A0A]` (not green). Completed text `text-[#A3A3A3] line-through`.
- Unconfirmed badge: DM Mono `text-xs text-[#A3A3A3]` — "unconfirmed" (not amber)
- Events: no colored borders. Confirmed: `text-[#0A0A0A]` / unconfirmed: `text-[#A3A3A3]`
- Ideas: no emoji icons. `text-sm text-[#0A0A0A]` content + DM Mono `text-xs text-[#A3A3A3]` date
- Empty states: `text-[#A3A3A3] text-center` — all lowercase, no punctuation flair

**Delivers:** Tasks, Events, Ideas screens fully working.

**Gate:** All 5 tabs navigate and render data.

---

## Session 5 — Integration + Tabs

**Goal:** Wire everything together, run all tests, verify E2E flow.

**Single agent — sequential**

**Steps:**
1. Build `apps/mobile/app/(tabs)/_layout.tsx` — tab bar with Ink & Paper styling
   - Tab bar: `bg-[#FFFFFF]` with `borderTopColor: '#E5E5E5'` 1px
   - Active icon/label: `#0A0A0A`
   - Inactive icon/label: `#A3A3A3`
   - Tab labels: "journal", "record", "tasks", "events", "ideas" — all lowercase
   - Icons: Lucide stroke icons (or system), 20px, no fill
2. Run all tests: `npx jest` + Deno tests in `supabase/functions/`
3. Fix any broken imports or missing files
4. Run `npx expo start --ios` and complete the Phase 1 manual checklist from Task 10.1
5. Commit: `chore: phase 1 complete`

**Gate:** All items on the Phase 1 manual checklist pass.

---

## Session Start Commands

Run each of these to start a session. Each opens a fresh Claude Code agent pre-loaded with the full context it needs.

### Prerequisites checklist
Complete the prerequisites listed at the top of this document before running Session 1.

---

### Session 1 — Foundation

**Agent A** (start first):
```
/superpowers:brainstorming I'm building Ora — a voice-first journal app. Read docs/plans/2026-03-15-voice-reflection-brain-impl.md for the full plan. Execute SESSION 1 AGENT A: implement tasks 1.1 (root workspace package.json), 1.2 (mkdir structure), 1.3 (packages/types package.json + tsconfig), 1.4 (Zod schemas with TDD — write failing test first, implement, verify passing), 1.5 (database row types and barrel export). Work only in the root package.json and packages/types/. Do not touch apps/ or packages/supabase/. Commit each task as you finish it.
```

**Agent B** (start in parallel with Agent A):
```
/superpowers:brainstorming I'm building Ora — a voice-first journal app. Read docs/plans/2026-03-15-voice-reflection-brain-impl.md for the full plan. Execute SESSION 1 AGENT B: implement task 1.6 (packages/supabase client package), task 2.2 (initial schema migration — run supabase db push after writing the file), task 2.3 (RLS policies migration — run supabase db push), task 3.1 (scaffold process-entry edge function returning {ok:true} and deploy it). Work only in packages/supabase/ and supabase/. Do not touch apps/ or packages/types/. Commit each task as you finish it.
```

**Agent C** (start after A and B complete):
```
/superpowers:brainstorming I'm building Ora — a voice-first journal app. Read docs/plans/2026-03-15-voice-reflection-brain-impl.md for the full plan. Execute SESSION 1 AGENT C: implement tasks 4.1 (create expo app with blank-typescript template in apps/mobile), 4.2 (install all dependencies), 4.3 (configure NativeWind — tailwind.config.js, babel.config.js, global.css), 4.4 (configure Expo Router with auth guard layout). Verify the app boots without errors using npx expo start. Commit each task as you finish it.
```

---

### Session 2 — AI Pipeline + Auth

**Agent A** (start first):
```
/superpowers:brainstorming I'm building Ora — a voice-first journal app. Read docs/plans/2026-03-15-voice-reflection-brain-impl.md and docs/plans/2026-03-15-phase1-session-plan.md for the full plan and session context. Execute SESSION 2 AGENT A: implement task 3.2 (transcription helper with TDD — write failing Deno test, implement transcribe.ts, verify 2 tests pass), task 3.3 (extraction helper with TDD — write failing Deno test, implement extract.ts with OpenRouter fallback, verify 2 tests pass), task 3.4 (wire up full process-entry index.ts pipeline and redeploy). Work only in supabase/functions/process-entry/. Commit each task as you finish it.
```

**Agent B** (start in parallel with Agent A):
```
/superpowers:brainstorming I'm building Ora — a voice-first journal app. Read docs/plans/2026-03-15-voice-reflection-brain-impl.md and docs/plans/2026-03-15-phase1-session-plan.md for the full plan and session context. Execute SESSION 2 AGENT B: implement task 5.1 (auth store with signIn, signUp, sendMagicLink, signOut, initialize) and task 5.2 (sign-in screen). Apply Ink & Paper brand tokens from the session plan — background #FAFAFA, primary button #0A0A0A, app name "Ora" DM Sans weight 300, tagline "think out loud." in #737373. No indigo. Work only in apps/mobile/store/useAuthStore.ts and apps/mobile/app/(auth)/sign-in.tsx. Commit each task as you finish it.
```

---

### Session 3 — Core Loop

**Agent A** (start first):
```
/superpowers:brainstorming I'm building Ora — a voice-first journal app. Read docs/plans/2026-03-15-voice-reflection-brain-impl.md and docs/plans/2026-03-15-phase1-session-plan.md for the full plan and session context. Execute SESSION 3 AGENT A: implement task 6.2 (useEntries hook) and task 6.3 (home screen). Apply Ink & Paper brand from the session plan: background #FAFAFA, cards #FFFFFF with border #E5E5E5 and 12px radius, no shadow, DM Mono timestamps in #A3A3A3, summary text #0A0A0A, processing state italic #A3A3A3, empty state "no entries yet. tap record to start." Work only in apps/mobile/hooks/useEntries.ts and apps/mobile/app/(tabs)/home.tsx. Commit each task as you finish it.
```

**Agent B** (start in parallel with Agent A):
```
/superpowers:brainstorming I'm building Ora — a voice-first journal app. Read docs/plans/2026-03-15-voice-reflection-brain-impl.md and docs/plans/2026-03-15-phase1-session-plan.md for the full plan and session context. Execute SESSION 3 AGENT B: implement task 7.1 (getHabitPrompt utility with TDD — write failing Jest test, implement, verify 5 tests pass), task 7.2 (recording store), task 7.3 (record screen). Apply Ink & Paper brand from the session plan: idle button #0A0A0A, recording button #1C0A0A, processing button #F0F0F0, status text DM Mono #A3A3A3. No indigo, no red-500. Work only in apps/mobile/utils/, apps/mobile/store/useRecordingStore.ts, and apps/mobile/app/(tabs)/record.tsx. Commit each task as you finish it.
```

---

### Session 4 — Read Path

**Agent A** (start first):
```
/superpowers:brainstorming I'm building Ora — a voice-first journal app. Read docs/plans/2026-03-15-voice-reflection-brain-impl.md and docs/plans/2026-03-15-phase1-session-plan.md for the full plan and session context. Execute SESSION 4 AGENT A: implement task 8.1 (useEntryDetail, useConfirmTask, useConfirmEvent hooks) and task 8.2 (entry detail screen). Apply Ink & Paper brand from the session plan: background #FAFAFA, back link #0A0A0A (not indigo), DM Mono timestamps, task confirm checkbox unchecked border #E5E5E5 / checked bg-[#0A0A0A], "confirm?" in DM Mono #A3A3A3. No indigo, no amber, no green. Work only in apps/mobile/hooks/useEntryDetail.ts and apps/mobile/app/entry/[id].tsx. Commit each task as you finish it.
```

**Agent B** (start in parallel with Agent A):
```
/superpowers:brainstorming I'm building Ora — a voice-first journal app. Read docs/plans/2026-03-15-voice-reflection-brain-impl.md and docs/plans/2026-03-15-phase1-session-plan.md for the full plan and session context. Execute SESSION 4 AGENT B: implement task 9.1 (useTasks, useEvents, useIdeas hooks), task 9.2 (tasks screen), task 9.3 (events screen), task 9.4 (ideas screen). Apply Ink & Paper brand from the session plan: all backgrounds #FAFAFA, all cards #FFFFFF border #E5E5E5 12px radius no shadow, complete checkbox #0A0A0A (not green), unconfirmed label DM Mono #A3A3A3 (not amber), no emoji in ideas. Work only in apps/mobile/hooks/ and apps/mobile/app/(tabs)/tasks.tsx, events.tsx, ideas.tsx. Commit each task as you finish it.
```

---

### Session 5 — Integration + Tabs

```
/superpowers:brainstorming I'm building Ora — a voice-first journal app. Read docs/plans/2026-03-15-voice-reflection-brain-impl.md and docs/plans/2026-03-15-phase1-session-plan.md for the full plan and session context. Execute SESSION 5: (1) Build apps/mobile/app/(tabs)/_layout.tsx — tab bar bg #FFFFFF, borderTop #E5E5E5 1px, active #0A0A0A, inactive #A3A3A3, tab labels all lowercase ("journal" "record" "tasks" "events" "ideas"), Lucide stroke icons 20px. (2) Run all tests: npx jest and Deno tests in supabase/functions/. (3) Fix any broken imports or missing files. (4) Run npx expo start --ios and work through the Phase 1 manual checklist from Task 10.1 in the impl plan until all items pass. (5) Commit: "chore: phase 1 complete".
```
