# MilVector AI: AI Tools Rework (PRD)

Owner: Brandon Russell. Drafted 2026-12-08. Branch: `ai-tools-rework` for Phase 0; each later phase starts on a fresh branch off main.

**Status (2026-12-08):** Phase 0 done on `ai-tools-rework` (sidebar fix, audit, phone chat fixes), not yet merged. Design direction decided from the mockup canvas (https://claude.ai/artifact/11fk711PcYWgTkCg32yLwU, row B). Section 8 answered the same day. Next: Brandon walks the Phase 0 gate (PR #7), then Phase 1.

Read with: `docs/AI_TOOLS_AUDIT.md` (what is wrong today), `docs/SHELL_REDESIGN_PRD.md` sections 2, 4 and 7 (shell rules), `docs/CHAT_TOOLS_PLAN.md` (decisions D1 to D20, which still hold unless section 2 below changes them).

## 1. Why

AI tools are MilVector's draw, and the Targeted Resume Builder is the premier tool. Today they do not fit the new shell (`docs/AI_TOOLS_AUDIT.md`): two layouts per tool chosen by an admin switch, a chat box that scrolls inside a scrolling page and traps the member on a phone, the same posting pasted three times, history kept on one device, no link back to My Plan, and an AI Tools page that is a catalog of eleven green buttons.

Members do most of their work on the phone once they are set up. The tools must feel like a 2027 app there first, and on desktop second.

## 2. Decisions (2026-12-08, do not reopen)

1. **A guided conversation is the one layout for AI tools** (mockup direction B). One input box; results arrive as cards inside the conversation; actions are buttons on the cards.
2. **The resume opens on the right on desktop.** The conversation starts as a centered column. When the build begins, the conversation narrows smoothly to the left and the document panel opens on the right. The panel has tabs: Resume, Fit, Posting, Files.
3. **On a phone, the resume opens full screen** from its card or from the status bar, with the same tabs, a pinned Download, and "Conversation" to go back.
4. **A status bar under the top bar** on phone shows where the work stands ("Resume ready · 13 of 13 checked · Open") so the download is never ten swipes up.
5. **One scroll region per phone screen.** The conversation is the page; nothing scrolls inside it.
6. **Inside a tool on a phone the bottom tabs step aside** for the reply box. Back and an all-tools button stay in the top bar, so getting around stays obvious.
7. **Line checks:** on a phone, full-screen cards you swipe (right correct, left fix) or tap. On desktop, the card sits in the conversation and the line is highlighted in the resume. D14 (one line at a time) and D15 (the real lock) stand.
8. **A job is the anchor, underneath.** Members see conversations; each conversation about a job is tied to that job, including jobs already applied for. The posting and resume carry from the JD Decoder to the Targeted Resume Builder to the Interview Strategist without pasting again.
9. **History moves to the member's account** so it shows on any device. Until the migration runs, the browser copy keeps working (section 6).
10. **The AI Tools page is a starting point:** one input ("Paste a job link, a posting or your MOS"), "Pick up where you left off," a few start cards, and all tools in a short list.
11. **Finishing a tool offers to check off its My Plan item**, with Undo (first case: the Targeted Resume Builder and "Submit resume to interested companies").
12. **Interview Strategist gets other voice options** for the spoken mock interview, not only the browser's built-in computer voice (Phase 6).
13. **The chat never changes resume wording** (D8) and steps that must not be skipped stay buttons, never typed commands.

## 3. Out of scope

- The plan dates review (shell PRD, "Phase 4 follow-up") and the Terms of Use counsel review.
- Shell Phase 6 (hardening) runs after this project, over the new tool pages too.
- New AI capabilities beyond what each tool does today, except the voice options (decision 12).
- Daily run and message limits (D4, D17, D18) are unchanged.

## 4. Design

### Layout

| | Phone (design at 390px first) | Desktop (1200px and up) |
|---|---|---|
| Top bar | Back, conversation title and tool name, all-tools button | Sidebar stays; a thin header names the job and tool |
| Conversation | The page itself; reply box fixed above the safe area, suggestion chips above it | Centered column (about 680px) until a document exists, then a 470px column on the left |
| Document | Full screen over the conversation, tabs at the top, Download pinned at the bottom | Right panel filling the rest, tabs at the top, Download (or the lock) at the right of the tabs |
| Status | Bar under the top bar | Not needed; the panel shows it |
| Bottom tabs | Hidden inside a tool, shown on the AI Tools page | Not used |

Between 768px and 1199px the document panel opens over the conversation as a sheet from the right. (Planned at 1024px; with the 248px sidebar that left the panel about 270px, so Phase 2 moved it to 1200px.)

### Motion

- The compress from centered to left column and the panel opening run about 300ms with the shell's easing, and the conversation keeps its scroll position. The compress is a CSS transition of the column's real width; Motion's layout animation scales text while it runs.
- Cards arriving, line marks and the swipe follow the member's finger. Everything honors `prefers-reduced-motion` (instant changes instead).

### Components

- Base UI (`@base-ui/react`, already installed) for Dialog, Drawer, Tabs, Popover and Menu.
- **Add Motion (`motion`)** for the compress, the panel and the swipe cards. Reason: layout animation and drag gestures done by hand are where phone bugs come from.
- **Not AI Elements.** It is built around the Vercel AI SDK's message types, and MilVector streams through its own routes on the `openai` SDK. Adopting it would mean a second chat stack. We take its patterns (conversation, prompt input, document panel) and build them on Base UI.
- Shell rules from the shell PRD section 4 hold: one solid green action per screen, navigation drawn as navigation, cards either fully clickable or not at all.

## 5. Data

### Migration 0050 (Brandon runs it)

- `jobs`: `id`, `user_id`, `title`, `company`, `link`, `posting_text`, `status` (`considering`, `applied`, `interviewing`, `offer`, `closed`; set from what the member does, see Q3), `applied_on`, timestamps. RLS: own rows only.
- `tool_conversations`: `id`, `user_id`, `tool`, `job_id` (nullable), `title`, `messages` (jsonb, the same shape the browser keeps today), `extra` (jsonb), `updated_at`. RLS: own rows only.
- Built resumes, fit results and transcripts keep living where they do today (`documents`, `resume_artifacts`, `tool_runs`); conversations point at them, nothing moves.

### Before the migration runs

Every phase works without it. The browser copy (`readChat` and the stored chat) stays the source until the tables answer; then the browser copy is uploaded once and the account copy wins. The What's New draft for history says to publish only after 0050 has run.

## 6. Phases and gates

Each phase: tell Brandon in a few lines what will change and what in this plan turned out wrong, build on a fresh branch, check at a true 390px width (a 390px iframe, since headless Edge stops near 500px), then stop at the gate with the Vercel preview link and a short desktop and phone checklist.

### Phase 0: First fixes (done, on `ai-tools-rework`)

- Sidebar: the AI Tools label opens `/app/tools` and opens the list; the chevron only opens or closes it (e33f128).
- Audit (99dfcd7).
- Phone chat: the reply box clears the tab bar; a swipe at the end of the thread moves the page (472e792). What's New draft (3f299a1).

Gate: Brandon walks the preview on his phone (the scroll trap he hit) and merges.

### Phase 1: The conversation layout

- Rebuild `components/chat/chat-shell.tsx` to section 4: the conversation is the page on a phone, a fixed reply box, the tabs stepping aside, the new top bar, a status bar slot, the centered column on desktop.
- All five chat tools take it at once, since they share the shell. Their contents do not change yet.
- The inputs panel above the chat shrinks to a card in the conversation where the tool already supports it (the Targeted Resume summary row is the model).
- Gate: every chat tool at 390px and on desktop; no scroll region inside the page; keyboard reachable; both themes.

### Phase 2: The resume beside the conversation

- The document panel (desktop) and full-screen document view (phone), with Resume, Fit, Posting and Files tabs, for the Targeted Resume Builder.
- The compress transition when the build starts.
- Line checks: highlighted in the resume on desktop; swipe cards on the phone; the lock and its count in the panel.
- As built (Phase 2): one line deck for every width. A swipe or the arrows move between lines; Correct and Wrong stay buttons, because Correct says the line is true today and a flick should never say it. Tapping a highlighted line opens it in the deck. On a phone, Back closes the full-screen resume instead of leaving the tool. On a phone or tablet the resume opens when the member taps (the status bar or the button in the conversation), not on its own when the build lands: it would cover the conversation (Brandon, at the gate).
- Gate: the full Burtch Works flow on both, with a real master and posting.

### Phase 3: History on the account, and jobs

Split into three parts, each with its own gate (Brandon, 2026-12-08): one gate at the end of all of it was too large a walk.

#### Phase 3a: Job intake (no migration)

No run is spent on text that is not the job. Decided 2026-12-08, after a Lever apply link fed the fit and build 699 characters of header and notice. For the Targeted Resume Builder and the JD Decoder, which share the link reader:

- A link that is read and looks off shows what was read (title, company, location, the first lines, its length) with "Yes, this is the job" and "That's not it". Looks off, by plain rules (`lib/jobs/posting-check.ts`): few duty or requirement words, no title, sign-in or cookie wording on a page with no posting data, under 250 words, or a short page with no posting data. A clean read goes straight on, and the result carries a quiet "Not the right job?".
- A link that cannot be read (LinkedIn, a site that refuses tools, a thin page) or "That's not it" offers the next way in, in the conversation: paste the text, or add up to 4 screenshots. Screenshots are shrunk on the phone, read by one image call (`POSTING_IMAGE_MODEL`, else `TOOLS_MODEL`), and not kept. A read is logged with `_intake`: not one of the day's runs, capped at 8 a day.
- The fit and the decode prompts first say whether the text is a job posting. When it is not, the run stops, says what the text is instead, and is given back (logged with `_refunded`, which the daily count skips), up to 3 refunds a day because the AI was still paid for.
- Gate: on a phone, a LinkedIn link and an apply link each end in a fit or decode on the real posting, by paste and by screenshots.

#### Phase 3b: History on the account (migration 0050)

- Migration 0050 and its fallback (section 5). The confirmed posting is what the job record keeps.
- Conversations saved to the account and listed under "Pick up where you left off" and in the sidebar.
- Gate: start on desktop, continue on the phone; Brandon runs 0050 before the gate walk, and the build is checked both before and after it runs.
- As built: `jobs` (one row per job, found again by its link, else title and company, else the posting's text; status "considering"; keeps the posting last confirmed and an `applied_on` for 3c) and `tool_conversations` (the browser's chat as JSON, id made in the browser). Only the MOS, JD and resume chats; VA and SBP never. Kept 90 days after last use: lists filter to 90 days and the daily retention job deletes older rows; members delete sooner from the AI Tools page. Both tables are cleared with the other transition records. The Privacy page says so.
- The browser copy is the working copy. Opening a tool picks the newest of this device's chat and the account's (used in the last 7 days, and not from before New chat was tapped here); a chat this device never sent is sent once; a chat gone from the account is dropped here. `?c=<id>` opens a saved chat. New chat keeps the old one on the account, so it no longer warns. Before 0050 every call answers "not available" and everything works from the browser as before.

#### Phase 3c: One job across the tools

- A conversation about a job ties to it; the JD Decoder's posting and fit and the built resume carry into the Targeted Resume Builder and the Interview Strategist.
- Job status set from what the member does (Q3).
- The My Plan check-off with Undo (decision 11).
- Gate: one job carried from the JD Decoder to a built resume to the Interview Strategist with no pasting.
- As built: a chat's job is the latest decode's or fit's `jobId` (the server keeps it only for the same posting: the same key or the same text, so a decode and a fit on one posting stay one job). The tool shows "Title at Company" with its status under the header; saved chats store `job_id` and the lists show the status. Hand-offs: JD Decoder to the builder by `?jd=<run>&job=<id>` (the job fills title, company, link and posting); a built resume to the Interview Strategist by `?job=<id>&resume=<artifact>` (its current page, filled in; Phase 5 makes it a chat). Status: Considering from a decode or fit; Applied from "Did you apply?" after the Word file is downloaded (with the date, and Undo), which also offers the My Plan check-off of mv-0074 with Undo; Interviewing when Prepare runs on the job. Automatic steps only move forward; the member's taps can go back. A "your jobs" list is Phase 4.

### Phase 4: The AI Tools page

- One input that routes with no AI call (a link or posting goes to the JD Decoder or Targeted Resume, a MOS code to the MOS Translator; the existing `spotPosting` logic), "Pick up where you left off," start cards, all tools grouped by career moment.
- `lib/tools/registry.ts` stays the source; `lib/tools/picks.ts` orders the start cards so Home and the AI Tools page agree.
- Gate: a new member, a member mid-job and a retiring member each see a page that makes sense.

### Phase 5: The other chat tools

- MOS Translator, JD Decoder, VA Rating Navigator and SBP Advisor use the panel where it helps (JD: Posting and Fit; VA: conditions and the combined rating; SBP: the comparison), and the job anchor where it applies.
- VA and SBP keep their privacy rules (D9, D10) unless Q1 changes them.
- Gate: each tool on both.

### Phase 6: The tools without a chat

- Master Resume Builder and LinkedIn Profile Builder move onto the conversation layout; the document panel holds the master resume and the profile sections.
- Interview Strategist moves onto it, takes the job's posting and resume with no pasting, and gets other voice options for the mock interview: free first, paid text-to-speech only if no free voice passes on a phone (Q2).
- Gate: each tool on both, and a spoken mock interview on a real phone.

### Phase 7: Retire the classic pages

- When a tool's chat is open to members and its classic page has nothing the chat lacks, remove the classic page and its `?view=classic` link, one tool at a time. The admin switches (D20) go when the last one is retired.
- Gate: Brandon confirms each retirement.

As built (2026-12-12, branch `ai-tools-phase7`): all eight classic pages retired, one commit per tool, then the switches. Decided with Brandon before coding:

- Master Resume Builder: Legacy Bullets and building from pasted records are dropped. The route builds a master resume from records uploaded to My Files only; old `master_bullets` artifacts still open.
- LinkedIn and Interview: the small extras are dropped (industry tuning, free-typed also-open-to roles, free-text banner tone, editable banner style notes, the Interview Print button).
- MOS, JD, Targeted Resume, VA and SBP had full parity; their pages are now the chat only. `?title`, `?jd`, `?review`, `?job` and `?c` still work on the Targeted Resume page; `?view=classic` is ignored.
- Not in scope: the other three AI tools (Business Card, Retirement Calculator, Retirement Invitation Builder) are forms that do not fit a conversation; they keep their pages unchanged.
- The switches: `lib/chat/access.ts`, the admin Chat access panel and its route are gone, and every chat is open to every member. The `chat_tool_access` table (0044) stays, unused, so no migration is needed.
- Shared pieces the classic pages used and the chats still need moved to `components/tools/paste-check.tsx`; dead components and CSS went with each page.

Then shell Phase 6 (hardening) runs over all of it.

### Phase 8 (added 2026-12-12): Appendix J Request tool, before hardening

A new chat tool that prepares the Marine's Retirement Preapplication Checklist (MCO 1900.16, Appendix J). Order: after the VA 2027 rates and the plan project (pick fix, plan dates review, MMSR timeline mirror), because the MMSR guides in `docs/sources` and the plan's "Submit Appendix J" item (mv-0009) feed it. Decided with Brandon:

- **Source form:** `docs/sources/Appendix_J_Retirement_Form.pdf`, downloaded by Brandon from the USMC Manpower page on 2026-12-12 (current version; it prints "MCO 1900.16, 26 Nov 2013"). Content still goes through the sign-off sheet in `docs/content-review/`.
- **Who sees it:** Marines retiring or transferring to the FMCR only (like the other retirement-only tools).
- **Where it sits:** "Make the big decisions". The Retirement Pay Calculator moves to "Go after a job", with its card line rewritten for the job search (your retired pay sets the salary you negotiate from).
- **What the chat does:** the requested date is the real decision. The chat walks the rules on the form (full years plus one day for a longevity step, at least 4 months of lead time for terminal leave, the 90-day promotion board rule for officers, no extending the date later just to raise pay), explains each acknowledgment in plain words, and flags the ones that apply to this Marine (education payback, a name on a promotion list, no civilian job on PTAD). It writes the reason paragraph in professional language.
- **Links to the calculator:** each candidate date opens the calculator with that date filled in, so the date and its pay effect stay together.
- **Autofill from what MilVector already knows:** rank and name (the form's "SNM Name", for example "GySgt First Last"), the proposed retirement date from the member's EAS, and anything else on the profile. The member can change any of it.
- **No PII:** the tool never asks for, sends or stores the EDIPI. The member types it on the final PDF.
- **Output: the official PDF, still fillable.** Fill `SNM Name`, `MonthYear` (the effective date) and `Reason to request retirement`. Leave `SNM EDIPI`, both date fields and both signature fields empty. Do not flatten the form, so the member can type the EDIPI, edit any filled field, and digitally sign (`Marine Signature` and `CO Signature` are real signature fields, so a CAC signature works in Acrobat). The reason box is multiline and does not scroll (453 by 47 points), so the reason must fit it: the chat keeps it short and checks it fits before the download. Filling needs `pdf-lib` (new dependency).

**As built (2026-12-12, branch `appendix-j`).** Decided at the start of the phase: the Pay Entry Base Date is asked for and used in the browser only (never saved with the chat, sent with a follow-up, or put on the PDF), and the tool goes live for every member at merge, with no admin switch; the content goes through `docs/content-review/appendix-j.md` at the gate.

- **What the plan got wrong.** The window is MARADMIN 175/24 (18 to 6 months), not 326/23. MCO 1900.16 W/CH-3 (28 May 2025, an administrative change only) still says 14 to 4 months, and that retirement is the 1st of a month and an FMCR transfer the last day (7005). So the form's date is the 1st or the last day by kind, and a card more than 14 months out says IPAC may need to route it by letter. The official PDF is AES-256 encrypted (fill and print allowed, changes not), and pdf-lib cannot write an encrypted file, so `public/forms/appendix-j.pdf` is the same form decrypted once, with no other change.
- **Code.** Date rules in `lib/appendix-j/rules.ts` (kind, effective date, window, service through the last active day, pay steps within 24 months, at most 3 dates). The checklist and questions in `lib/appendix-j/checklist.ts`. The PDF fill in `lib/appendix-j/pdf.ts` (name, date and reason only; the reason is wrapped and sized with the form's own font, and refused if it does not fit the box). The reason run at `app/api/tools/appendix-j`. The chat at `components/chat/appendix-j-chat.tsx`, kept in the browser tab only, with Download but no Save to My Files. Its follow-up context (`lib/chat/appendix-j-view.ts`) carries the dates, flags and reason, never the name or PEBD.
- **Calculator.** `/app/tools/retirement-calculator?grade=&date=YYYY-MM&years=&months=` opens on those values (`lib/retirement/calculator-start.ts`). Each date links to the month retired pay starts: for an FMCR transfer, the 1st of the next month.
- **Migration 0054** adds `appendix_j` to the tool_runs check. Before it runs the tool works, but its runs and follow-ups are not logged or counted.

## 7. Engineering rules

As in the shell PRD section 7, plus:

- Never push to main. Brandon merges, or asks. Rebase merges only: no merge commits on a branch, no force-push.
- Stage files by name; never `git add -A`; never stage `next-env.d.ts`.
- Run vitest, `npm run check` and `npm run build` from PowerShell on `D:\`. Use `127.0.0.1`, not `localhost`.
- No em or en dashes anywhere. Never loosen a test. Fix bugs as a class.
- A What's New `{draft}` entry for each user-facing phase.
- Every feature works until its migration runs.

## 8. Open questions for Brandon

1. ~~VA and SBP history~~ Answered 2026-12-08: they stay out of account history (D9, D10 stand). Their chats keep today's privacy rules.
2. ~~Interview voices~~ Answered 2026-12-08: text-to-speech, free if a free voice is good enough. Phase 6 starts with a short test on Brandon's phone, in this order, and takes the first that passes:
   - **The device's own voices, chosen well.** Free, no download. Let the member pick a voice and speed from what their phone or computer offers (many now ship natural "enhanced" voices). Today's page takes the default voice.
   - **A free voice model that runs in the page.** Kokoro (`kokoro-js`, Apache-2.0) or Piper (MIT web builds). Free per use and private (nothing leaves the device), but the member downloads the voice once (tens of MB) and older phones may be slow. Licenses of every bundled piece are checked before shipping.
   - **OpenAI text-to-speech.** Paid per character spoken, through the `openai` SDK already in the app; the fallback if neither free option sounds right on a phone. Cost per mock interview comes with the test.
3. ~~Job statuses~~ Answered 2026-12-08: Considering, Applied, Interviewing, Offer, Closed. Brandon's note: once a member gets a job they are unlikely to update anything again. So nothing depends on the member keeping a status current. MilVector sets it from what they do (a built resume is Considering, "I applied" is one tap on the resume card, starting interview prep is Interviewing), old jobs drop out of "Pick up where you left off" on their own, and the reminder email (shell PRD Phase 5) may ask "Did you get it?" once, never more.
4. ~~Classic pages during the rework~~ Answered 2026-12-08: Phases 1 to 6 change the chat views only; members whose chat is not open keep today's page until Phase 7.

## 9. Success measures

- At 390px, every tool screen has one scroll region and every control is reachable without hunting.
- A member pastes a posting once per job.
- A member who starts on one device picks up on another with nothing lost.
- Time from pasting a posting to downloading a checked resume, measured from `tool_runs`, drops against today.
