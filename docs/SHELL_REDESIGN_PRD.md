# MilVector AI: Shell Redesign and Career-Long Repositioning (PRD)

Version 1.0 · 2026-12-08 · Owner: Brandon Russell (Russell Innovation Group LLC)

**Status (2026-12-08):** Phases 0 to 5 are built and merged to main (Phase 4 in PR #3, Phase 5 in PR #4); migrations 0047, 0048 and 0049 are written, and Brandon runs each one in Supabase. Next: the AI Tools rework, as its own project with its own plan, then Phase 6 (hardening) over everything. Still open: the plan dates review ("Phase 4 follow-up" below) and counsel review of the Terms of Use (on hold, section 8 Q2). Branches: start each phase on a fresh branch off main; the repo allows rebase merges only, so a branch must not contain merge commits.

Approved mockup: https://claude.ai/artifact/BcwUPhmwY47UJU2K19sP87
(Desktop Home, Phone Home, Phone Plan, Public landing, Public footer, Desktop My Plan TEEP, Phone My Plan TEEP. The TEEP and theme toggles are clickable in Play mode.)

---

## 1. Why

Two members, unprompted, described the same product from two sides:

- **Peter (navigation):** "The UI is not intuitive. There are things that look like navigation buttons and the buttons that actually navigate are placed unexpectedly. Several places where the navigation section names appear that aren't for navigating." He also asked for a more readable timeline, a sign-up questionnaire that establishes what a member has already done, and periodic email reminders.
- **Drew (positioning):** "I clicked How it works and it looks like it's more for when I get out." "This just made me think it's for later." What he wanted: something on the front page about how MilVector helps plan for the future.

Both are confirmed in code, not just perception:

| Finding | Where |
|---|---|
| Desktop nav links use `btn btn-secondary`, the same style as Profile and Sign Out | `components/app-nav.tsx` |
| Three stacked panels (header, announcement, nav) plus a dark hero on every page push content to about half a laptop screen | `app/app/layout.tsx`, every `page-hero-dark` |
| "Workspace" and "Support" labels inside the nav; kicker pills ("TOOLS", "TIMELINE", "STEP 1 + 2") that echo nav names | `app-nav.tsx`, page heroes |
| The four-step pipeline is rendered on both Home and Tools | `app/app/page.tsx`, `app/app/tools/page.tsx` |
| Desktop and phone navs are separate hand-kept lists and have drifted (Knowledge Base, What's New, Pay Calculator only on phone) | `app-nav.tsx` vs `layout/mobile-app-nav.tsx` |
| Onboarding's first question is "When do you get out?" | `components/welcome/welcome-flow.tsx` |
| The Timeline starts at 24 months; anyone further out is filed under "24 Months" | `lib/timeline.ts`, `transition_tasks.phase_month` check constraint |

MilVector is the fastest way to add credibility to the RIG name. It has to be top notch.

## 2. Decisions already made (do not reopen)

1. **Career-long repositioning.** MilVector is for a whole career, from the first evaluation to the last day in uniform and after. Long term it could replace the Facebook and Instagram groups service members use today.
2. **Shell rebuild, not a full visual shift.** Borrow RIG Suite's skeleton (sidebar on desktop, bottom tabs on phone, quiet nav, one nav list). Keep MilVector's greens and Barlow; RIG Suite's palette reads as bland for this audience.
3. **Glow and dot grid stay.** The full treatment on the public hero; one glowing moment per workspace screen (the "Do this next" card, the My Plan header). No dark hero on every page.
4. **AI tools are the draw.** Desktop nav order: Home, AI Tools, My Plan, My Files. Phone tabs: Home · AI Tools · Plan · Files · More.
5. **My Plan is an interactive TEEP / POA&M**, inspired by monday.com timelines, with a phone version that opens a bottom sheet on tap.
6. **Evaluations are never scheduled on a calendar.** FITREPs and EVALs close annually (semiannually for some grades) on a date set by grade, or on occasions that cannot be predicted (change of reporting senior, TAD over 30 days, grade change, and others). Only the annual report can be placed, from the member's grade. Everything else is "upload when it closes."
7. **Light and dark mode switchable from every screen.**
8. **RIG branding everywhere:** the RIG watermark (as on the live site and RIG Suite) and a footer whose copyright is held by Russell Innovation Group LLC. (Changed at the Phase 1 gate, 2026-12-08: the sidebar credit was removed because it made the sidebar look cluttered. The link to the RIG site lives in the public footer.)
9. **Tool pages are not redesigned in this effort.** They get the new shell and lose their dark heroes; their contents get critiqued live afterwards.

## 3. Out of scope

- Redesigning the contents of individual tool pages (critique live, next effort).
- A native app or app-store wrapper (Capacitor vs Expo is decided after this ships; this work makes the PWA shell app-shaped).
- An LLM that builds or dates the timeline. Dates come from curated data and the member's EAS. An LLM may later explain or prioritize, never invent requirements or dates.
- Gantt or charting libraries. The TEEP is CSS grid.
- Reworking the RIG Suite app.

## 4. Design system

Use the tokens already in `app/globals.css` (`--background`, `--panel`, `--line`, `--accent`, `--accent-soft`, `--muted`, `--surface`, light and `[data-theme="dark"]`). Add:

| Token | Light | Dark | Use |
|---|---|---|---|
| `--line-soft` | `#e9eeea` | `#1f2a24` | row dividers, inactive tracks |
| `--line-strong` | `#b5c0b9` | `#4a5c51` | unchecked checkbox ring |
| `--text-2` | `#3d4a42` | `#c9d6ce` | secondary body text |
| `--btn-bg` / `--btn-fg` | `#0f6d53` / `#fff` | `#39a67f` / `#06140f` | primary buttons (white on `#39a67f` fails contrast) |
| `--lane-edu` / `-soft` | `#2563a8` / `#dbe8f7` | `#7fb0ea` / `#1a2a3d` | TEEP Education lane |
| `--lane-career` / `-soft` | `#9a4f00` / `#fbe9d5` | `#e8a65a` / `#3a2a14` | TEEP Career lane |
| `--lane-tap` / `-soft` | `#6b4fa8` / `#ebe4f7` | `#b9a2ea` / `#2b2440` | TEEP TAP and admin lane |
| `--lane-money` / `-soft` | `#9b2c55` / `#f7dfe8` | `#ec8fb2` / `#3d1f2b` | TEEP Money and benefits lane |
| `--on-lane` | `#fff` | `#0b120e` | text on a filled TEEP bar |

The mockup's files hold the exact values; treat it as the reference when a value is not listed here.

**Rules that fix Peter's complaints (enforce them everywhere):**

- Navigation is drawn as navigation: text plus icon, an active state of `--accent-soft` background and `--accent` text. Never `.btn`.
- Solid green (`--btn-bg`) is reserved for the one action the screen wants you to take. At most one per card.
- A card is either a link (whole card clickable, with an arrow) or not clickable at all. No mixed cards.
- No section label appears inside a nav, and no page header repeats a nav name as a kicker.
- One disclosure control per row: a row that expands does not also navigate.

**Components:** add `@base-ui-components/react` (Base UI, now shadcn/ui's default) for Dialog, Drawer (bottom sheet), Popover and Menu only. Do not add `vaul` (unmaintained since Dec 2024). Keep `lucide-react`. Nothing else new without a reason written in the commit.

## 5. Requirements by phase

Every phase ends at a **gate**: Brandon walks it on a Vercel preview, on desktop and on his phone, before it merges. Each user-facing phase adds a `{draft}` entry to `WHATSNEW.md` per `CLAUDE.md`.

### Phase 0: Foundations

- **0.1 One nav config.** New `lib/nav.ts` exporting the workspace nav (id, label, href, icon, group, `matches(pathname)`, admin-only flag) and the AI Tools sub-list. The desktop sidebar, phone tab bar and phone More sheet all render from it. Unit test: every tool in `lib/tools/registry.ts` that is not gated off is reachable from the nav config, and every nav href resolves to a real route.
- **0.2 Tokens** from section 4 added to `globals.css`, light and dark.
- **0.3 Base UI** installed; one shared `Sheet` component (bottom sheet on phone) built on its Drawer.

Acceptance: `npm run check` passes; no visible change yet.

### Phase 1: App shell

- **1.1 Desktop sidebar** (fixed, 248px, scrolls on short screens so Sign out never falls off; RIG Suite hit this exact bug):
  - Logo and MILVECTOR AI wordmark.
  - **Home**
  - **AI Tools** group: sparkle icon in `--accent`, a count pill, a chevron. Expands to MOS Translator, Master Resume Builder, Targeted Resume Builder, Job Description Decoder, LinkedIn Profile Builder, Interview Strategist, then "All N tools" (links to `/app/tools`). The open or closed state persists in `localStorage`. (Changed 2026-12-08, first fix of the AI Tools rework: the row is two controls. The label opens `/app/tools` and opens the list; the chevron only opens or closes the list.)
  - **My Plan** (label change only; the route stays `/app/timeline`).
  - **My Files** (active for `/app/documents` and `/app/library`).
  - Divider, then **Community** (unread badge) and **Knowledge Base**.
  - Under the logo (changed at the Phase 1 gate, 2026-12-08): a theme icon button beside the wordmark, then the profile row (name, "Profile and settings") with a Sign out icon button beside it.
  - Footer: What's New, Support, Donate, Admin (admins only). No RIG credit in the sidebar.
- **1.2 Phone:**
  - A slim sticky top bar: logo, theme toggle icon button (44px target), avatar linking to Profile.
  - A fixed bottom tab bar: **Home · AI Tools · Plan · Files · More**. The AI Tools icon is the sparkle in `--accent`. It respects `env(safe-area-inset-bottom)`.
  - **More** opens the shared Sheet with Community, Knowledge Base, Pay Calculator, What's New, Support, Donate, Profile, Admin (admins only), the theme toggle and Sign out.
  - Content gets bottom padding so nothing hides behind the tab bar.
- **1.3 Remove:** the desktop header panel, the nav panel, the phone four-link segmented row and the drawer (`app-nav.tsx`, `mobile-app-nav.tsx` and the header block in `app/app/layout.tsx`). The announcement bar stays, at the top of the content column.
- **1.4 Page headers:** replace `page-hero-dark` on every workspace page (Home, Tools, Timeline, Documents, Library, Knowledge Base, Message Board, Feedback, Donate, Profile, What's New, Admin, and each tool page) with a plain header: title plus one line. The glow is allowed once per screen (see section 2, item 3).
- **1.5 Watermark:** keep `.site-watermark` behind workspace content in both themes.

Acceptance:

- At 390px wide, no page scrolls sideways and every nav destination is reachable within two taps.
- Desktop and phone list the same destinations (enforced by 0.1).
- Lighthouse accessibility is 95 or higher on Home, Tools and My Plan. This closes an open item from the July UX overhaul.
- Keyboard: every control is reachable, and `aria-current="page"` and `aria-expanded` are correct.
- Both themes pass 4.5:1 for text.

### Phase 2: Positioning (Drew's fix)

- **2.1 Migration `0047_career_stage.sql`:**
  - `profiles.separation_type text check (separation_type in ('retire','separate','unsure'))`, nullable.
  - `profiles.career_stage text check (career_stage in ('serving','within_2_years','within_1_year','out'))`, nullable (decided 2026-12-08; the onboarding answer had nowhere to go). The EAS date wins when both exist.
  - Component: **no new column.** `profiles.service_component` (migration 0010) already holds it; the app adds the value `ACTIVE_RESERVE`. Profile no longer saves `ACTIVE` by default, so an unset component stays unset (4.6 depends on it). Rows saved before this may hold a default `ACTIVE` the member never chose.
  - Alter the `transition_tasks.phase_month` check to allow `36`, the "While you serve" stage.
  - `content_signoff` table for the section 9 switches (`terms`, `while_you_serve`), with who, when, version and `counsel_reviewed`.
- **2.2 Onboarding** (`welcome-flow.tsx`):
  - Step 1 becomes "Where are you in your career?" with four answers: 3+ years out / 1 to 2 years / under 12 months / already out.
  - Step 2 asks "Are you retiring or separating?" (retiring / separating at EAS / not sure yet). The EAS date becomes optional on the same step.
  - The existing service step gains Component (Active / Reserve / Active Reserve). Rank stays free text; `lib/eval-schedule.ts` normalizes it through the aliases in `data/eval-annual-dates.json`.
  - Existing members are never re-onboarded; Profile gains the same fields.
- **2.3 Public landing** (`app/page.tsx`), from the mockup:
  - Keep the glow, dot grid and gradient text.
  - Headline: "Start now. Your record builds your resume *while you serve.*"
  - Subhead: "Upload each FITREP or EVAL when it closes, and MilVector keeps a civilian resume and a dated plan ready, from your first FITREP to your last day in uniform."
  - The "wherever you are, there's a next step" career line (While you serve; 24 to 12 months out; Final year; After you're out).
  - Three cards: 3+ years out / Within 2 years / Getting out soon.
  - Update `pageMetadata` to match.
- **2.4 Public nav** (`components/primary-nav.tsx`): Why MilVector, AI Tools, Pay Calculator, Knowledge Base, Community, then the theme toggle, Sign in and "Create free account". This cuts the nav from 8 links to 5; Library, Support and Donate move to the footer.
- **2.5 Footer** (`app/layout.tsx`), from the mockup:
  - **Columns:** Brand ("Built for a whole career"); Explore; Support (Donate, Give feedback, Privacy Policy, Terms of Use); Built by (RIG mark, "Russell Innovation Group" linked, "Built by Marines, for service members.").
  - **Bottom line 1:** "© {year} Russell Innovation Group LLC. All rights reserved. MilVector AI is a product of Russell Innovation Group LLC."
  - **Bottom line 2:** "MilVector AI is not affiliated with or endorsed by the Department of Defense, the Department of the Navy, the U.S. Marine Corps, or any other branch. AI-generated content can be wrong; check it before you rely on it."
  - Footer text must pass contrast (the live bottom bar is 22% white).
  - The workspace shows neither the full footer nor a sidebar credit; the RIG watermark stays behind its content.
- **2.6 Terms of Use page** at `/terms`. Claude drafts it. It goes live, and the footer link appears, only through the sign-off process in section 9. It should cover: no affiliation with DoD, AI output may be wrong, the member owns their uploads and can delete them (account deletion already exists), no CUI or classified material in uploads, acceptable use, and limitation of liability.

### Phase 3: Home

Rebuild `app/app/page.tsx` to the mockup. Top to bottom:

1. **Greeting:** date, "Good morning, {first name}." and one line built from the stage ("You're 3 years and 6 months from your EAS. Right now the job is simple: add each report when it closes...").
2. **Career line:** six stages (While you serve, 24 months out, 12 months out, 6 months out, Final approach, EAS), with real month/year labels computed from EAS and "You are here". With no EAS date, it shows stages without dates and a link to set the date.
3. **AI tools for where you are:** three link cards, each with an icon, the tool name and a reason line naming a plan item ("For 'Pick a career field,' due Jan 2027"). Picks come from a deterministic table in `lib/tools/picks.ts` keyed by stage, upcoming incomplete tasks with `tool_link`, and `separation_type`:
   - **Retirement-only tools** (Pay Calculator, SBP Advisor, Retirement Invitation) appear only when `separation_type = 'retire'`.
   - **Gated tools** respect `lib/tools/preview.ts`.
   - Unit tests cover each stage.
4. **Do this next:** the glow card. Extends `lib/next-step.ts`. The FITREP prompt reads "Add your latest FITREP. The last one on file closed in {month year}. If another has closed since, for any reason, upload it..." with "Upload FITREP" and "Nothing new yet" (snoozes the prompt 30 days). It never claims to know that an occasion report exists. Time-critical deadline steps keep priority, as today.
5. **Coming up on your plan:** the next three dated incomplete tasks, with checkboxes that use `/api/transition-tasks`, and "See the whole plan".
6. **Right column:** "Your record so far" (counts that exist today) and "From the community" (latest two board threads).

Remove the "My Progress" stat wall from Home and the duplicate four-step pipeline from Tools. The new-user branch keeps its own simpler layout, in the same shell.

**As built (2026-12-08):**
- Until Phase 4 stores each report's period end, the FITREP prompt says "The last one you added was uploaded in {month year}" and asks; it shows once the newest upload is 90 days old. It says "upload it so your next master resume includes it", because the resume does not rebuild on its own.
- "Nothing new yet" sets a 30-day cookie (`mv-fitrep-snooze`), so the snooze is per device.
- The greeting and date render in the member's browser, for the right time zone.
- Community lines show the reply count and last activity, not rank and MOS (the board does not store them).
- A member who said "separate" never gets the SBP deadline step, matching the retirement-only rule for tools.
- On the phone the order is greeting, career line, Do this next, Coming up, then the tool picks and the right column, so the one action stays above the fold.
- `components/dashboard/PhaseObjectives.tsx`, `MissionStatus.tsx` and `ReadinessScore.tsx` were removed with the old Home.

### Phase 4: My Plan as a TEEP

- **4.1 Data:**
  - Migration `0048_plan_teep.sql`: `transition_tasks.window_days int` (nullable; null renders as a milestone diamond, a value renders as a bar of that length ending at the task date).
  - Map `category` to five lanes: Service record (new), Education (new category), Career = Employment, TAP and admin = Administrative, Money and benefits = Financial + VABenefits + Post-Retirement.
  - Dates: task date = EAS minus `days_before_event`.
  - `lib/timeline.ts`: more than 730 days out is stage 36 "While you serve"; 541 to 730 days is 24 months; the rest is unchanged. Update `PHASE_LABEL`, `TIMELINE_MARKERS` and their tests.
- **4.2 "While you serve" content:** new tasks in `data/milvector_transition_tasks.json` and the DB. The candidates from the mockup are:
  - Upload each FITREP/EVAL when it closes
  - Pick a career field (MOS Translator)
  - Credentialing through COOL
  - A Tuition Assistance class
  - LinkedIn profile
  - Master resume
  - Part-time degree progress

  Every task cites its source in `knowledge_article`. No unsourced regulatory claims. **It goes live only through the sign-off process in section 9.**
- **4.3 Desktop TEEP** (`components/plan/PlanTeep.tsx`, CSS grid, no chart library):
  - A dark glow header with days to EAS, done count, and due in 90 days.
  - Lane filter chips.
  - A "Whole plan / Next 12 months" switch.
  - A month or quarter axis, a TODAY line and an EAS flag.
  - Bars (filled = to do, soft = done, dashed = expected) and milestone diamonds.
  - Clicking an item opens a detail panel with lane, title, date window, status pill, explanation, the primary tool action and "Mark done".
- **4.4 Phone TEEP:**
  - Defaults to Next 12 months, with single-letter month ticks.
  - Labels hide on short bars in Whole plan.
  - Tapping an item opens the shared Sheet with the same details and actions.
- **4.5 Accessible list view:** a "List" option renders the same data as an ordered list by date. Screen readers get the list, and the TEEP is `aria-hidden` with an equivalent. Both views share one data function.
- **4.6 Service record lane:**
  - Migration adds `documents.period_end date` (nullable). It is filled at upload: parse the report's "to" date from the extracted text, and the member confirms or edits it on the upload screen.
  - The lane shows each report on file as a done bar.
  - A **gap bar** runs from the latest `period_end` to today ("Anything since?") and links to upload.
  - **Annual expected bar: unblocked for the Marine Corps (2026-12-08).** The source is `data/eval-annual-dates.json`, transcribed from Appendix A, Annual Fitness Report Schedule (AN and AR Reports), version 20241204, as amended by MARADMIN 634/23 and 575/24. The PDF is kept at `docs/sources/USMC_FITREP_Appendix_A_Annual_Schedule_20241204.pdf`.
    - Build `lib/eval-schedule.ts`: given rank text and component, return the month(s) the annual reporting period ends. The period ends on the last day of that month.
    - Active Component 2ndLt and 1stLt are semiannual, so they get two expected bars a year.
    - Unknown rank or component: no expected bar, and a prompt to set them in Profile. Never guess.
    - Unit test every row of the table against the PDF, including the N/A cells.
    - Copy shows the source in the detail panel ("Annual date for SSgt, Active Component: last day of September. Source: PES Appendix A, Dec 2024").
  - **Annual dates change by MARADMIN** (two amendments since Dec 2023). The data file carries its source version, and the Knowledge Base page about evaluations says which version MilVector uses.
  - **Navy EVALs and FITREPs** are not in this table. Sailors get the gap bar only until a sourced Navy table is added the same way.
  - Grades without FITREPs (Cpl and below in the Marine Corps) see the lane as "records you've added", with no expected bar.

**As built (2026-12-08):**
- **Navy is in.** `data/eval-annual-dates-navy.json` is transcribed from BUPERSINST 1610.10H CH-4 (22 Oct 2026), Table 1 through 31 Dec 2026 and Table 1A from 1 Jan 2027, with all three PDFs in `docs/sources/`. The navywriter.com chart missed Table 1A: O-5 moves from April to June and O-6 from July to March in 2027. CH-3 cancels the annual report for E-9, CWO5 and LDO O-6 from 1 Oct 2026. E-9 and CWO5 get no expected bar; O-6 shows one with a note for LDOs; E-8 shows September 15 with a note that CMDCS report November 15. Officer periods end on the last day of the month, CHIEFEVALs and EVALs on the 15th. The calendar covers ACDU, TAR and INACT Reserve.
- **Window bars start at the task date** and run forward `window_days`, not end at it. The BDD claim (mv-0014) is a 90-day bar from 180 to 90 days before EAS; SkillBridge (mv-0061) is 180 days. The anchor `START` was added for the new items.
- **"While you serve" items are dated from the plan start,** the later of the day the member joined and the day the content was signed off, not from EAS. They show to members more than 730 days out at plan start or with no EAS date. They live in `data/while-you-serve-tasks.json` (not the main tasks file) so they carry their own sign-off version, and cite sources in a `sources` list shown in the detail panel rather than in `knowledge_article`.
- **The data had no Education category;** it is new with these items. "VA Benefits" is spelled with a space.
- **Accessibility:** the TEEP is not `aria-hidden`. Every bar and diamond is a button with a full label (title, dates, status), and the List view is offered beside it.
- **Same-day diamonds in one lane merge into one** that opens a checklist, because up to ten admin tasks share a date.
- **Admins always see "While you serve" as a preview,** dated from today, tagged "Admin preview: not live yet", until sign-off.
- **Period end:** parsed from the extracted text when a FITREP or EVAL is read (USMC YYYYMMDD, Navy YYMMMDD and common formats). The member confirms or edits it on My Documents. A report with no period end shows as a diamond at its upload date marked "(date?)".
- **Detail panel** also shows the task's existing guidance note and knowledge article, carried over from the old task drawer. `TimelinePhaseBoard`, `TaskCard`, `TaskDrawer` and `task-linking.ts` were removed.

### Phase 4 follow-up: plan dates review (tabled 2026-12-08, after the UI/UX work)

Brandon found plan items in the wrong place in time. Known causes:

- **"While you serve" items ignore EAS.** They are dated from the plan start, so for anyone near EAS (including the admin preview) COOL, Tuition Assistance and the degree land after EAS, when they can no longer be used. Rule to add: an in-service item must end before EAS; one that cannot fit is not shown.
- **The degree is not tied to Tuition Assistance.** It is part time because the member is on active duty and using TA, so its bar should run alongside the TA item, not start on its own clock.
- **No order between tasks.** Dates come from two anchors (plan start for "While you serve", days before EAS for the rest), and nothing says one task must come before another. LinkedIn, the master resume and a targeted resume must all land before "Get hired for civilian position", and today they can fall after it.

Plan: walk all tasks with Brandon, add a "comes after" list to each task, and test that no task is dated before one it depends on, and that no in-service task ends after EAS.

**Picked up 2026-12-12 as the plan project** (before the Appendix J tool and hardening), together with the MMSR timeline mirror (the seven MMSR planning guides in `docs/sources`, version 2.1, September 2025) and a fix to the AI tool picks. Found while scoping it:

- **Wrong picks:** an admin sees the "While you serve" items as a preview, dated from the plan start, so a member 45 days from EAS was offered MOS Translator, Master Resume and LinkedIn (the LinkedIn item dated after EAS). Same root cause as the first bullet above.
- **Tool use checks off its plan item (Option B, Brandon 2026-12-12):** when a member has already done an item's work in a tool (for example, a master resume on file), the plan checks that item off, with an Undo, instead of only leaving the tool out of the picks.
- **`anchor_event` is ignored:** 52 tasks are anchored to `TERMINAL` (terminal leave start) or `CEREMONY`, but every date is counted back from EAS. Three tasks (mv-0106, mv-0107, mv-0108) have no day count at all.
- **The retirement request rule changed:** the plan says "Submit Appendix J (14 mos from EAS)", the 2013 window (14 to 4 months). Interim guidance (MARADMIN 326/23 for enlisted) moved it to no more than 18 and no less than 6 months before the requested date; the MMSR guide says submit at the 12-month mark. Verify the message text before changing the plan or building the Appendix J tool, whose form still says "at least 4 months of lead time".
- **The guides start the career work earlier:** master resume and LinkedIn begin at 18 months and are done by 12; the plan has them at 9 months.
- **Do not copy the guides' slips:** "DA Form 93" (an Army form), eBenefits (moved to VA.gov), and "Next review: March 2026" has passed.

**Decided 2026-12-12:**

1. **Curated mirror.** Every dated action in the guides becomes a plan item, or moves an existing item to the guide's window; how-to lines become steps inside an item (`supporting_tasks`); pure advice is left out. Marines retiring get it; everyone else keeps today's plan. Brandon signs off the list in `docs/content-review/mmsr-mirror.md`, where each row also names what the item comes after (this is the task walk).
2. **Anchors come from the profile, which already holds them** (`terminal_leave_start`, `ptad_start`, `retirement_ceremony_date`, migration 0024). `TERMINAL` items count back from the earlier of PTAD and terminal leave start (the day the member stops working), `CEREMONY` items from the ceremony date, and each falls back to EAS when the date is not set.
3. **Auto-check (Option B) for:** a master resume on file, a saved LinkedIn profile, a MOS Translator run, a published Digital Business Card, and a published retirement invitation. Not for the VA Navigator, SBP Advisor, Interview Strategist or Retirement Pay Calculator, whose use is not the task itself.

**Build order:** P1 is code only, with no content change: honor the anchors, keep in-service items before EAS, make the picks follow the member's stage, auto-check with Undo, and a "comes after" field with tests. Gate. P2 is the content: the review sheet, Brandon's sign-off, then the data. Gate.

**As built (2026-12-12):** P1 merged as PR #20 (main 0b2a2b8; migration 0052). P2 follows the signed-off sheet docs/content-review/mmsr-mirror.md: Brandon's decisions D1 to D5 (request opens at 18 months and closes at 12; retiree-only items hidden from separating members; Navy left as a gap; OBI at 6 months and the DD-214 on the day terminal leave starts; the duplicate mv-0086 hidden). The rule is MARADMIN 175/24, not 326/23 as first noted. New fields `retire_only` and `hidden` in the curated data; six new items need migration 0053.

### Phase 5: Questionnaire and reminders (Peter's idea)

- **5.1 "What have you already done?"** A short checklist at the end of onboarding, and anytime from My Plan. It pre-checks tasks through a deterministic mapping, and My Plan says "{n} items were checked off from your sign-up answers. Change".
- **5.2 Email reminders,** opt-in, off by default:
  - The existing daily Vercel cron sends a digest when a task enters its window, plus one gentle "anything new on file?" note no more than every 90 days for members with a FITREP gap.
  - It never sends calendar nags for evaluations.
  - Uses Resend, with an unsubscribe link and a Profile setting.
  - Migration adds `profiles.reminders_opt_in boolean default false` and `profiles.reminders_last_sent_at`.

**As built (2026-12-08):**
- **The checklist** has 11 answers, each mapped to fixed plan items in `lib/already-done.ts` (tested against the task data). Members 3 or more years out don't get it, and members separating don't see the two retirement-only answers (Appendix J, Survivor Benefit Plan). In sign-up it is the last step, with "Skip for now". On My Plan it opens from a line under the header, which reads "{n} items were checked off from your sign-up answers. Change" once any are.
- **A yes never overrides a hand check, and a no only undoes what the checklist checked.** Migration `0049` adds `transition_task_completions.source` to tell them apart. Before 0049 runs, a yes still checks items off, but a no changes nothing.
- **The setting is a frequency, not on/off:** `profiles.reminder_frequency` (`off` default, `monthly`, `weekly`), plus `reminders_last_sent_at`, `reminders_fitrep_note_at`, a `reminders_token` for the unsubscribe link, and a `reminder_sent_items` table so no article or link repeats. It lives in Profile under "Reminder emails".
- **Its own daily job** (`/api/cron/reminders`, 13:00 UTC) rather than the retention cron. Each email: plan items that opened since the last email and aren't done; up to three Knowledge Base articles and Library links that fit the lanes active in the next 90 days, articles first; and, at most every 90 days for members still serving, one line asking if a report closed. A period with no new item and no unsent article sends nothing (Brandon, 2026-12-08), and the member stays due.
- **Unsubscribe** works without signing in (`/api/reminders/unsubscribe?token=`), with one-click unsubscribe headers for mail apps, and lands on `/reminders/off`.
- **Knowledge Base articles got their own links** (`#article-<id>`), which open the article, so an email can point at one.
- **Library content is `library_links`** (title, category, url); uploaded Library documents are not sent.
- **Emails only ever carry live content.** Admins get the same email as members, without the "While you serve" preview.

### Phase 6: Hardening

- A real-device walk on iPhone and Android: upload flow, onboarding, TEEP sheet, More sheet.
- Lighthouse a11y of 95 or higher on every workspace page; dark mode contrast sweep.
- ~~Optional: a command palette (Ctrl+K "jump to a tool"), using the RIG Suite `CommandPalette.tsx` pattern.~~ Skipped 2026-12-13 (Brandon): phone first, and the sidebar already lists every tool.

**Phase 6 as built (2026-12-13, branch phase6-hardening).** Brandon widened the sweep to the public pages too, with admin pages scanned. Method: axe (WCAG 2.1 A and AA plus best practice, the engine behind Lighthouse's accessibility score) on 41 pages in light and dark at 390 and 1440, the open More sheet, public menu drawer and chat menu, then Lighthouse accessibility on every page, phone and desktop.

- Found and fixed, each as a class, with a guard in `lib/a11y-rules.test.ts`:
  - Every green button and hand-made green fill in dark mode was white on #39a67f (3.02:1). `.btn-primary`, the chat send button and seven Tailwind fills now use `--btn-bg`, `--btn-fg` and a new `--btn-bg-hover`. A test checks every theme text pair against 4.5:1.
  - Content outside a landmark: the announcement bar and top banner are labeled sections, the workspace sidebar is an aside, and the landing page hero is inside its main.
  - Asides nested in a page's main became divs or labeled sections; only the sidebar uses `<aside>`.
  - The public menu drawer was aria-hidden but its links could take focus: now inert when closed.
  - Logo images beside the brand name have an empty alt.
  - Chat pages on a phone had no h1 (the header is hidden there): the top bar title is the h1.
  - Plan bars: names start with the words printed on the bar, and no bar is narrower than 24px (`MIN_BAR_PX`, inside the no-overlap layout).
  - Smaller: the phone avatar's name, the upload drop zone's name, the calculator result panel takes focus, the Community empty state heading level.
  - No 404 page of our own: `app/not-found.tsx`.
- Real bug found on the way: in the workspace on a phone, the calculator's income bar sat behind the tab bar. It now sits above it (`.calc-income-bar`).
- Dependencies: node-forge 1.4.4 (low advisory, Apple Wallet signing) and the non-breaking dev tooling fixes; `npm audit --omit=dev` is clean. Left: `xlsx` (dev only, reads our own spreadsheet in `scripts/build-transition-data.mjs`; SheetJS no longer publishes fixes to npm).
- Result: axe 0 violations on every page, state, theme and width; Lighthouse accessibility 100 on every page phone and desktop (the 404 page is checked by axe, since Lighthouse will not score a 404 response).

**Real-device walk (Brandon, iPhone and Android):**
1. Sign in, open Home, then the More sheet: it opens from the bottom, closes with the X and by swiping down, and nothing behind it scrolls.
2. My Files: upload a PDF from the phone's files and a photo of a page from the camera. Both land in the list.
3. My Plan: switch the time span, tap a short bar and a diamond; the panel opens for each.
4. AI Tools: open a chat, type a reply with the keyboard up. The reply box stays above the keyboard, and the page does not jump.
5. Pay Calculator in the workspace: the income bar sits above the tab bar.
6. Turn on dark mode: every green button reads clearly.
7. Signed out on the public site: open the menu, tap a link; then Create free account through to the welcome steps (onboarding).

## 6. Data and migrations summary

| Migration | Change |
|---|---|
| `0047_career_stage.sql` | `profiles.career_stage`, `profiles.separation_type`; `transition_tasks.phase_month` allows 36; `content_signoff` |
| `0048_plan_teep.sql` | `transition_tasks.window_days`; new categories Education and Service record; `documents.period_end` |
| `0049_reminders.sql` | `profiles.reminders_opt_in`, `profiles.reminders_last_sent_at` |

Brandon runs migrations himself. Every feature that needs one degrades harmlessly before it runs (the pattern `touch_last_seen` already uses), and its What's New draft says "publish only after the migration has run".

## 7. Engineering rules for this repo

- Follow `CLAUDE.md` (What's New drafts) and `AGENTS.md`.
- Work on a branch (`shell-redesign`) with Vercel previews. A push to `main` is a live deploy; merge only after Brandon's gate.
- Stage files by name. Never `git add -A`. The `docs/` folder has untracked personal files.
- Run vitest from PowerShell on `D:\`.
- Use `127.0.0.1`, not `localhost`, for local services (about 2s IPv6 penalty on this machine).
- No em or en dashes anywhere: copy, docs, commits, comments.
- Never loosen a test to make it pass. A failing check is a finding.
- Fix every bug as a class. Before ending a phase, search for siblings of anything you fixed.

## 8. Open questions for Brandon

1. ~~Annual FITREP end dates by grade~~ Answered 2026-12-08: PES Appendix A (20241204), now in `data/eval-annual-dates.json`. Navy is in scope now, verified against BUPERSINST 1610.10H CH-4 (see Phase 4 as built).
2. ~~Terms of Use counsel review~~ Answered 2026-12-08: yes, counsel reviews before it goes live. The admin switch requires confirming counsel review.
3. ~~Trade name~~ Answered 2026-12-08: not registered. Footer says "MilVector AI is a product of Russell Innovation Group LLC."
4. ~~Veteran-owned~~ Answered 2026-12-08: yes. Brandon is on terminal leave until 2027-01-31, so the footer line "A veteran-owned business." appears automatically from 2027-02-01. SDVOSB certification to follow; update the line when certified.
5. ~~"While you serve" task list~~ Answered 2026-12-08: all seven approved. Wording and sources are in `docs/content-review/while-you-serve.md` for sign-off.
6. ~~Email reminders~~ Answered 2026-12-08: the member chooses Off (default), Monthly or Weekly in Profile. The email carries plan items that opened since the last one plus MilVector Knowledge Base articles and Library links that fit the member's stage. Outside news is a later phase with its own sourcing and sign-off. The "anything new on file?" note is one line inside that email, at most every 90 days, never its own email.

## 9. How Brandon signs off on content

Some content is a factual or legal claim made under the RIG name: the "While you serve" plan items (4.2) and the Terms of Use (2.6). Code can be checked by tests; this content can only be checked by Brandon. It works the same way as What's New drafts already do:

1. **Draft with sources.** Claude writes the content plus a review sheet in `docs/content-review/` (`while-you-serve.md`, `terms-of-use.md`).
   - Plan items get one row each: title, the plan text a member will see, when it appears, the tool it links to, and the source behind every factual claim (with a link).
   - Terms of Use gets the full text, with a note beside each section on what it protects against.
2. **Ship it hidden.** The content is built and deployed, but only admins can see it. That uses the same pattern as the chat tool switches on the admin portal (`/app/admin`). Brandon sees it in place, on the real site, on his phone, exactly as a member would.
3. **Review.** Brandon reads the sheet and the live page, and replies in chat or edits the sheet directly. Each item gets keep, cut or a change. Claude makes the changes and redeploys, still hidden.
4. **Sign off by flipping the switch.** When it's right, Brandon turns the switch on in the admin portal. That is the sign-off. The portal records who turned it on and when, and Claude adds a line to the log below.

| Content | Version | Signed off by | Date | Counsel reviewed |
|---|---|---|---|---|
| While you serve plan items | | | | n/a |
| Terms of Use | | | | |

## 10. Success measures

These are hypotheses to watch, not targets. They are defined with Brandon after launch, per the customer-defined metrics doctrine.

- Members more than 24 months out sign up and return. Drew-type members exist in the data, and `last_seen_at` shows repeat visits.
- Tool runs per active member hold or rise after AI Tools moves up in the nav.
- No new "I couldn't find X" feedback tickets about navigation.
