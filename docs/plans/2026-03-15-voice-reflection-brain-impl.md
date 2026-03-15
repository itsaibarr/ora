# Voice Reflection Brain — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a voice-first digital journal mobile app that converts spoken reflections into structured personal knowledge.

**Architecture:** Expo React Native mobile app → Supabase backend (Auth, Postgres, Edge Functions) → AI pipeline (Gemini 2.0 Flash transcription + extraction) → structured entries with tasks, events, ideas, reflections.

**Tech Stack:** Expo 51, Expo Router, NativeWind, Zustand, TanStack Query, Supabase JS, Supabase Edge Functions (Deno), Gemini 2.0 Flash, OpenRouter, Zod, date-fns, TypeScript

---

## Phase 1 — Mobile App

---

### SECTION 1: Monorepo Scaffold

---

#### Task 1.1 — Initialize root workspace

**File:** `/home/itsaibarr/projects/digital_journal/package.json`

```json
{
  "name": "digital-journal",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "mobile": "npm -w apps/mobile start",
    "web": "npm -w apps/web dev"
  }
}
```

```bash
cd /home/itsaibarr/projects/digital_journal
npm init -y
```

**Commit:** `chore: init root workspace`

---

#### Task 1.2 — Create directory structure

```bash
mkdir -p apps/mobile apps/web packages/supabase packages/types supabase/migrations supabase/functions/process-entry
```

**Commit:** `chore: scaffold monorepo directories`

---

#### Task 1.3 — Create packages/types package

**File:** `packages/types/package.json`

```json
{
  "name": "@journal/types",
  "version": "0.0.1",
  "main": "src/index.ts",
  "types": "src/index.ts",
  "dependencies": {
    "zod": "^3.23.0",
    "date-fns": "^3.6.0"
  },
  "devDependencies": { "typescript": "^5.4.0" }
}
```

**File:** `packages/types/tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist"
  },
  "include": ["src"]
}
```

**Commit:** `chore: init @journal/types package`

---

#### Task 1.4 — Write Zod schemas (TDD)

**Step 1: Write failing test**

**File:** `packages/types/src/__tests__/schemas.test.ts`

```typescript
import { ExtractionResultSchema } from "../schemas";

describe("ExtractionResultSchema", () => {
  it("validates a well-formed extraction result", () => {
    const valid = {
      summary: "A productive day.",
      reflections: ["Felt focused this morning."],
      tasks: [{ content: "Buy groceries", due_date: "2026-03-16" }],
      events: [{ title: "Team standup", event_date: "2026-03-16", event_time: "09:00" }],
      ideas: ["Build a habit tracker widget"],
    };
    expect(() => ExtractionResultSchema.parse(valid)).not.toThrow();
  });

  it("accepts null due_date and null event_time", () => {
    const partial = {
      summary: "Short note.",
      reflections: [],
      tasks: [{ content: "Follow up", due_date: null }],
      events: [{ title: "Dentist", event_date: null, event_time: null }],
      ideas: [],
    };
    expect(() => ExtractionResultSchema.parse(partial)).not.toThrow();
  });

  it("rejects missing summary", () => {
    const bad = { reflections: [], tasks: [], events: [], ideas: [] };
    expect(() => ExtractionResultSchema.parse(bad)).toThrow();
  });
});
```

**Step 2: Run failing test**

```bash
npx jest packages/types/src/__tests__/schemas.test.ts
# Expected: FAIL
```

**Step 3: Implement schemas**

**File:** `packages/types/src/schemas.ts`

```typescript
import { z } from "zod";

export const TaskSchema = z.object({
  content: z.string().min(1),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

export const EventSchema = z.object({
  title: z.string().min(1),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  event_time: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
});

export const ExtractionResultSchema = z.object({
  summary: z.string().min(1),
  reflections: z.array(z.string()),
  tasks: z.array(TaskSchema),
  events: z.array(EventSchema),
  ideas: z.array(z.string()),
});

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;
export type Task = z.infer<typeof TaskSchema>;
export type Event = z.infer<typeof EventSchema>;
```

**Step 4: Run passing test**

```bash
npx jest packages/types/src/__tests__/schemas.test.ts
# Expected: PASS (3 tests)
```

**Commit:** `feat(types): add ExtractionResultSchema with tests`

---

#### Task 1.5 — Add database row types

**File:** `packages/types/src/database.ts`

```typescript
export interface EntryRow {
  id: string;
  user_id: string;
  created_at: string;
  transcript: string | null;
  summary: string | null;
  raw_prompt: string | null;
  processed_at: string | null;
}

export interface TaskRow {
  id: string;
  user_id: string;
  entry_id: string;
  content: string;
  due_date: string | null;
  confirmed: boolean;
  completed: boolean;
}

export interface EventRow {
  id: string;
  user_id: string;
  entry_id: string;
  title: string;
  event_date: string | null;
  event_time: string | null;
  confirmed: boolean;
}

export interface IdeaRow {
  id: string;
  user_id: string;
  entry_id: string;
  content: string;
  created_at: string;
}

export interface ReflectionRow {
  id: string;
  user_id: string;
  entry_id: string;
  content: string;
}
```

**File:** `packages/types/src/index.ts`

```typescript
export * from "./schemas";
export * from "./database";
```

**Commit:** `feat(types): add database row types and barrel export`

---

#### Task 1.6 — Create packages/supabase package

**File:** `packages/supabase/package.json`

```json
{
  "name": "@journal/supabase",
  "version": "0.0.1",
  "main": "src/index.ts",
  "types": "src/index.ts",
  "dependencies": { "@supabase/supabase-js": "^2.43.0" },
  "devDependencies": { "typescript": "^5.4.0" }
}
```

**File:** `packages/supabase/src/client.ts`

