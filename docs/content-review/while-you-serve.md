# While you serve: review sheet

Content sign-off per docs/SHELL_REDESIGN_PRD.md, section 9. Version: `draft-2026-12-08`.

**Status:** hidden from members. Only the admin account sees these items on My Plan, tagged "Admin preview: not live yet". Members see them once you flip the switch on /app/admin.

**Before sign-off:**

1. Run migration `0048_plan_teep.sql` in Supabase. Without it, the items exist only in the code and never reach anyone's plan.
2. Settle the open item below.
3. Read each item as a member would, then flip "While you serve" live on /app/admin.

The text below is copied from `data/while-you-serve-tasks.json`, which is what the plan renders. `lib/plan.test.ts` fails if migration 0048 and that file drift apart.

## Open items

1. **Navy College Program link (item 5).** `https://www.navycollege.navy.mil/` is not yet verified. Its source label currently reads "NOT YET VERIFIED: Brandon to confirm the link", and members would see that text. Confirm the link or give me the right one, and I'll clean up the label before you sign off.

## Who sees these, and when

Members see these items if their EAS date is more than 24 months away on the day their plan starts, or if they have not set an EAS date. Members closer to EAS than that never see them, because the regular transition tasks already fill their plan.

Each item is dated from the day the member's plan starts, not counted back from EAS. That start is the later of two dates: the day they joined MilVector, or the day you sign this off. A member who is years out needs these now, not counted back from a date far away.

"Day 30, window 180" means the item appears 30 days after the plan starts and stays open as a bar for 180 days. "No window" means a single dated milestone.

## The items

| # | Title (what the member sees) | Lane | Starts | Window | Button |
|---|---|---|---|---|---|
| 1 | Add the reports you already have | Service record | Day 0 | 30 days | Upload records (My Documents) |
| 2 | Pick a career field to aim at | Career | Day 30 | None | Open MOS Translator |
| 3 | Build your master resume | Career | Day 60 | None | Open Master Resume Builder |
| 4 | Earn a credential through COOL | Education | Day 90 | 180 days | Open COOL (cool.osd.mil) |
| 5 | Take a class with Tuition Assistance | Education | Day 120 | 120 days | None (sources only) |
| 6 | Set up your LinkedIn profile | Career | Day 150 | None | Open LinkedIn Profile Builder |
| 7 | Make steady progress on a degree | Education | Day 180 | 540 days | Upload your JST (My Documents) |

### 1. Add the reports you already have

> Upload every FITREP or EVAL you have now. From here on, add each one when it closes. Reports close on your grade's annual date and on occasions like a change of reporting senior, so they don't keep a calendar.

Sources:

- USMC PES Appendix A, Annual Fitness Report Schedule (Dec 2024). File: `docs/sources/USMC_FITREP_Appendix_A_Annual_Schedule_20241204.pdf`
- BUPERSINST 1610.10H, Navy Performance Evaluation System: https://www.mynavyhr.navy.mil/Portals/55/Reference/Instructions/BUPERS/BUPERSINST%201610.10.pdf

### 2. Pick a career field to aim at

> The MOS Translator shows where your experience already fits. Everything else on your plan aims at this choice, and you can change it any time.

No factual claims, so no sources.

### 3. Build your master resume

> Turn the reports you've added into one civilian resume. Built early, it grows with each report instead of being written in a rush at the end.

No factual claims, so no sources.

### 4. Earn a credential through COOL

> Credentialing Opportunities On-Line (COOL) lists civilian credentials that match your MOS or rating. If you're eligible, it can pay for the exam. Check eligibility on COOL and with your education office before you register.

Sources:

- Marine Corps COOL: https://www.cool.osd.mil/usmc/
- MARADMIN, Increasing awareness on Marine Corps COOL: https://www.marines.mil/News/Messages/Messages-Display/Article/4436959/increasing-awareness-on-marine-corps-credentialing-opportunities-online-cool/
- Navy COOL: https://www.cool.osd.mil/usn/

### 5. Take a class with Tuition Assistance

> Tuition Assistance can pay for off-duty college courses while you serve, within limits your service sets. Pick a course that counts toward the field you're aiming at, and start with your education office.

Sources:

- NAVMC 1560.25, Marine Corps Lifelong Learning Program (Tuition Assistance): https://www.marines.mil/Portals/1/Publications/NAVMC%201560.25%20(SECURED).pdf
- MARADMIN 404/25, interim guidance on changes to the Marine Corps Tuition Assistance Program: https://www.marines.mil/News/Messages/Messages-Display/Article/4288107/interim-guidance-to-implement-changes-to-the-marine-corps-tuition-assistance-pr/
- Navy College Program: https://www.navycollege.navy.mil/ (**not yet verified**, see Open items)

The wording "within limits your service sets" is deliberate. TA caps changed in 2025 (MARADMIN 404/25), so the plan names no dollar or credit-hour figure that could go stale.

### 6. Set up your LinkedIn profile

> Build it from your master resume. Connections take years to grow, so start early.

No factual claims, so no sources.

### 7. Make steady progress on a degree

> One or two classes a term adds up. Your Joint Services Transcript (JST) shows the college credit the American Council on Education recommends for your military training, so start there and upload it.

Sources:

- Joint Services Transcript: https://jst.doded.mil/

## Also in 0048, outside this switch

These ship with the migration and are live as soon as it runs. They aren't gated by this sign-off, but they are content, so read them too:

- **Knowledge article "How My Plan dates your FITREPs and EVALs"** (Transition Planning). It explains the dashed "expected report" bars and names both calendars: USMC PES Appendix A (Dec 2024) and BUPERSINST 1610.10H CH-4 Table 1, then Table 1A from 1 January 2027.
- **Window bars on two existing tasks:** "Complete VA Disability Claim for BDD" (mv-0014) becomes a 90-day bar from 180 to 90 days before EAS, matching the BDD filing window. "Eligible to start SkillBridge" (mv-0061) becomes a 180-day bar from 180 days before EAS up to EAS.
