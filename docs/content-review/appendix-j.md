# Appendix J Request: review sheet

Content review for the Appendix J Request tool (docs/AI_TOOLS_PRD.md, Phase 8). Version: `draft-2026-12-12`.

**Status:** for Brandon's review at the Phase 8 gate. `lib/appendix-j/checklist.ts`, `lib/legal/decision-notice.ts` and the date rules follow this sheet, and `lib/appendix-j/appendix-j.test.ts` fails if the checklist or questions below drift from the code.

**What the tool does.** The member picks the month they want and whether it is retirement or an FMCR transfer. The page works out, in code and for free, the date that month gives, when it can be submitted, and, with their Pay Entry Base Date, any later date within 24 months where basic pay steps up (at most 3 dates). They pick one. Five quick questions (four for most members) flag the parts of the form that apply to them. They read what they sign in plain words, write or generate the reason line (one AI run), and download the official PDF filled in with their name, date and reason. They type their EDIPI, check the fields, and sign it with their CAC in a PDF app. Follow-up questions go to the chat. An officer who answers Yes to the promotion question can enter a board date, and the form card warns when their date is within 90 days of it (2b). The chat is kept in this browser tab only, and can be downloaded as a Word file but not saved to My Files.

**What MilVector never sees.** The EDIPI (never asked for; the PDF field is left empty). The Pay Entry Base Date (used in the browser only: not saved with the chat, not sent with a follow-up, not on the PDF). The signatures. The member's name stays in the browser tab and goes only onto the PDF, never to the AI.

**Sources.** MCO 1900.16 W/CH-3 (28 May 2025; CH-3 is an administrative change only), paragraph 7005 and Appendix J. MARADMIN 175/24 (12 Apr 2024). The official form, `docs/sources/Appendix_J_Retirement_Form.pdf`.

## The date rules

- Retirement takes effect on the 1st of a month. Transfer to the FMCR takes effect on the last day of a month (MCO 1900.16, 7005).
- Enlisted Marines under 30 years transfer to the FMCR. Officers, warrant officers, and enlisted Marines at 30 years or more retire. The member can change the choice.
- The month comes from the profile's EAS: the 1st of that month for retirement, the last day for the FMCR. The member can change it.
- The window is no more than 18 and no less than 6 months before the date (MARADMIN 175/24). The card says "Open now", "Not yet" with both dates, or "Window closed" with "ask your IPAC: a request this close goes to CMC (MMSR-2) by letter, if at all".
- MCO 1900.16 still says 14 to 4 months and that requests outside it are not taken in MCTFS. So for a date more than 14 months out, the card adds: "Before [date] (14 months out), IPAC may need to send it by letter instead of the unit diary."
- A longevity pay step needs the full years of service plus one day. Service counts from the PEBD through the last day on active duty (the day before a retirement date; the FMCR date itself).
- Each date links to the Retirement Pay Calculator, opened on the month retired pay starts (the 1st of the next month for an FMCR transfer), the grade, and the years and months of service.

## The notice

Shown at the top, with the shared first part every Decide tool has. New line for this tool:

> HQMC (MMSR) approves your date and DFAS computes your retired pay. Check your request with your IPAC before you sign it.

For a member whose branch is not USMC or whose profile says "separate", a line above it: "This tool is for Marines retiring or transferring to the Fleet Marine Corps Reserve. Appendix J is a Marine Corps form (MCO 1900.16)." The tool still opens for them.

## What you sign (the checklist, in plain words)

Each part of Appendix J in plain words. Parts with a flag show as "read these closely" when the member answers Yes or Not sure. The rest are one tap away.