```typescript
import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "";
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing Supabase environment variables");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

**File:** `packages/supabase/src/index.ts`

```typescript
export { supabase } from "./client";
```

**Commit:** `feat(supabase): add shared Supabase client package`

---

### SECTION 2: Supabase Backend

---

#### Task 2.1 — Create Supabase project (manual)

1. Go to https://supabase.com/dashboard → create project `digital-journal`.
2. Copy Project URL and anon key from Settings > API.
3. Install CLI and link:

```bash
npm install -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
```

**Commit:** `chore: link supabase project`

---

#### Task 2.2 — Initial schema migration

**File:** `supabase/migrations/20260315000000_initial_schema.sql`

```sql
create extension if not exists "pgcrypto";

create table entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamptz default now() not null,
  transcript text,
  summary text,
  raw_prompt text,
  processed_at timestamptz
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  entry_id uuid references entries(id) on delete cascade not null,
  content text not null,
  due_date date,
  confirmed boolean default false not null,
  completed boolean default false not null,
  created_at timestamptz default now() not null
);

create table events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  entry_id uuid references entries(id) on delete cascade not null,
  title text not null,
  event_date date,
  event_time time,
  confirmed boolean default false not null
);

create table ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  entry_id uuid references entries(id) on delete cascade not null,
  content text not null,
  created_at timestamptz default now() not null
);

create table reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  entry_id uuid references entries(id) on delete cascade not null,
  content text not null
);
```

**Commit:** `feat(db): initial schema migration`

---

#### Task 2.3 — RLS policies migration

**File:** `supabase/migrations/20260315000001_rls_policies.sql`

```sql
-- entries
alter table entries enable row level security;
create policy "Users manage own entries" on entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- tasks
alter table tasks enable row level security;
create policy "Users manage own tasks" on tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- events
alter table events enable row level security;
create policy "Users manage own events" on events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ideas
alter table ideas enable row level security;
create policy "Users manage own ideas" on ideas for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- reflections
alter table reflections enable row level security;
create policy "Users manage own reflections" on reflections for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

```bash
supabase db push
# Expected: migrations applied
```

**Commit:** `feat(db): add RLS policies`

---

### SECTION 3: Edge Function — process-entry

---

#### Task 3.1 — Scaffold Edge Function

**File:** `supabase/functions/process-entry/index.ts`

```typescript
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
```

```bash
supabase functions deploy process-entry --no-verify-jwt
# Expected: Deployed process-entry
```

**Commit:** `feat(functions): scaffold process-entry`

---

#### Task 3.2 — Transcription helper (TDD)

**Step 1: Write failing test**

**File:** `supabase/functions/process-entry/__tests__/transcribe.test.ts`

```typescript
import { transcribeAudio } from "../transcribe.ts";

const mockFetch = (response: object) => {
  globalThis.fetch = async () =>
    new Response(JSON.stringify(response), { status: 200 });
};

Deno.test("transcribeAudio returns transcript text", async () => {
  mockFetch({
    candidates: [{ content: { parts: [{ text: "I need to buy groceries." }] } }],
  });
  const result = await transcribeAudio("base64data", "FAKE_KEY");
  if (result !== "I need to buy groceries.") {
    throw new Error(`Got: ${result}`);
  }
});

Deno.test("transcribeAudio throws on empty candidates", async () => {
  mockFetch({ candidates: [] });
  try {
    await transcribeAudio("base64data", "FAKE_KEY");
    throw new Error("Should have thrown");
  } catch (e) {
    if (!(e instanceof Error) || !e.message.includes("No transcription")) {
      throw new Error(`Wrong error: ${e}`);
    }
  }
});
```

**Step 2: Run failing test**

```bash
cd supabase/functions/process-entry
deno test __tests__/transcribe.test.ts
# Expected: FAIL
```

**Step 3: Implement**

**File:** `supabase/functions/process-entry/transcribe.ts`

```typescript
const MODEL = "gemini-2.0-flash";

export async function transcribeAudio(
  base64Audio: string,
  apiKey: string
): Promise<string> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: "Transcribe this audio recording verbatim." },
            { inlineData: { mimeType: "audio/webm", data: base64Audio } },
          ],
        }],
      }),
    }
  );

  if (!response.ok) throw new Error(`Gemini error: ${response.status}`);

  const data = await response.json();
  const transcript = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!transcript) throw new Error("No transcription returned from Gemini");
  return transcript as string;
}
```

**Step 4: Run passing test**

```bash
deno test __tests__/transcribe.test.ts
# Expected: ok | 2 passed
```

**Commit:** `feat(functions): add transcription helper with tests`

---

#### Task 3.3 — Extraction helper (TDD)

**Step 1: Write failing test**

**File:** `supabase/functions/process-entry/__tests__/extract.test.ts`

```typescript
import { extractFromTranscript } from "../extract.ts";

const mockFetch = (text: string) => {
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }),
      { status: 200 }
    );
};

Deno.test("extractFromTranscript returns valid ExtractionResult", async () => {
  const mockJson = JSON.stringify({
    summary: "Good day.",
    reflections: ["Felt calm."],
    tasks: [{ content: "Email John", due_date: null }],
    events: [{ title: "Dentist", event_date: "2026-03-20", event_time: "10:00" }],
    ideas: ["Try journaling at night"],
  });
  mockFetch(mockJson);
  const result = await extractFromTranscript("Today was good.", "FAKE_KEY", "2026-03-15");
  if (result.summary !== "Good day.") throw new Error("Wrong summary");
  if (result.tasks.length !== 1) throw new Error("Wrong tasks count");
});

Deno.test("extractFromTranscript throws on invalid JSON", async () => {
  mockFetch("Not valid JSON");
  try {
    await extractFromTranscript("Some text", "FAKE_KEY", "2026-03-15");
    throw new Error("Should have thrown");
  } catch (e) {
    if (!(e instanceof Error) || !e.message.includes("Extraction validation")) {
      throw new Error(`Wrong error: ${e}`);
    }
  }
});
```

**Step 2: Run failing test**

```bash
deno test __tests__/extract.test.ts
# Expected: FAIL
```

**Step 3: Implement**

**File:** `supabase/functions/process-entry/extract.ts`

