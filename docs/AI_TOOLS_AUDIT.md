# AI Tools rework: audit (step 1)

Date: 2026-12-08. Branch `ai-tools-rework`. Read with `docs/SHELL_REDESIGN_PRD.md` sections 2 and 4 (the shell rules this audit checks against).

How this was done: a code walk of `app/app/tools/**`, `components/tools/**`, `components/chat/**`, `lib/tools/registry.ts`, `lib/tools/picks.ts` and the shell CSS, following each flow as a member would. Signed-in pages cannot be screenshotted locally (no test login), so phone findings below are from the CSS and must be confirmed on the Vercel preview at 390px. Findings marked **(bug)** are defects today, not taste.

## What exists

- 11 tools in `toolGroups`, in three groups (Build Your Base, Go After Real Jobs, Make the Big Calls). 7 run AI; the Retirement Pay Calculator, Business Card and Retirement Invitation do not; the Master Resume Builder runs AI but has no chat.
- 5 tools have **two views**: a chat (`components/chat/*-chat.tsx`) and a classic page (`?view=classic`). MOS Translator, JD Decoder, Targeted Resume Builder, VA Rating Navigator, SBP Advisor. The admin always sees the chat; members see it only when the admin opens that tool on the admin portal (`chat_tool_access`, 0044). Master Resume Builder, LinkedIn Profile Builder and Interview Strategist are classic only.
- `picks.ts` already decides "AI tools for where you are" on Home from stage and plan items. The AI Tools page does not use it.

## 1. Navigation

1. **(bug, fixed in e33f128)** The sidebar AI Tools row never opened `/app/tools`. Now two controls.
2. Every chat page offers "Classic view" and every classic page offers "Try the chat view". Two ways to do one job, chosen per tool by an admin switch. A member who opens three tools can land in three different layouts.
3. No way back from a tool to the AI Tools page other than the nav. Fine on desktop (sidebar); on phone the AI Tools tab does it. Not a defect, noted for the mockup.
4. The hub, Home picks and the sidebar's six featured tools each order tools differently (registry groups, stage picks, a fixed list in `lib/nav`).

## 2. Page layout

1. **(shell rule)** The AI Tools page has 11 solid green "Open Tool" buttons. Section 4 allows one solid green per card at most and reserves it for the one action the screen wants. The cards are also mixed: not clickable as a whole, but holding a button.
2. **(shell rule)** Group headings use uppercase kickers ("STEP 1 + 2", "STEP 3", "DECIDE"), and the step numbering no longer matches a career-long product (a Marine three years from EAS is not on "step 3").
3. **(shell rule)** The chat pages do not use `PageHeader`. They render their own head with an uppercase kicker repeating the tool name ("TARGETED RESUME BUILDER") over a sentence-length h1. The VA and SBP gates (`DecisionGate`) do the same. Section 1.4 says title plus one line.
4. Classic pages are long stacks of panels with uppercase kickers as section labels ("STEP 1: YOUR MASTER RESUME", "INPUTS", "OUTPUT", "BATTLE CARD"). Readable, but they look nothing like Home or My Plan.
5. "Recent activity" on the AI Tools page lists the last five runs by tool name with Done or Failed and a time. A run cannot be opened, so it is a log, not a way back to work.
6. "You'll need" checklists on cards are useful (live checks for records, master, profile) but make the page long on a phone: 11 cards, most with three bullets.

## 3. How inputs are gathered

1. Chat tools: an inputs panel above the chat box, then a reply box under the thread. On a phone that is a full form, then a full-height chat box under it: two scroll regions on one screen.
2. The Targeted Resume Builder asks for the master resume, a link or the whole posting, a job title and a company, with a "paste a resume instead" checkbox. All four are needed before anything happens, and the posting box is a large textarea in the middle of the screen.
3. The same posting is pasted again and again: JD Decoder, then Targeted Resume (handed over only via `?jd=<run id>`), then Interview Strategist (no handoff at all; pasted again).
4. Master Resume Builder and LinkedIn Builder save to "Documents" in their copy (`fitrep-bullets/page.tsx` 174, `linkedin-builder/page.tsx` 396 to 499). The shell calls it My Files. A class to sweep, including API messages that reach the member.

## 4. How results, saved work and history come back

1. **(gap)** Chat history lives only in the browser on one device (`readChat` in localStorage). A member who starts on a laptop and opens the phone sees an empty chat. "New chat" clears it after a confirm.
2. Built targeted resumes are saved to My Files, and `?review=<id>` reopens one at its line review, but nothing on the tool page lists them. To find last week's resume for a job, the member goes to My Files.
3. LinkedIn Builder is the only tool with its own "Saved versions" list. Each tool keeps saved work differently: My Files documents, `resume_artifacts`, `tool_runs` output, the LinkedIn table, browser storage.
4. Results inside the chat are long: the fit map, then a build message with three folds, then the line review one line at a time, then the download. Good content; on a phone it is a lot of scrolling inside a box that is itself inside a scrolling page.

## 5. Handoffs

1. **To other tools:** MOS to Targeted (`?title=`), JD to Targeted (`?jd=`), MOS to Master. No handoff into Interview Strategist or LinkedIn. The registry promises "Pick one as your target role and the resume builders aim at it", but "Set as Target Role" only opens the Targeted builder with the title filled; nothing is saved as a target role.
2. **To My Plan: none.** 29 plan items carry a `tool_link`, and Home's picks use them, but finishing the tool never offers to mark the plan item done, and a tool opened from a plan item does not know which item sent it.
3. **To My Files:** outputs land there (resumes, chat transcripts, LinkedIn drafts), but the tool does not say where in My Files or link to the file, except the chat's "Saved to My Files" notice.
4. **From My Files:** the master resume picker links to My Files to upload one; the round trip (upload, come back, pick it) loses the posting the member had typed unless the chat kept it.

## 6. Phone (from CSS; confirm on preview)

1. **(bug)** `.chat-box` on a phone is `calc(var(--chat-vh) - 4.5rem)`, sized for the old 72px menu bar. The new shell has a 56px top bar and a fixed 64px tab bar (120px). When the box scrolls into place, its reply box and Send button sit under the tab bar. Every chat tool has this.
2. Two scroll regions (page and chat thread) on one screen; the inputs panel pushes the chat box below the fold.
3. Inline `!min-h-9` buttons (36px) in chat results are under the 44px target the shell uses elsewhere.

## 7. Sibling checks done

- Old `page-hero-dark`: none left in tool pages.
- `PageHeader`: used by the classic and builder pages; not by any chat page or `DecisionGate`.
- "Documents" in member-facing tool copy: see 3.4.

## What the mockup needs decided first

1. Chat or classic as the one view going forward (see 1.2).
2. Whether history moves from the browser to the account (4.1). It is a schema change, so it would ride on a migration and must work before it runs.