- **1a** General: You still go where you are sent and train until the day you leave active duty.
- **1b** General: HQMC can approve a different date than the one you ask for, because of the needs of the service, service limits, or the law.
- **1c** General: You cannot take on a new voluntary obligation, such as orders, a school or a bonus, that runs past your date.
- **1d** General [flag: education]: If the Marine Corps paid for advanced education that came with a service obligation, you may have to pay back the part you will not serve.
- **2a** Promotion (enlisted only) [flag: promotion]: Asking to retire takes you off promotion eligibility, and takes your name off a selection list if it is on one. One exception: if you have twice failed selection and your EAS is after the board adjourns, you can ask to be considered anyway, by message to MMSR-2 and MMPR-2 when you submit.
- **2b** Promotion (officer only) [flag: promotion]: If you are selected after you submit, you must withdraw the request or decline the promotion in writing to MMPR. An approved date within 90 days of a board you are in zone for removes you from the zone, and counts as a failure of selection if you later withdraw.
- **3a** Changing your mind: Once it reaches HQMC, you can cancel or change the date only for a documented hardship that came up after you applied, or when HQMC decides it is in the Marine Corps' interest. Your command cannot decide that.
- **3b** Changing your mind: Canceled PCS orders are not a reason to cancel or change it.
- **3c** Changing your mind: You retire on the approved date unless HQMC puts you on legal or medical hold first. At service limits, a medical delay needs a complete medical board accepted by the PEB, or CMC (MMSR) approval.
- **3d** Changing your mind: A request to change the date needs a justification and command endorsements at least 45 days before the approved date.
- **4a** Terminal leave [flag: terminal]: Terminal leave needs at least 4 months between your request and your date, so HQMC can slate your replacement. Today's rule (MARADMIN 175/24) already asks for 6.
- **4b** Terminal leave [flag: terminal]: Terminal leave and PTAD are not guaranteed. Your commander decides.
- **4c** Terminal leave [flag: terminal]: Neither you nor your command can push your date back just to fit terminal leave.
- **4d** Terminal leave [flag: terminal]: Terminal leave starts only after your date is approved and all your retirement processing is done.
- **4e** Terminal leave [flag: terminal]: Leaving on terminal leave confirms your medical and administrative requirements are complete.
- **4f** Terminal leave [flag: ptadJob]: No civilian job while you are on PTAD. You may work a civilian job on terminal leave.
- **5a** Retired pay: DFAS Cleveland computes your retired pay by law, from your grade, years of service and retirement plan.
- **5b** Retired pay: A longevity pay step needs the full years of service plus one day. MilVector checks this for each date it shows you.
- **5c** Retired pay: What counts as service for retirement is in the Separation and Retirement Manual, chapter 1, section 4.
- **5d** Retired pay: Once you request a date, you cannot move it later just to raise your retired pay. Pick the date now.
- **5e** Retired pay [flag: priorPay]: If you were ever paid separation, severance or readjustment pay, DFAS takes it back from your retired pay until it is repaid.
- **6** More information: Your retirement is a milestone. The Separation and Retirement Branch web page has more.
- **Signatures** Signatures: You sign that all of this was covered with you, and you write your date and reason. Your commanding officer signs that they know you are asking and have talked with you about a ceremony.

## The quick questions

Asked one at a time, after the member picks a date. Answers: Yes, No, Not sure. Each can be changed from the form card.

- **terminal**: Do you plan to take terminal leave or PTAD?
- **ptadJob** (only after terminal = yes): Do you plan to start a civilian job while you are on PTAD?
- **promotion**: Are you on a promotion selection list, or in zone for a board before your date?
- **education**: Did the Marine Corps pay for a degree or advanced school that came with a service obligation you have not finished?
- **priorPay**: Were you ever paid separation, severance or readjustment pay?

## The reason line

- The form's own line is "Requesting to retire." If the member leaves the box empty, it stays.
- "Write my reason" (or "Polish my reason" when they typed something) is one AI run. It sends the kind of request, the date, the years and months of service, officer or enlisted, and the member's own words (PII scrubbed first). Never the name, rank, EDIPI or PEBD.
- It returns three options under 280 characters: one short and plain, one that names the service completed, one that adds the member's purpose if they gave one. It never invents a job offer, family situation or medical issue.
- The box on the form holds about 400 characters at 9 to 10 point. The page checks the member's text with the form's own font as they type, and will not download a reason that does not fit.

## The PDF

- The official form from `docs/sources/Appendix_J_Retirement_Form.pdf` is encrypted (it allows filling and printing, not changes), and the PDF library cannot write an encrypted file. `public/forms/appendix-j.pdf` is the same form, decrypted once: the same pages, text and fields. Nothing in it was changed.
- Filled in: SNM Name, MonthYear (the date, as "1 Mar 2027") and the reason. Left empty: SNM EDIPI, both signatures, both sign dates. The fields stay fillable, so the member can change anything.
- Filled in the member's browser. The form never goes to MilVector.
- Download names the file `Appendix_J_Retirement_Preapplication_Checklist.pdf`, with no name in it.

## AI Tools page

- New card in "Make the big decisions": **Appendix J Request**, "Your retirement request, filled in and ready to sign". The group line becomes "your retirement request, your VA rating, and the Survivor Benefit Plan".
- The Retirement Pay Calculator moves to "Go after a job": "Your monthly income after retirement, before you negotiate". Its description adds "Know it before you talk salary, so you know what an offer has to cover." The group line adds "Retiring? Know your retired pay first, so you know what an offer has to cover."
- The plan item "Submit your retirement request (Appendix J)" (mv-0009) links to the tool, and its note becomes "The Appendix J Request tool fills in the official form with your date and reason. The blank form is here too."

## For Brandon to check

1. The plain words for each part above against the form itself, especially 2a, 2b, 3c and 4a.
2. The notice line.
3. The "Window closed" and "14 months out" lines: is "by letter, if at all" right, or too strong?
4. Item 6 heading changed from "Retired pay" to "More information".