```typescript
import { z } from "npm:zod@3.23.0";

const TaskSchema = z.object({
  content: z.string().min(1),
  due_date: z.string().nullable(),
});

const EventSchema = z.object({
  title: z.string().min(1),
  event_date: z.string().nullable(),
  event_time: z.string().nullable(),
});

const ExtractionResultSchema = z.object({
  summary: z.string().min(1),
  reflections: z.array(z.string()),
  tasks: z.array(TaskSchema),
  events: z.array(EventSchema),
  ideas: z.array(z.string()),
});

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

export const EXTRACTION_PROMPT = (transcript: string, entryDate: string) => `
You are a personal journal AI. Today's date is ${entryDate}.
Analyze this transcript and extract structured information.
Return ONLY valid JSON:
{
  "summary": "string",
  "reflections": ["string"],
  "tasks": [{ "content": "string", "due_date": "YYYY-MM-DD or null" }],
  "events": [{ "title": "string", "event_date": "YYYY-MM-DD or null", "event_time": "HH:MM or null" }],
  "ideas": ["string"]
}
Transcript: ${transcript}
`;

const MODEL = "gemini-2.0-flash";

export async function extractFromTranscript(
  transcript: string,
  apiKey: string,
  entryDate: string
): Promise<ExtractionResult> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: EXTRACTION_PROMPT(transcript, entryDate) }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    }
  );

  if (!response.ok) throw new Error(`Gemini error: ${response.status}`);

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Extraction validation failed: invalid JSON from model");
  }

  const result = ExtractionResultSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`Extraction validation failed: ${result.error.message}`);
  }

  return result.data;
}

export async function extractWithOpenRouterFallback(
  transcript: string,
  geminiKey: string,
  openRouterKey: string | undefined,
  entryDate: string
): Promise<ExtractionResult> {
  try {
    return await extractFromTranscript(transcript, geminiKey, entryDate);
  } catch (geminiError) {
    if (!openRouterKey) throw geminiError;

    console.warn("Gemini failed, trying OpenRouter:", geminiError);

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${openRouterKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.0-flash-exp:free",
        messages: [{ role: "user", content: EXTRACTION_PROMPT(transcript, entryDate) }],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) throw new Error(`OpenRouter error: ${response.status}`);

    const data = await response.json();
    const rawText = data?.choices?.[0]?.message?.content ?? "";

    let parsed: unknown;
    try { parsed = JSON.parse(rawText); }
    catch { throw new Error("Extraction validation failed: OpenRouter returned invalid JSON"); }

    const result = ExtractionResultSchema.safeParse(parsed);
    if (!result.success) throw new Error(`Extraction validation failed (OpenRouter): ${result.error.message}`);

    return result.data;
  }
}
```

**Step 4: Run passing test**

```bash
deno test __tests__/extract.test.ts
# Expected: ok | 2 passed
```

**Commit:** `feat(functions): add extraction helper with OpenRouter fallback and tests`

---

#### Task 3.4 — Wire up full Edge Function

**File:** `supabase/functions/process-entry/index.ts` (replace entirely)

```typescript
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { transcribeAudio } from "./transcribe.ts";
import { extractWithOpenRouterFallback } from "./extract.ts";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const { data: { user }, error: userError } = await supabase.auth.getUser(
    authHeader.replace("Bearer ", "")
  );
  if (userError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });

  let body: { audio_base64: string; raw_prompt?: string };
  try { body = await req.json(); }
  catch { return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400 }); }

  const { audio_base64, raw_prompt } = body;
  if (!audio_base64) return new Response(JSON.stringify({ error: "audio_base64 required" }), { status: 400 });

  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  if (!geminiKey) return new Response(JSON.stringify({ error: "Server misconfiguration" }), { status: 500 });

  const entryDate = new Date().toISOString().split("T")[0];

  const { data: entry, error: entryError } = await supabase
    .from("entries")
    .insert({ user_id: user.id, raw_prompt: raw_prompt ?? null })
    .select()
    .single();

  if (entryError || !entry) return new Response(JSON.stringify({ error: "DB error" }), { status: 500 });

  let transcript = "";
  try {
    transcript = await transcribeAudio(audio_base64, geminiKey);
  } catch (err) {
    console.error("Transcription failed:", err);
    return new Response(JSON.stringify({ error: "Transcription failed" }), { status: 502 });
  }

  let extraction = null;
  let extractionFailed = false;
  try {
    extraction = await extractWithOpenRouterFallback(
      transcript, geminiKey, Deno.env.get("OPENROUTER_API_KEY"), entryDate
    );
  } catch (err) {
    console.error("Extraction failed:", err);
    extractionFailed = true;
  }

  await supabase.from("entries").update({
    transcript,
    summary: extraction?.summary ?? null,
    processed_at: extractionFailed ? null : new Date().toISOString(),
  }).eq("id", entry.id);

  if (extraction) {
    if (extraction.reflections.length > 0)
      await supabase.from("reflections").insert(
        extraction.reflections.map((content) => ({ user_id: user.id, entry_id: entry.id, content }))
      );
    if (extraction.tasks.length > 0)
      await supabase.from("tasks").insert(
        extraction.tasks.map((t) => ({ user_id: user.id, entry_id: entry.id, content: t.content, due_date: t.due_date, confirmed: false, completed: false }))
      );
    if (extraction.events.length > 0)
      await supabase.from("events").insert(
        extraction.events.map((e) => ({ user_id: user.id, entry_id: entry.id, title: e.title, event_date: e.event_date, event_time: e.event_time, confirmed: false }))
      );
    if (extraction.ideas.length > 0)
      await supabase.from("ideas").insert(
        extraction.ideas.map((content) => ({ user_id: user.id, entry_id: entry.id, content }))
      );
  }

  return new Response(
    JSON.stringify({ entry_id: entry.id, transcript, extraction, extraction_failed: extractionFailed }),
    { headers: { "Content-Type": "application/json" } }
  );
});
```

