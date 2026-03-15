# Ora — Brand Concept
**Date:** 2026-03-15
**Revision:** 2 — Ink & Paper
**Status:** Approved

---

## App Name

**Ora**
From Latin *ora* — voice, speech, prayer.
Short, soft, universally pronounceable, app-store friendly.

---

## Brand Essence

> Ora is the quiet space where your voice becomes clarity.

**Tagline:** Think out loud.

**Positioning:** A calm, intelligent journaling companion that listens, understands, and organizes — without demanding anything from you.

**Personality:**
- Quiet but perceptive
- Warm but not cute
- Smart but never clinical
- Personal but not precious

---

## Design Direction: Ink & Paper

Ora uses a single near-neutral palette — all grays — with one reserved exception: a deep charcoal-red that appears only when recording. Everything else recedes. The record state earns its moment because nothing else competes for attention.

The result feels like a precision instrument: a black notebook, a tape recorder, a terminal log. Not an app that wants to be noticed.

---

## Color Palette

| Role | Token | Light | Dark |
|---|---|---|---|
| Background | `bg-base` | `#FAFAFA` | `#0A0A0A` |
| Surface | `bg-surface` | `#FFFFFF` | `#141414` |
| Surface raised | `bg-raised` | `#F0F0F0` | `#1C1C1C` |
| Border | `border` | `#E5E5E5` | `#262626` |
| Text primary | `text-primary` | `#0A0A0A` | `#F5F5F5` |
| Text secondary | `text-secondary` | `#737373` | `#737373` |
| Text muted | `text-muted` | `#A3A3A3` | `#525252` |
| Record — idle | `action-idle` | `#0A0A0A` | `#F5F5F5` |
| Record — active | `action-active` | `#1C0A0A` | `#1C0A0A` |
| Record — pulse ring | `action-pulse` | `#0A0A0A` @ 20% | `#F5F5F5` @ 15% |

Nine tokens. No indigo, no amber, no emerald. State changes use opacity and weight shifts, not color.

---

## Typography

**Two fonts. Both from the DM family.**

- **DM Sans** — all UI text, headings, body, prompts
- **DM Mono** — timestamps and metadata only

The mono on timestamps is semantic, not decorative. `10:42 AM · Mar 15` in monospace reads like a log entry — a tape recording timestamp. That's what Ora captures.

| Role | Font | Size | Weight | Color |
|---|---|---|---|---|
| Display / App name | DM Sans | 40px | 300 Light | text-primary |
| Heading | DM Sans | 22px | 500 Medium | text-primary |
| Body | DM Sans | 16px | 400 Regular | text-primary |
| Secondary | DM Sans | 14px | 400 Regular | text-secondary |
| Caption | DM Sans | 12px | 400 Regular | text-muted |
| Record prompt | DM Sans | 18px | 300 Light | text-secondary |
| Timestamp / metadata | DM Mono | 12px | 400 Regular | text-muted |

Weight carries hierarchy — light at the top, not heavy. No bold headings screaming for attention.

---

## Shape Language

Tighter radii than typical consumer apps. Precision over friendliness.

| Element | Radius |
|---|---|
| Cards | 12px |
| Inputs | 8px |
| Buttons (standard) | 8px |
| Record button | Full circle |
| Chips / tags | Full pill |

- Borders: `1px solid border` only — no heavy strokes, no shadows
- Cards: no shadow — differentiated by background color only (`bg-surface` on `bg-base`)
- Horizontal margins: 20px
- Card internal padding: 16px

---

## Iconography

- Library: **Lucide Icons** (stroke, 1.5px weight, rounded caps)
- Size: 20px navigation, 18px inline
- Style: stroke only — no fill except active tab state (color shift only)
- Color: always `text-secondary` at rest, `text-primary` when active

---

## Core UI Components

### Record Button (hero element)

```
Idle:       w-28 h-28 rounded-full bg-[#0A0A0A]   → white mic icon
Recording:  w-28 h-28 rounded-full bg-[#1C0A0A]   → white stop icon + pulse ring
Processing: w-28 h-28 rounded-full bg-raised       → muted hourglass, no animation
```

Pulse animation (recording state only — the single animated element):
```css
@keyframes pulse-record {
  0%, 100% { transform: scale(1); opacity: 1; box-shadow: 0 0 0 0 rgba(10,10,10,0.2); }
  50% { transform: scale(1.04); opacity: 0.95; box-shadow: 0 0 0 12px rgba(10,10,10,0); }
}
animation: pulse-record 1.4s ease-in-out infinite;
```

### Entry Card

```
bg-surface rounded-[12px] p-4 border border-[#E5E5E5]  (no shadow)
→ Timestamp:  DM Mono 12px text-muted  "10:42 AM · Mar 15"
→ Summary:    DM Sans 14px text-primary (3-line clamp)
→ Processing: DM Sans 14px text-muted italic "Processing..."
```

### Confirmation State

```
Unconfirmed: DM Sans 12px text-muted  "confirm?"  (lowercase, no punctuation flair)
Confirmed:   w-4 h-4 rounded-sm bg-[#0A0A0A] → white ✓
```

### Tab Bar

```
bg-surface, 1px top border-[#E5E5E5]
Active tab:   text-primary
Inactive tab: text-muted
```

### Empty State

```
Center-aligned, mt-20
DM Sans 14px text-muted text-center
Single line: "[context-appropriate message]"
No illustrations. No icons.
```

---

## Motion & Interaction

| Element | Behavior |
|---|---|
| Record button (recording) | Pulse ring: scale 1→1.04, box-shadow expand, 1.4s ease-in-out infinite |
| Card press | opacity 0.6 on press, 150ms ease release |
| Processing state | Static — no spinner, no animation |
| Screen transitions | Default Expo Router slide |

**Principle:** One animated element in the entire app — the record button while active. Everything else is static. Motion earns meaning by scarcity.

---

## App Icon

- **Shape:** Rounded square (iOS/Android standard)
- **Background:** `#0A0A0A` — pure near-black
- **Foreground:** `#F5F5F5` simplified waveform or mic mark, centered
- **No gradient.** No color. The icon is the brand.

---

## Tone of Voice

**Writing style for UI copy:**
- Short and direct
- Never condescending
- Lowercase preferred for prompts
- No exclamation marks
- No emoji in UI text

**Examples:**
```
✓  "what happened today?"
✗  "Tell me all about your amazing day! 🎉"

✓  "no entries yet. tap record to start."
✗  "You haven't recorded anything yet!"

✓  "processing..."
✗  "Hang tight while we work our magic ✨"

✓  "confirm?"
✗  "Add this task to your list?"
```

---

## Naming Conventions (Code)

| Concept | Token |
|---|---|
| Background | `bg-base` |
| Surface | `bg-surface` |
| Surface raised | `bg-raised` |
| Text primary | `text-primary` |
| Text secondary | `text-secondary` |
| Text muted | `text-muted` |
| Record idle | `action-idle` |
| Record active | `action-active` |

---

## File Reference

- Implementation plan: `docs/plans/2026-03-15-voice-reflection-brain-impl.md`
- System design: `docs/plans/2026-03-15-voice-reflection-brain-design.md`
