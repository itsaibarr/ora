# Voice Reflection Brain — System Design
**Date:** 2026-03-15  
**Status:** Approved

---

## Context

People think out loud more naturally than they write. Traditional journaling creates friction — opening a notebook, writing structured thoughts, organizing manually. Voice Reflection Brain removes that friction. The user speaks; AI converts unstructured speech into structured personal knowledge: reflections, tasks, events, and ideas.

The product targets a small beta (10–50 users). Phase 1 is a mobile-first app. Phase 2 adds a desktop dashboard for analysis and review.

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│              Mobile App (Expo / React Native)        │
│  - Voice recording + playback                        │
│  - Transcript editing                                │
│  - Entry viewer (reflections, tasks, events, ideas)  │
│  - Habit prompts (morning / evening)                 │
└──────────────────────┬──────────────────────────────┘
                       │ Supabase JS client
┌──────────────────────▼──────────────────────────────┐
│                   Supabase                           │
│  - Auth (email/password + magic link)               │
│  - Postgres (entries, tasks, events, ideas)         │
│  - Edge Functions (AI proxy)                        │
│  - Row Level Security (per-user data isolation)     │
└──────────────────────┬──────────────────────────────┘
                       │ Same Supabase client
┌──────────────────────▼──────────────────────────────┐
│           Desktop Dashboard (Next.js — Phase 2)      │
│  - Entry timeline + search                          │
│  - Analytics (patterns, streaks, themes)            │
│  - Task / event / idea management                   │
│  - Data export (Markdown, JSON)                     │
└─────────────────────────────────────────────────────┘
```

AI calls never reach the client. The mobile app sends audio to a Supabase Edge Function, which calls Gemini for transcription and extraction. The client receives structured JSON and never holds an API key.

---

## Data Model

All tables include Row Level Security tied to `auth.uid()`.

```sql
-- Managed by Supabase Auth
users

entries
  id uuid PK
  user_id uuid FK
  created_at timestamptz
  transcript text
  summary text               -- AI-generated reflection summary
  raw_prompt text            -- prompt shown before recording
  processed_at timestamptz

tasks
  id uuid PK
  user_id uuid FK
  entry_id uuid FK
  content text
  due_date date
  confirmed boolean          -- user confirmed AI suggestion
  completed boolean

events
  id uuid PK
  user_id uuid FK
  entry_id uuid FK
  title text
  event_date date
  event_time time
  confirmed boolean

ideas
  id uuid PK
  user_id uuid FK
  entry_id uuid FK
  content text

reflections
  id uuid PK
  user_id uuid FK
  entry_id uuid FK
  content text
```

**Key decisions:**
- Every extracted item links back to its source entry via `entry_id`
- `confirmed` flag on tasks and events — AI suggests, user approves
- Audio is never stored — transcript text only
- Goals table deferred to v2

---

## Core User Flows

### Flow 1 — Record & Process
1. App opens → detects time of day → shows contextual prompt
   - Morning: "What are your intentions today?"
   - Evening: "What happened today?"
2. User taps record → speaks (30s–3min)
3. User taps stop → audio sent to Supabase Edge Function
4. Edge Function:
   - Sends audio to Gemini 2.0 Flash → receives transcript
   - Sends transcript to Gemini/OpenRouter → receives structured JSON
   - Validates JSON with Zod → saves entry + extractions to Postgres
   - Returns structured result to client
5. Client shows editable transcript + AI suggestions
6. User confirms/dismisses tasks and events individually
7. Entry saved → appears in journal timeline

### Flow 2 — Review (Mobile)
- Timeline of past entries, newest first
- Tap entry → transcript + all extracted items
- Tasks and events show confirmation status

### Flow 3 — Dashboard (Desktop, Phase 2)
- Full entry timeline with search
- Tasks, events, and ideas views
- Analytics: streak, frequency, top themes
- Export: Markdown or JSON

---

## AI Extraction Design

Single Supabase Edge Function handles both transcription and extraction.

**Transcription:** Gemini 2.0 Flash (native audio input)

**Extraction prompt:**
```
You are a personal journal AI. Analyze this transcript and extract:
1. A 1-2 sentence reflection summary
2. Any actionable tasks (with optional due date if mentioned)
3. Any scheduled events (with date/time if mentioned)
4. Any ideas or creative thoughts

Return ONLY valid JSON in this exact shape:
{
  "summary": "string",
  "reflections": ["string"],
  "tasks": [{ "content": "string", "due_date": "YYYY-MM-DD | null" }],
  "events": [{ "title": "string", "event_date": "YYYY-MM-DD | null", "event_time": "HH:MM | null" }],
  "ideas": ["string"]
}

Transcript: <transcript>
```

**Error handling:**
- Zod validates JSON schema before any database write
- If parsing fails, entry is saved with transcript only; extraction marked failed
- Due dates resolved relative to `entry.created_at` ("tomorrow" → actual date)
- OpenRouter used as fallback if Gemini is unavailable

---

## Tech Stack

### Mobile (Phase 1)
| Concern | Tool |
|---|---|
| Framework | Expo SDK 51+ (React Native) |
| Audio | Expo Audio |
| Navigation | Expo Router (file-based) |
| Client state | Zustand |
| Server state | TanStack Query |
| Styling | NativeWind (Tailwind for RN) |
| Backend client | Supabase JS |

### Backend
| Concern | Tool |
|---|---|
| Auth + DB | Supabase (Postgres + Auth) |
| AI proxy | Supabase Edge Functions (Deno) |
| Transcription | Gemini 2.0 Flash |
| Extraction | Gemini 2.0 Flash / OpenRouter |

### Desktop (Phase 2)
| Concern | Tool |
|---|---|
| Framework | Next.js 14 App Router |
| Styling | Tailwind CSS |
| Server state | TanStack Query |
| Backend client | Same Supabase JS client |

### Shared
- TypeScript throughout
- Zod — AI JSON schema validation
- date-fns — date parsing and relative date resolution

---

## Project Structure

```
digital_journal/
├── apps/
│   ├── mobile/          # Expo React Native app
│   └── web/             # Next.js desktop dashboard (Phase 2)
├── packages/
│   ├── supabase/        # Shared Supabase client + generated types
│   └── types/           # Shared TypeScript interfaces + Zod schemas
└── supabase/
    ├── migrations/      # Database schema migrations
    └── functions/
        ├── transcribe/  # Audio → transcript (Gemini)
        └── extract/     # Transcript → structured JSON (Gemini/OpenRouter)
```

---

## Phase Plan

### Phase 1 — Mobile Beta
- Monorepo scaffold + Supabase project setup
- Database schema + RLS policies
- Edge Functions: transcribe + extract
- Auth flow (sign up, sign in, magic link)
- Record screen with habit prompts
- AI processing + confirmation UI
- Entry timeline + detail view
- Basic task and event lists

### Phase 2 — Desktop Dashboard
- Next.js app scaffold (reuses packages/supabase + packages/types)
- Entry timeline with search
- Tasks, events, ideas management views
- Analytics (streak, frequency, theme detection)
- Data export (Markdown, JSON)

---

## Out of Scope (v1)
- Goal tracking and progress timelines
- Calendar integrations (Google, Apple)
- Todoist / Notion / Obsidian export
- Offline support
- Push notifications