```bash
supabase secrets set GEMINI_API_KEY=your_key OPENROUTER_API_KEY=your_key
supabase functions deploy process-entry
# Expected: Deployed process-entry
```

**Commit:** `feat(functions): complete process-entry pipeline`

---

### SECTION 4: Expo App Scaffold

---

#### Task 4.1 — Create Expo app

```bash
cd apps
npx create-expo-app mobile --template blank-typescript
```

**Commit:** `chore(mobile): create expo scaffold`

---

#### Task 4.2 — Install dependencies

```bash
cd apps/mobile
npx expo install expo-router expo-audio expo-status-bar react-native-safe-area-context react-native-screens
npm install zustand @tanstack/react-query @supabase/supabase-js nativewind date-fns zod
npm install -D tailwindcss
npm install @journal/types @journal/supabase
```

**Commit:** `chore(mobile): install dependencies`

---

#### Task 4.3 — Configure NativeWind

**File:** `apps/mobile/tailwind.config.js`

```js
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: { extend: {} },
  plugins: [],
};
```

**File:** `apps/mobile/babel.config.js`

```js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
  };
};
```

**File:** `apps/mobile/global.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

**Commit:** `chore(mobile): configure NativeWind`

---

#### Task 4.4 — Configure Expo Router

**File:** `apps/mobile/app/_layout.tsx`

```tsx
import { Stack, router } from "expo-router";
import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "../store/useAuthStore";
import "../global.css";

const queryClient = new QueryClient();

function RootNavigator() {
  const { user, loading, initialize } = useAuthStore();

  useEffect(() => { initialize(); }, []);

  useEffect(() => {
    if (!loading) {
      router.replace(user ? "/(tabs)/home" : "/(auth)/sign-in");
    }
  }, [user, loading]);

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <RootNavigator />
    </QueryClientProvider>
  );
}
```

**File:** `apps/mobile/.env.local`

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

**Commit:** `chore(mobile): configure Expo Router with auth guard`

---

### SECTION 5: Auth

---

#### Task 5.1 — Auth store

**File:** `apps/mobile/store/useAuthStore.ts`

```typescript
import { create } from "zustand";
import { supabase } from "@journal/supabase";
import type { User, Session } from "@supabase/supabase-js";

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  sendMagicLink: (email: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  session: null,
  loading: true,

  initialize: async () => {
    const { data: { session } } = await supabase.auth.getSession();
    set({ session, user: session?.user ?? null, loading: false });
    supabase.auth.onAuthStateChange((_event, session) => {
      set({ session, user: session?.user ?? null });
    });
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error?.message ?? null;
  },

  signUp: async (email, password) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return error?.message ?? null;
  },

  sendMagicLink: async (email) => {
    const { error } = await supabase.auth.signInWithOtp({ email });
    return error?.message ?? null;
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null, session: null });
  },
}));
```

**Commit:** `feat(mobile): add auth store`

---

#### Task 5.2 — Sign-in screen

**File:** `apps/mobile/app/(auth)/sign-in.tsx`

```tsx
import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import { useAuthStore } from "../../store/useAuthStore";

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup" | "magic">("signin");
  const [loading, setLoading] = useState(false);
  const { signIn, signUp, sendMagicLink } = useAuthStore();

  const handleSubmit = async () => {
    if (!email.trim()) { Alert.alert("Email required"); return; }
    setLoading(true);
    let error: string | null = null;

    if (mode === "signin") {
      error = await signIn(email, password);
      if (!error) router.replace("/(tabs)/home");
    } else if (mode === "signup") {
      error = await signUp(email, password);
      if (!error) Alert.alert("Check your email to confirm.");
    } else {
      error = await sendMagicLink(email);
      if (!error) Alert.alert("Magic link sent.");
    }

    if (error) Alert.alert("Error", error);
    setLoading(false);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-white justify-center px-6"
    >
      <Text className="text-3xl font-bold text-gray-900 mb-2">Voice Journal</Text>
      <Text className="text-gray-500 mb-8">Your voice, organized.</Text>

      <TextInput
        className="border border-gray-300 rounded-xl px-4 py-3 mb-3 text-base"
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      {mode !== "magic" && (
        <TextInput
          className="border border-gray-300 rounded-xl px-4 py-3 mb-4 text-base"
          placeholder="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
      )}

      <TouchableOpacity
        className="bg-indigo-600 rounded-xl py-3 items-center mb-4"
        onPress={handleSubmit}
        disabled={loading}
      >
        <Text className="text-white font-semibold text-base">
          {loading ? "Loading..." : mode === "signin" ? "Sign In" : mode === "signup" ? "Create Account" : "Send Magic Link"}
        </Text>
      </TouchableOpacity>

      <View className="flex-row justify-center gap-4">
        {(["signin", "signup", "magic"] as const).map((m) => (
          <TouchableOpacity key={m} onPress={() => setMode(m)}>
            <Text className={mode === m ? "text-indigo-600 font-medium" : "text-gray-400"}>
              {m === "signin" ? "Sign In" : m === "signup" ? "Sign Up" : "Magic Link"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </KeyboardAvoidingView>
  );
}
```

**Commit:** `feat(mobile): add sign-in/sign-up/magic-link screen`

---

### SECTION 6: Tab Layout and Home

---

#### Task 6.1 — Tabs layout

**File:** `apps/mobile/app/(tabs)/_layout.tsx`

```tsx
import { Tabs } from "expo-router";
import { Text } from "react-native";

const tabs = [
  { name: "home", title: "Journal", icon: "📓" },
  { name: "record", title: "Record", icon: "🎙️" },
  { name: "tasks", title: "Tasks", icon: "✅" },
  { name: "events", title: "Events", icon: "📅" },
  { name: "ideas", title: "Ideas", icon: "💡" },
];

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: "#4f46e5", tabBarInactiveTintColor: "#9ca3af" }}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>{tab.icon}</Text>,
          }}
        />
      ))}
    </Tabs>
  );
}
```

**Commit:** `feat(mobile): add 5-tab layout`

---

#### Task 6.2 — useEntries hook

**File:** `apps/mobile/hooks/useEntries.ts`

```typescript
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@journal/supabase";
import type { EntryRow } from "@journal/types";

