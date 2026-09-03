# ora

Ora is a voice journaling app idea, "think out loud": you speak, it transcribes and organises the entry. This repo is the monorepo scaffold for it.

Status: paused since March 2026. Scaffold only, no product screens.

## Run

```
npm install
cd apps/mobile && npx expo start
```

Migrations under `supabase/migrations` (initial schema and RLS policies) apply with `supabase db push`.

## Layout

| Path | What lives there |
| --- | --- |
| `apps/mobile` | Expo app with NativeWind and an auth store |
| `apps/web` | Empty placeholder |
| `packages/supabase` | Shared Supabase client |
| `packages/types` | Database types and zod schemas, with tests |
| `supabase/functions/process-entry` | Edge function that will process a journal entry |
| `docs/plans` | Brand concept, phase 1 session plan, and the voice reflection design |

## Not done

Everything past the scaffold: recording, transcription, the entry feed, and the process-entry function body.