export function useEntries() {
  return useQuery<EntryRow[]>({
    queryKey: ["entries"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entries")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}
```

**Commit:** `feat(mobile): add useEntries hook`

---

#### Task 6.3 — Home screen

**File:** `apps/mobile/app/(tabs)/home.tsx`

```tsx
import { FlatList, View, Text, TouchableOpacity, RefreshControl } from "react-native";
import { router } from "expo-router";
import { format } from "date-fns";
import { useEntries } from "../../hooks/useEntries";
import type { EntryRow } from "@journal/types";

function EntryCard({ entry }: { entry: EntryRow }) {
  return (
    <TouchableOpacity
      className="bg-white rounded-2xl p-4 mb-3 shadow-sm border border-gray-100"
      onPress={() => router.push(`/entry/${entry.id}`)}
    >
      <Text className="text-xs text-gray-400 mb-1">
        {format(new Date(entry.created_at), "MMM d, yyyy · h:mm a")}
      </Text>
      {entry.summary ? (
        <Text className="text-gray-800 text-sm leading-relaxed" numberOfLines={3}>
          {entry.summary}
        </Text>
      ) : (
        <Text className="text-gray-400 text-sm italic">Processing...</Text>
      )}
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const { data: entries = [], isLoading, refetch } = useEntries();

  return (
    <View className="flex-1 bg-gray-50">
      <View className="px-5 pt-14 pb-4 bg-white border-b border-gray-100">
        <Text className="text-2xl font-bold text-gray-900">Journal</Text>
      </View>
      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <EntryCard entry={item} />}
        contentContainerClassName="px-4 pt-4 pb-24"
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}
        ListEmptyComponent={
          <View className="items-center mt-20">
            <Text className="text-gray-400 text-center">No entries yet. Tap Record to start.</Text>
          </View>
        }
      />
    </View>
  );
}
```

**Commit:** `feat(mobile): add home/timeline screen`

---

### SECTION 7: Record Screen

---

#### Task 7.1 — Habit prompt utility (TDD)

**Step 1: Write failing test**

**File:** `apps/mobile/utils/__tests__/habitPrompt.test.ts`

```typescript
import { getHabitPrompt } from "../habitPrompt";

describe("getHabitPrompt", () => {
  it("returns morning prompt for 6am", () => {
    expect(getHabitPrompt(6)).toBe("What are your intentions today?");
  });
  it("returns morning prompt for 11am", () => {
    expect(getHabitPrompt(11)).toBe("What are your intentions today?");
  });
  it("returns evening prompt for 6pm", () => {
    expect(getHabitPrompt(18)).toBe("What happened today? How are you feeling?");
  });
  it("returns evening prompt for 10pm", () => {
    expect(getHabitPrompt(22)).toBe("What happened today? How are you feeling?");
  });
  it("returns midday prompt for noon", () => {
    expect(getHabitPrompt(12)).toBe("What's on your mind right now?");
  });
});
```

**Step 2: Run failing test**

```bash
npx jest apps/mobile/utils/__tests__/habitPrompt.test.ts
# Expected: FAIL
```

**Step 3: Implement**

**File:** `apps/mobile/utils/habitPrompt.ts`

```typescript
export function getHabitPrompt(hour: number): string {
  if (hour >= 5 && hour < 12) return "What are your intentions today?";
  if (hour >= 18 || hour < 5) return "What happened today? How are you feeling?";
  return "What's on your mind right now?";
}
```

**Step 4: Run passing test**

```bash
npx jest apps/mobile/utils/__tests__/habitPrompt.test.ts
# Expected: PASS (5 tests)
```

**Commit:** `feat(mobile): add getHabitPrompt utility with tests`

---

#### Task 7.2 — Recording store

**File:** `apps/mobile/store/useRecordingStore.ts`

```typescript
import { create } from "zustand";

type RecordingStatus = "idle" | "recording" | "processing" | "done" | "error";

interface RecordingState {
  status: RecordingStatus;
  errorMessage: string | null;
  setStatus: (s: RecordingStatus) => void;
  setError: (msg: string) => void;
  reset: () => void;
}

export const useRecordingStore = create<RecordingState>((set) => ({
  status: "idle",
  errorMessage: null,
  setStatus: (status) => set({ status }),
  setError: (errorMessage) => set({ status: "error", errorMessage }),
  reset: () => set({ status: "idle", errorMessage: null }),
}));
```

**Commit:** `feat(mobile): add recording store`

---

#### Task 7.3 — Record screen

**File:** `apps/mobile/app/(tabs)/record.tsx`

```tsx
import { useState, useEffect, useRef } from "react";
import { View, Text, TouchableOpacity, ScrollView, Alert } from "react-native";
import { Audio } from "expo-audio";
import { router } from "expo-router";
import { supabase } from "@journal/supabase";
import { useAuthStore } from "../../store/useAuthStore";
import { useRecordingStore } from "../../store/useRecordingStore";
import { getHabitPrompt } from "../../utils/habitPrompt";

const toBase64 = async (uri: string): Promise<string> => {
  const response = await fetch(uri);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export default function RecordScreen() {
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const prompt = getHabitPrompt(new Date().getHours());
  const { session } = useAuthStore();
  const { status, setStatus, setError, reset } = useRecordingStore();
  const mounted = useRef(true);

  useEffect(() => () => { mounted.current = false; }, []);

  const startRecording = async () => {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(rec);
      setStatus("recording");
    } catch {
      Alert.alert("Permission denied", "Microphone access is required.");
    }
  };

  const stopAndProcess = async () => {
    if (!recording || !session) return;
    setStatus("processing");
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    setRecording(null);

    if (!uri) { setError("No audio captured."); return; }

    try {
      const base64Audio = await toBase64(uri);
      const { data, error } = await supabase.functions.invoke("process-entry", {
        body: { audio_base64: base64Audio, raw_prompt: prompt },
      });
      if (error) throw error;
      if (mounted.current) {
        router.push(`/entry/${data.entry_id}`);
        reset();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Processing failed");
    }
  };

  const isRecording = status === "recording";
  const isProcessing = status === "processing";

  return (
    <ScrollView className="flex-1 bg-white" contentContainerClassName="px-6 pt-16 pb-10 items-center">
      <Text className="text-2xl font-bold text-gray-900 mb-2 text-center">Record</Text>
      <Text className="text-base text-gray-500 text-center mb-12">{prompt}</Text>

      <TouchableOpacity
        onPress={isRecording ? stopAndProcess : startRecording}
        disabled={isProcessing}
        className={`w-28 h-28 rounded-full items-center justify-center shadow-lg ${
          isRecording ? "bg-red-500" : isProcessing ? "bg-gray-300" : "bg-indigo-600"
        }`}
      >
        <Text className="text-white text-4xl">
          {isProcessing ? "⏳" : isRecording ? "⏹" : "🎙️"}
        </Text>
      </TouchableOpacity>

      <Text className="mt-8 text-sm text-gray-400">
        {isRecording ? "Recording... tap to stop" : isProcessing ? "Processing..." : "Tap to start"}
      </Text>

      {status === "error" && (
        <View className="mt-6 bg-red-50 rounded-xl p-4 w-full">
          <Text className="text-red-600 text-sm">Something went wrong. Please try again.</Text>
          <TouchableOpacity onPress={reset} className="mt-2">
            <Text className="text-indigo-600 font-medium">Retry</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}
```

**Commit:** `feat(mobile): build record screen`

---

### SECTION 8: Entry Detail

---

#### Task 8.1 — Entry detail hooks

**File:** `apps/mobile/hooks/useEntryDetail.ts`

```typescript
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@journal/supabase";
import type { EntryRow, TaskRow, EventRow, IdeaRow, ReflectionRow } from "@journal/types";

export function useEntryDetail(entryId: string) {
  return useQuery({
    queryKey: ["entry", entryId],
    queryFn: async () => {
      const [entry, tasks, events, ideas, reflections] = await Promise.all([
        supabase.from("entries").select("*").eq("id", entryId).single(),
        supabase.from("tasks").select("*").eq("entry_id", entryId),
        supabase.from("events").select("*").eq("entry_id", entryId),
        supabase.from("ideas").select("*").eq("entry_id", entryId),
        supabase.from("reflections").select("*").eq("entry_id", entryId),
      ]);
      if (entry.error) throw entry.error;
      return {
        entry: entry.data as EntryRow,
        tasks: (tasks.data ?? []) as TaskRow[],
        events: (events.data ?? []) as EventRow[],
        ideas: (ideas.data ?? []) as IdeaRow[],
        reflections: (reflections.data ?? []) as ReflectionRow[],
      };
    },
  });
}

export function useConfirmTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ taskId, confirmed }: { taskId: string; confirmed: boolean }) => {
      const { error } = await supabase.from("tasks").update({ confirmed }).eq("id", taskId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["entry"] }),
  });
}

export function useConfirmEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ eventId, confirmed }: { eventId: string; confirmed: boolean }) => {
      const { error } = await supabase.from("events").update({ confirmed }).eq("id", eventId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["entry"] }),
  });
}
```

**Commit:** `feat(mobile): add entry detail and confirmation hooks`

---

#### Task 8.2 — Entry detail screen

**File:** `apps/mobile/app/entry/[id].tsx`

```tsx
import { ScrollView, View, Text, TouchableOpacity } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { format } from "date-fns";
import { useEntryDetail, useConfirmTask, useConfirmEvent } from "../../hooks/useEntryDetail";
import type { TaskRow, EventRow } from "@journal/types";

function TaskItem({ task }: { task: TaskRow }) {
  const { mutate } = useConfirmTask();
  return (
    <View className="flex-row items-start gap-3 py-2 border-b border-gray-100">
      <TouchableOpacity
        className={`w-5 h-5 rounded border mt-0.5 items-center justify-center ${task.confirmed ? "bg-indigo-600 border-indigo-600" : "border-gray-300"}`}
        onPress={() => mutate({ taskId: task.id, confirmed: !task.confirmed })}
      >
        {task.confirmed && <Text className="text-white text-xs">✓</Text>}
      </TouchableOpacity>
      <View className="flex-1">
        <Text className="text-gray-800">{task.content}</Text>
        {task.due_date && <Text className="text-xs text-gray-400 mt-0.5">Due {format(new Date(task.due_date), "MMM d")}</Text>}
      </View>
      {!task.confirmed && <Text className="text-xs text-amber-500 font-medium">Confirm?</Text>}
    </View>
  );
}

function EventItem({ event }: { event: EventRow }) {
  const { mutate } = useConfirmEvent();
  return (
    <View className="flex-row items-start gap-3 py-2 border-b border-gray-100">
      <TouchableOpacity
        className={`w-5 h-5 rounded border mt-0.5 items-center justify-center ${event.confirmed ? "bg-green-600 border-green-600" : "border-gray-300"}`}
        onPress={() => mutate({ eventId: event.id, confirmed: !event.confirmed })}
      >
        {event.confirmed && <Text className="text-white text-xs">✓</Text>}
      </TouchableOpacity>
      <View className="flex-1">
        <Text className="text-gray-800">{event.title}</Text>
        {event.event_date && (
          <Text className="text-xs text-gray-400 mt-0.5">
            {format(new Date(event.event_date), "MMM d")}{event.event_time ? ` at ${event.event_time}` : ""}
          </Text>
        )}
      </View>
      {!event.confirmed && <Text className="text-xs text-amber-500 font-medium">Confirm?</Text>}
    </View>
  );
}

export default function EntryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading } = useEntryDetail(id);

  if (isLoading) return <View className="flex-1 bg-white items-center justify-center"><Text className="text-gray-400">Loading...</Text></View>;
  if (!data) return <View className="flex-1 bg-white items-center justify-center"><Text className="text-gray-400">Not found.</Text></View>;

  const { entry, tasks, events, ideas, reflections } = data;

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View className="px-5 mb-5">
      <Text className="text-lg font-semibold text-gray-900 mb-2">{title}</Text>
      {children}
    </View>
  );

  return (
    <ScrollView className="flex-1 bg-white" contentContainerClassName="pb-10">
      <View className="px-5 pt-14 pb-4 flex-row items-center gap-3">
        <TouchableOpacity onPress={() => router.back()}>
          <Text className="text-indigo-600">← Back</Text>
        </TouchableOpacity>
        <Text className="text-sm text-gray-400">{format(new Date(entry.created_at), "MMM d, yyyy · h:mm a")}</Text>
      </View>

      {entry.summary && <Section title="Summary"><Text className="text-gray-600 leading-relaxed">{entry.summary}</Text></Section>}
      {entry.transcript && <Section title="Transcript"><Text className="text-gray-500 leading-relaxed text-sm">{entry.transcript}</Text></Section>}
      {reflections.length > 0 && <Section title="Reflections">{reflections.map((r) => <Text key={r.id} className="text-gray-600 mb-1">• {r.content}</Text>)}</Section>}
      {tasks.length > 0 && <Section title="Tasks">{tasks.map((t) => <TaskItem key={t.id} task={t} />)}</Section>}
      {events.length > 0 && <Section title="Events">{events.map((e) => <EventItem key={e.id} event={e} />)}</Section>}
      {ideas.length > 0 && <Section title="Ideas">{ideas.map((i) => <Text key={i.id} className="text-gray-600 mb-1">💡 {i.content}</Text>)}</Section>}
    </ScrollView>
  );
}
```

**Commit:** `feat(mobile): build entry detail screen`

---

### SECTION 9: List Screens

---

#### Task 9.1 — List query hooks

**File:** `apps/mobile/hooks/useTasks.ts`

```typescript
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@journal/supabase";
import type { TaskRow } from "@journal/types";

export function useTasks() {
  return useQuery<TaskRow[]>({
    queryKey: ["tasks"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tasks").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCompleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await supabase.from("tasks").update({ completed: true }).eq("id", taskId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks"] }),
  });
}
```

**File:** `apps/mobile/hooks/useEvents.ts`

```typescript
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@journal/supabase";
import type { EventRow } from "@journal/types";

export function useEvents() {
  return useQuery<EventRow[]>({
    queryKey: ["events"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("*").order("event_date", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}
```

**File:** `apps/mobile/hooks/useIdeas.ts`

```typescript
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@journal/supabase";
import type { IdeaRow } from "@journal/types";

export function useIdeas() {
  return useQuery<IdeaRow[]>({
    queryKey: ["ideas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("ideas").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}
```

**Commit:** `feat(mobile): add useTasks, useEvents, useIdeas hooks`

---

#### Task 9.2 — Tasks screen

**File:** `apps/mobile/app/(tabs)/tasks.tsx`

```tsx
import { FlatList, View, Text, TouchableOpacity } from "react-native";
import { format } from "date-fns";
import { useTasks, useCompleteTask } from "../../hooks/useTasks";
import type { TaskRow } from "@journal/types";

export default function TasksScreen() {
  const { data: tasks = [], isLoading } = useTasks();
  const { mutate: complete } = useCompleteTask();

  return (
    <View className="flex-1 bg-gray-50">
      <View className="px-5 pt-14 pb-4 bg-white border-b border-gray-100">
        <Text className="text-2xl font-bold text-gray-900">Tasks</Text>
        <Text className="text-sm text-gray-400 mt-1">{tasks.filter((t) => !t.completed).length} pending</Text>
      </View>
      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }: { item: TaskRow }) => (
          <View className={`bg-white rounded-xl p-4 mx-4 mb-2 border ${item.completed ? "border-gray-100 opacity-50" : "border-gray-200"}`}>
            <View className="flex-row items-center gap-3">
              <TouchableOpacity
                className={`w-5 h-5 rounded-full border items-center justify-center ${item.completed ? "bg-green-500 border-green-500" : "border-gray-300"}`}
                onPress={() => !item.completed && complete(item.id)}
              >
                {item.completed && <Text className="text-white text-xs">✓</Text>}
              </TouchableOpacity>
              <View className="flex-1">
                <Text className={`text-gray-800 ${item.completed ? "line-through text-gray-400" : ""}`}>{item.content}</Text>
                {item.due_date && <Text className="text-xs text-gray-400 mt-0.5">Due {format(new Date(item.due_date), "MMM d")}</Text>}
              </View>
              {!item.confirmed && !item.completed && <Text className="text-xs text-amber-500">Unconfirmed</Text>}
            </View>
          </View>
        )}
        contentContainerClassName="pt-4 pb-24"
        ListEmptyComponent={isLoading ? null : <Text className="text-gray-400 text-center mt-20">No tasks yet.</Text>}
      />
    </View>
  );
}
```

**Commit:** `feat(mobile): build tasks screen`

---

#### Task 9.3 — Events screen

**File:** `apps/mobile/app/(tabs)/events.tsx`

```tsx
import { FlatList, View, Text } from "react-native";
import { format } from "date-fns";
import { useEvents } from "../../hooks/useEvents";
import type { EventRow } from "@journal/types";

export default function EventsScreen() {
  const { data: events = [], isLoading } = useEvents();

  return (
    <View className="flex-1 bg-gray-50">
      <View className="px-5 pt-14 pb-4 bg-white border-b border-gray-100">
        <Text className="text-2xl font-bold text-gray-900">Events</Text>
      </View>
      <FlatList
        data={events}
        keyExtractor={(item) => item.id}
        renderItem={({ item }: { item: EventRow }) => (
          <View className={`bg-white rounded-xl p-4 mx-4 mb-2 border ${item.confirmed ? "border-green-200" : "border-amber-200"}`}>
            <Text className="text-gray-800 font-medium">{item.title}</Text>
            {item.event_date && (
              <Text className="text-sm text-gray-400 mt-1">
                {format(new Date(item.event_date), "MMM d, yyyy")}{item.event_time ? ` at ${item.event_time}` : ""}
              </Text>
            )}
            <Text className={`text-xs mt-1 ${item.confirmed ? "text-green-600" : "text-amber-500"}`}>
              {item.confirmed ? "Confirmed" : "Open entry to confirm"}
            </Text>
          </View>
        )}
        contentContainerClassName="pt-4 pb-24"
        ListEmptyComponent={isLoading ? null : <Text className="text-gray-400 text-center mt-20">No events yet.</Text>}
      />
    </View>
  );
}
```

**Commit:** `feat(mobile): build events screen`

---

#### Task 9.4 — Ideas screen

**File:** `apps/mobile/app/(tabs)/ideas.tsx`

```tsx
import { FlatList, View, Text } from "react-native";
import { format } from "date-fns";
import { useIdeas } from "../../hooks/useIdeas";
import type { IdeaRow } from "@journal/types";

export default function IdeasScreen() {
  const { data: ideas = [], isLoading } = useIdeas();

  return (
    <View className="flex-1 bg-gray-50">
      <View className="px-5 pt-14 pb-4 bg-white border-b border-gray-100">
        <Text className="text-2xl font-bold text-gray-900">Ideas</Text>
      </View>
      <FlatList
        data={ideas}
        keyExtractor={(item) => item.id}
        renderItem={({ item }: { item: IdeaRow }) => (
          <View className="bg-white rounded-xl p-4 mx-4 mb-2 border border-gray-100">
            <Text className="text-2xl mb-1">💡</Text>
            <Text className="text-gray-800">{item.content}</Text>
            <Text className="text-xs text-gray-400 mt-1">{format(new Date(item.created_at), "MMM d")}</Text>
          </View>
        )}
        contentContainerClassName="pt-4 pb-24"
        ListEmptyComponent={isLoading ? null : <Text className="text-gray-400 text-center mt-20">No ideas yet.</Text>}
      />
    </View>
  );
}
```

**Commit:** `feat(mobile): build ideas screen`

---

### SECTION 10: End-to-End Verification

---

#### Task 10.1 — Run on simulator

```bash
cd apps/mobile
npx expo start --ios
```

Manual checklist:
- [ ] App opens to sign-in screen
- [ ] Sign up creates account in Supabase Auth
- [ ] Sign in navigates to home tab
- [ ] Record tab shows time-aware prompt
- [ ] Tapping record requests microphone permission
- [ ] Recording and stopping triggers process-entry function
- [ ] Entry appears in home timeline
- [ ] Tapping entry shows transcript, summary, tasks, events, ideas
- [ ] Task and event confirmation toggles work
- [ ] Tasks tab shows all tasks with completion
- [ ] Events tab shows all events
- [ ] Ideas tab shows all ideas

**Commit:** `chore: phase 1 complete`

---

## Phase 2 — Desktop Dashboard (Overview)

Phase 2 adds `apps/web` as Next.js 14 App Router. It reuses `packages/supabase` and `packages/types`.

### Task P2-1: Scaffold Next.js app

```bash
cd apps
npx create-next-app@14 web --typescript --tailwind --app --src-dir --import-alias "@/*"
cd web
npm install @journal/supabase @journal/types @supabase/ssr
```

### Task P2-2: Supabase SSR auth middleware

- `src/lib/supabase/server.ts` — `createServerClient` from `@supabase/ssr`
- `src/lib/supabase/client.ts` — `createBrowserClient`
- `src/middleware.ts` — refresh sessions, redirect unauthenticated users

### Task P2-3: Entry timeline page (`app/(dashboard)/page.tsx`)
- Server component, fetches entries with server client
- Search via URL query param `?q=`
- Entry cards linking to `[id]` detail page

### Task P2-4: Entry detail page (`app/(dashboard)/entry/[id]/page.tsx`)
- Loads all related data in parallel (Promise.all)
- Client components for task/event confirmation buttons

### Task P2-5: Tasks page (`app/(dashboard)/tasks/page.tsx`)
- Filter by pending/completed/unconfirmed
- Complete button per task

### Task P2-6: Events page (`app/(dashboard)/events/page.tsx`)
- Sorted by event_date ascending
- Confirm button per event

### Task P2-7: Ideas page (`app/(dashboard)/ideas/page.tsx`)
- Grid layout with search

### Task P2-8: Analytics page (`app/(dashboard)/analytics/page.tsx`)
- Streak: consecutive days with entries
- Frequency: date → entry count chart data
- Top themes: term frequency from summaries

### Task P2-9: Data export route (`app/api/export/route.ts`)
- `?format=markdown` — each entry as `##` heading with sub-sections
- `?format=json` — raw export of all tables for authenticated user

---

## Environment Variables Reference

| Variable | Used in | Description |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | apps/mobile | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | apps/mobile | Supabase anon key |
| `NEXT_PUBLIC_SUPABASE_URL` | apps/web | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | apps/web | Supabase anon key |
| `GEMINI_API_KEY` | supabase/functions (secret) | Gemini 2.0 Flash API key |
| `OPENROUTER_API_KEY` | supabase/functions (secret) | OpenRouter fallback key |

---

## Critical Files

| File | Why it matters |
|---|---|
| `supabase/functions/process-entry/index.ts` | Core AI pipeline — transcription, extraction, all DB writes |
| `supabase/functions/process-entry/extract.ts` | AI extraction with Zod validation and OpenRouter fallback |
| `packages/types/src/schemas.ts` | Shared Zod schemas — validates all AI output |
| `supabase/migrations/20260315000000_initial_schema.sql` | Database foundation |
| `apps/mobile/app/(tabs)/record.tsx` | Primary user-facing screen |
| `apps/mobile/app/entry/[id].tsx` | Core "AI suggests, user confirms" interaction loop |
