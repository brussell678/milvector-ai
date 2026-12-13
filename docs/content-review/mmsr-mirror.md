# MMSR mirror: review sheet

Content sign-off for the plan project, P2 (docs/SHELL_REDESIGN_PRD.md, "Phase 4 follow-up", decision 1). Version: `signed-off-2026-12-12`.

**Status:** signed off by Brandon on 2026-12-12 (decisions below). The data, `lib/plan-mirror.test.ts` and migration `0053_plan_mmsr_mirror.sql` follow this sheet.

**What this is.** Every line of the seven MMSR retirement guides set against the plan's 81 transition tasks: when each task opens, how long it stays open, and what it waits on. `data/milvector_transition_tasks.json` matches it, and `lib/plan-mirror.test.ts` checks every date and link below.

**How to read the dates.**

- "18 mo before EAS" means the item opens 18 months before the member's EAS (their retirement date).
- "Terminal" means the day they stop working: the earlier of PTAD and terminal leave, from their profile. With neither set, it falls back to EAS.
- "Ceremony" means their retirement ceremony date, falling back to EAS.
- "Open until" is the window: the item stays open as a bar until then, and Home and the AI tool picks keep suggesting it while it is open.
- "After" is the comes-after rule: an item never opens before the item named there.

**Sources.** The guides are `docs/sources/marine_retirement_*.pdf`, `retirement_guide_1_6_months.pdf`, `month_of_retirement.pdf` and `0_1_year_post_retirement.pdf`, all version 2.1, September 2025, Marine retirement only.

## Decisions (signed off 2026-12-12)

**D1. When the retirement request item opens.** The rule is no more than 18 and no less than 6 months before the requested date. The 12 to 6 month guide says to submit at the 12 month mark.

**Decided:** opens at 18 months, open until 12. Most Marines submit very close to 18 unless it is reactionary. The text still gives the 6 month limit.

**D2. Members who are separating, not retiring.** Today every member sees the whole plan, including the ceremony, Appendix J, SBP and retiree TRICARE. The "already done" questions already hide retiree-only items from separating members (`lib/already-done.ts`).

**Decided:** hide them. The items marked **R** below are hidden from members whose profile says "separate". "Unsure" and blank still see them.

**D3. Navy members.** The plan's tasks name MOL, IPAC, EPAR, Appendix J and MMSR-20, which are all Marine Corps. A Navy member sees them today. The guides are Marine only, so this sheet does not fix it.

**Decided:** leave it as a gap. Brandon is finding a Navy contact to build the Navy timeline.

**D4. From Brandon's own retirement.**

1. The outbound interview (OBI) is at 6 months. So Capstone now closes at 7 months and CO verification just before 6, since the OBI needs both.
2. The DD-214 is reviewed in the week before terminal leave, and the member gets it the day terminal leave starts. The review, signing and certified copies count from terminal.
3. MCO 1900.16 W/CH-3 (`docs/sources/MCO 1900.16 ADMIN CH-3 (SECURED).pdf`, 28 May 2025) is an administrative change for E.O. 14168 only. Paragraph 7005 still says 14 to 4 months and that requests outside it "are not accepted in MCTFS" and go by letter to CMC (MMSR-2). MARADMIN 175/24 overrides the window as interim guidance, so the item text tells a member submitting more than 14 months out to ask IPAC how it routes. Paragraph 7005 also says retirement is on the first day of a month, which the item now says.

**D5. Two items that are the same.** mv-0085 "Identify / schedule date of ceremony" and mv-0086 "Identify / schedule retirement ceremony" are one task. **Decided:** mv-0086 is hidden. A member who checked it keeps the check in the database.

## Workbook notes removed

Some task descriptions were the source workbook's own notes, which every member saw. Migration 0053 also scrubs them from the stored rows:

| Task | Live text | Proposed |
|---|---|---|
| mv-0085 | "16 May, 1300-1430" | "Pick the date and time first. Venue, officer and band all book against it." |
| mv-0086 | "14 May, 1300-1330" | Hidden (D5) |
| mv-0087 | "Col Andrew Konicki" (a real officer's name) | "Ask early. A senior officer's calendar fills months out." |
| mv-0088 | "Iwo Jima War Memorial" | "A flag can be flown over a memorial or a ship and presented at the ceremony. Ask your unit how to request one." |
| mv-0091 | "National Museum of Marine Corps \| Colors, podium..." | "Confirm the colors, podium, chairs, sound system and microphones with the venue." |
| mv-0095 | "MCSC Visual Information team can assist" (one command at Quantico) | "Your installation's visual information office may be able to help with the brochure and a QR code." |
| mv-0045 | "Need to confirm, IPAC stated you can'd do this until 14 days prior to EAS" | "IPAC can show it to you in the week before your terminal leave. Check it line by line..." |
| mv-0052 | "Need to confirm when I can review this" | "You get your DD-214 the day your terminal leave starts. Sign it only after the review." |
| mv-0014, step 16 | "Need to confirm when I am able to receive this." | "You get your DD-214 the day your terminal leave starts. Send your VSO a copy then." |

## Rules checked against official sources

| Rule | Plan today | Correct | Source |
|---|---|---|---|
| Retirement request window | "14 mos from EAS", "Cannot submit more than 14 months out without a waiver" | No more than 18 and no less than 6 months before the requested date. Replaced the old 14 to 4 month rule. | MARADMIN 175/24, 12 Apr 2024, "Interim Guidance for Retirement and Resignation Requests"; the Manpower Active Duty Retirements page still cites it; MCO 1900.16 W/CH-3 para 7005 still has the old text (D4.3) |
| TAP pre-separation counseling (DD 2648) | Opens 18 mo before EAS | Starts as soon as possible in the 24 months before retirement, and no later than 365 days out | 10 U.S.C. 1142(a)(3) |
| BDD claim | Opens 180 days out, open 90 days | Same (the plan is right) | VA.gov, Benefits Delivery at Discharge |
| DD 2656 (retired pay, SBP election) | 90 days before the ceremony | IPAC sends it to DFAS, and it must arrive at least 30 days before retirement. The guide says 90+ days out under BRS for the lump sum, 60+ days otherwise. Tied to EAS, not the ceremony. | Lejeune and Quantico IPAC retirement checklists; the 1 to 6 month guide |
| eBenefits | "Register on eBenefits" | VA is moving eBenefits into VA.gov, and claims, letters and status are on VA.gov now. The member needs a VA.gov sign-in. | VA eBenefits transition notice |

The Appendix J PDF itself still says to submit 4 months ahead, which is the old rule. The Appendix J tool (AI Tools PRD, Phase 8) will say the new one.

## Guide text not copied

- **"DA Form 93"** (the 18 to 12 month guide): that is the Army form. Marines review their Record of Emergency Data (RED) in MOL. The new item N1 says RED.
- **"Track your claim through eBenefits"** (the 1 to 6 month and month-of guides): VA.gov, per the row above.
- **"DD Form 2963 (Service Treatment Record Verification)"** (the 12 to 6 month guide): I could not confirm that form or its name, so it is left out until you confirm it.
- **"Next Review: March 2026"** (document control): that date has passed. The sheet uses the guides as they are.
- **Numeric targets** ("200+ connections", "25+ people", "3 to 5 applications a week"): coaching, not tasks. Left out.

## Class fix: admin items dated from the ceremony

Thirty-seven tasks count back from the ceremony. Only the 15 ceremony-planning items belong there. A ceremony can be months before EAS or on the day, so items like "Check out of USMC", "Turn in computer", "Living will" and "Determine what to do with TSP" move with it today. Below, checkout and records items count back from **terminal** (the day the member leaves the unit), and money, legal and benefits items from **EAS**. Every move is listed in the tables.

## The items, lane by lane

**R** = retiree only (D2). "Now" is what the plan does today. Bold marks a change.

### Service record and admin

| Task | Title (what the member sees) | Now | Proposed | Open until | After | Guide line |
|---|---|---|---|---|---|---|
| mv-0041 | Review your OMPF | 6 mo before ceremony | **22 mo before EAS** | **16 mo before EAS** | | 24 to 18: "Month 22: OMPF reviewed and corrected" |
| N1 (new) | **Check your RED and beneficiaries (SGLI, TSP)** | | **18 mo before EAS** | **12 mo before EAS** | | 36 to 24, 24 to 18, 18 to 12: "Confirm SGLI and beneficiary information" |
| mv-0001 | Complete TRS | 18 mo before EAS | 18 mo before EAS | **12 mo before EAS** | | 18 to 12: "Register for TAP"; 12 to 6: "DD Form 2648 at the 12-month mark" |
| mv-0009 **R** | **Submit your retirement request (Appendix J)** | 15 mo before EAS | **18 mo before EAS (D1)** | **12 mo before EAS** | | 12 to 6: "Submit retirement request at the 12-month mark"; MARADMIN 175/24 |
| mv-0032 | **Set up your VA.gov sign-in** (was "Register on eBenefits") | 12 mo before EAS | 12 mo before EAS | | | Row above |
| mv-0034 | Complete Capstone | 11 mo before EAS | **12 mo before EAS** | **7 mo before EAS (D4.1)** | **mv-0001** | 1 to 6: "CO signs DD 2648 after Capstone" |
| mv-0035 | **Get your CO's verification (DD 2648)** | 10 mo before EAS | **8 mo before EAS** | **185 days before EAS (D4.1)** | **mv-0034** | Same |
| mv-0036 | Complete outbound interview | 9 mo before EAS | **6 mo before EAS (D4.1)** | **5 mo before EAS** | **mv-0035** | 1 to 6: "Ensure dates align with the OBI and IPAC" |
| mv-0037 | Verify with IPAC they have your OBI, get the checklist | 6 mo before EAS | **5 mo before EAS** | | **mv-0036** | 1 to 6: "Pick up checkout sheet from S-1 (~30 days out)" |
| mv-0046 | Plan / finalize terminal leave | 6 mo before ceremony | **90 days before terminal** | **60 days before terminal** | **mv-0009** | 12 to 6: "Submit 60 to 90 days before planned start" |
| mv-0047 | Plan / finalize PTAD | 6 mo before ceremony | **90 days before PTAD** | **60 days before PTAD** | **mv-0009** | Same |
| mv-0045 | Review your DD-214 with IPAC | 6 mo before ceremony | **7 days before terminal (D4.2)** | **the day terminal starts** | | 1 to 6: "Review draft DD-214 for accuracy"; month-of: "review line by line" |
| mv-0050 | Complete your "I love me" book | 2 mo before ceremony | **60 days before terminal** | **30 days before terminal** | | 6 to 1: "Save LES, BIR, and MCTFS entries" |
| N2 (new) | **Move your accounts off your .mil email** | | **60 days before terminal** | **30 days before terminal** | | 6 to 1: "Change .mil emails in myPay, SGLI, TSP"; month-of: "Update MyPay with personal email" |
| mv-0053 | Conduct turnover | 1 mo before ceremony | **60 days before terminal** | **15 days before terminal** | | |
| mv-0051 | Transfer electronic files via DoD SAFE | 1 mo before ceremony | **30 days before terminal** | | | 6 to 1: "Download documents before losing CAC access" |
| mv-0048 | Turn in your medical and dental records to IPAC | 3 mo before ceremony | **30 days before terminal** | | **mv-0014** | 6 to 1: "Bring medical/dental records to the final out" |
| mv-0054 | Check out of USMC | 1 mo before ceremony | **30 days before terminal** | **the day before terminal** | **mv-0037** | 6 to 1: "Checkout sheet ~30 days out, collect signatures" |
| mv-0052 | Sign your DD-214 | 1 mo before ceremony | **the day terminal starts (D4.2)** | | **mv-0045** | |
| mv-0055 | Turn in computer | the day before ceremony | **the day before terminal** | | | Month-of: "CAC deactivated and removed" |
| mv-0056 | Receive certified true copies of your DD-214 | EAS | **the day terminal starts (D4.2)** | | **mv-0052** | Month-of: "Pick up official DD-214" |

### Medical and VA

| Task | Title | Now | Proposed | Open until | After | Guide line |
|---|---|---|---|---|---|---|
| mv-0044 | **Gather copies of your medical and dental records** | 4 mo before ceremony | **11 mo before EAS** | **9 mo before EAS** | | 12 to 6: "Month 11: medical records collection initiated" |
| N3 (new) | **Book your retirement physical** | | **10 mo before EAS** | **8 mo before EAS** | | 12 to 6: "Month 10: retirement physical scheduled for Month 6" |
| mv-0043 | Complete DD 2807-1 and DD 2697 (medical history) | 4 mo before ceremony | **6 mo before EAS** | **4 mo before EAS** | **N3** | 6 to 1: "Request final physical 90 to 120 days before" |
| mv-0014 | Complete your BDD claim (180 to 90 days before EAS) | 180 days before EAS | 180 days before EAS | 90 days before EAS | **mv-0044** | 6 to 1: "BDD 90 to 180 days before EAS" |
| mv-0033 | Apply for VA health care | 12 mo before EAS | 12 mo before EAS | | | No guide line. Unchanged. |

### Career

The guides start the master resume and LinkedIn at 18 months and finish both by 12. The plan has them at 9 months before terminal, which is why they read as late for a member 45 days out. Preparation moves to EAS. Applying, interviewing and getting hired stay counted from terminal, because a job can start on terminal leave.

| Task | Title | Now | Proposed | Open until | After | Guide line |
|---|---|---|---|---|---|---|
| mv-0069 | Research jobs in the market (MOS Translator) | 9 mo before terminal | **24 mo before EAS** | **18 mo before EAS** | | 24 to 18: "Begin researching post-Marine career paths" |
| mv-0062 | **Build your master resume** (Master Resume Builder) | 9 mo before terminal | **18 mo before EAS** | **12 mo before EAS** | **mv-0069** | 18 to 12: "Begin developing a Master Resume"; 12 to 6: "Month 12: Master resume completed" |
| mv-0066 | Get a professional photo taken | 9 mo before terminal | **18 mo before EAS** | | | 18 to 12: "LinkedIn profile with professional headshot" |
| mv-0067 | Update your LinkedIn profile (LinkedIn Builder) | 9 mo before terminal | **18 mo before EAS** | **12 mo before EAS** | **mv-0062** | 18 to 12; 12 to 6: "Month 12: LinkedIn profile optimized" |
| mv-0065 | Sign up for LinkedIn Premium (1 year free) | 9 mo before terminal | **12 mo before EAS** | | **mv-0067** | 12 to 6: "Apply for LinkedIn Premium for Veterans" |
| mv-0064 | Conduct gap analysis / financial assessment (Calculator) | 9 mo before terminal | **12 mo before EAS** | **8 mo before EAS** | | 12 to 6: "Estimate retirement pension; compare to current pay" |
| mv-0031 | Find an ACP mentor | 12 mo before EAS | **10 mo before EAS** | | | 12 to 6: "Months 10 to 8: establish mentor relationships" |
| mv-0068 | Network: tell people you are retiring | 9 mo before terminal | **10 mo before EAS** | **6 mo before EAS** | | 12 to 6: "Launch strategic networking initiative" |
| mv-0070 | Make a transition business card (Business Card) | 8 mo before terminal | **10 mo before EAS** | | **mv-0067** | |
| mv-0071 | Attend job fairs | 6 mo before terminal | **10 mo before EAS** | **6 mo before EAS** | | 12 to 6: "Attend veteran job fairs before you're actively job hunting" |
| mv-0077 | Reach out to Boots to Suits | 60 days before EAS | **10 mo before EAS** | **7 mo before EAS** | | 12 to 6: "Invest in 2 to 3 interview suits"; "Month 7: wardrobe complete" |
| mv-0073 | Update your USAJOBS profile, if you want a federal job | 5 mo before terminal | **10 mo before EAS** | | | 12 to 6: "Choose primary path: federal service..." |
| mv-0063 | Line up your references | 9 mo before terminal | **6 mo before terminal** | | | |
| mv-0074 | Send targeted resumes to companies (Targeted Resume) | 4 mo before terminal | **6 mo before terminal** | **30 days before terminal** | **mv-0062** | 6 to 1: "Tailor resumes with keywords; apply to 3 to 5 positions weekly" |
| mv-0075 | Attend interviews (Interview Prep) | 4 mo before terminal | **5 mo before terminal** | **30 days before terminal** | **mv-0074** | 6 to 1: "Prepare 5 to 7 STAR examples" |
| mv-0072 | **Get a statement of service for veterans' preference** | 5 mo before terminal | **120 days before EAS** | | | See note 1 |
| mv-0076 | Get hired: get the offer in writing | 30 days before terminal | 30 days before terminal | | **mv-0075** | |

Note 1. The live text says the SF-15 is used "in lieu of DD-214", which mixes up two things. Before the DD-214 exists, a federal application can use a statement of service from the command showing separation within 120 days (the VOW Act, 5 U.S.C. 2108a). The SF-15 is the claim for 10-point preference, sent with a VA rating letter. Proposed text: "Before your DD-214 exists, ask IPAC for a statement of service so federal jobs count your veterans' preference. It works only within 120 days of EAS. With a VA rating, you also file an SF-15 for 10-point preference."

### SkillBridge

| Task | Title | Now | Proposed | Open until | After | Guide line |
|---|---|---|---|---|---|---|
| mv-0057 | Decide whether you want SkillBridge | 12 mo before EAS | **18 mo before EAS** | | | 18 to 12: "Explore SkillBridge opportunities" |
| mv-0058 | Reach out to SkillBridge contacts | 12 mo before EAS | **14 mo before EAS** | | **mv-0057** | 12 to 6: "Requires command approval: start conversations early" |
| mv-0059 | Get your command's endorsement | 12 mo before EAS | 12 mo before EAS | | **mv-0058** | Same |
| mv-0060 | Apply for SkillBridge | 12 mo before EAS | 12 mo before EAS | | **mv-0059, mv-0001** | Its own note: "Need to have TRS complete to apply" |
| mv-0061 | Eligible to start SkillBridge | 180 days before EAS | 180 days before EAS | until EAS | **mv-0060** | 12 to 6: "Up to 180 days" |

### Money and legal

| Task | Title | Now | Proposed | Open until | After | Guide line |
|---|---|---|---|---|---|---|
| N4 (new) | **Build your transition fund: 3 to 6 months of expenses** | | **18 mo before EAS** | **6 mo before EAS** | | Every guide; 12 to 6: "Month 9: 50%, Month 7: 75%" |
| mv-0082 | Decide what to do with your TSP | 5 mo before ceremony | **8 mo before EAS** | **6 mo before EAS** | | 12 to 6: "Month 8: TSP strategy decided" |
| mv-0042 **R** | Compare retiree medical and dental plans | 6 mo before ceremony | **8 mo before EAS** | **6 mo before EAS** | | 12 to 6: "Healthcare transition research completed" |
| mv-0078 | List every insurance plan with its login | 5 mo before ceremony | **4 mo before EAS** | **2 mo before EAS** | | 6 to 1: "Verify insurance info and emergency contacts" |
| mv-0079 | Living will | 5 mo before ceremony | **4 mo before EAS** | **2 mo before EAS** | | 6 to 1: "Review will with SJA" |
| mv-0080 | Durable POA | 5 mo before ceremony | **4 mo before EAS** | **2 mo before EAS** | | 6 to 1: "Update Power of Attorneys" |
| mv-0081 | Medical POA | 5 mo before ceremony | **4 mo before EAS** | **2 mo before EAS** | | Same |
| mv-0083 | Lay out your burial and memorial wishes | 5 mo before ceremony | **4 mo before EAS** | **2 mo before EAS** | | |
| mv-0084 **R** | Make your SBP election (DD 2656) (SBP chat) | 3 mo before ceremony | **4 mo before EAS** | **60 days before EAS** | | 6 to 1: "BRS 90+ days for lump sum, non-BRS 60+; attend the SBP brief with your spouse". Text adds "IPAC sends it to DFAS. It must arrive at least 30 days before you retire." |
| mv-0049 **R** | Set up allotments for retired pay in myPay | 3 mo before ceremony | **60 days before EAS** | **30 days before EAS** | | Month-of: "Confirm retirement pay account with DFAS" |

### Moving

| Task | Title | Now | Proposed | Open until | After | Guide line |
|---|---|---|---|---|---|---|
| N5 (new) | **Book your retirement move (DPS)** | | **5 mo before EAS** | **3 mo before EAS** | | 6 to 1: "Contact DMO for a retirement move briefing; register on dps.move.mil"; "Month 5: move planning done" |

### Ceremony **R**

Counted from the ceremony. The guide says to book the venue and officer 3 to 4 months out and send invitations 6 to 8 weeks out. The plan's 6 months for the date, officer and venue is earlier than the guide, which helps with venues that book up, so it stays.

| Task | Title | Now | Proposed | Open until | After |
|---|---|---|---|---|---|
| mv-0085 | Pick the ceremony date | 6 mo before | 6 mo before | | |
| mv-0086 | (duplicate) | 6 mo before | **hidden (D5)** | | |
| mv-0087 | Ask your retiring officer | 6 mo before | 6 mo before | | **mv-0085** |
| mv-0088 | Decide if and where you want a flag flown | 6 mo before | 6 mo before | | |
| mv-0091 | Book the venue | 5 mo before | 5 mo before | | **mv-0085** |
| mv-0089 | Build the guest list and send a save-the-date (Invitation Builder) | 5 mo before | 5 mo before | **4 mo before** | **mv-0085** |
| mv-0090 | Pick the key people for the ceremony | 5 mo before | 5 mo before | | |
| mv-0093 | Book the Marine Corps Band (no more than 90 days out) | 90 days before | 90 days before | | **mv-0085** |
| mv-0094 | Pick up your retirement certificates from MMSR-20 | 90 days before | 90 days before | | **mv-0036** |
| mv-0095 | Design the ceremony program (Invitation Builder) | 90 days before | 90 days before | | |
| mv-0096 | Finalize the sequence of events (Invitation Builder) | 90 days before | 90 days before | | **mv-0090** |
| mv-0092 | Send the invitations (Invitation Builder) | 5 mo before | **8 weeks before** | **6 weeks before** | **mv-0091, mv-0089** |
| mv-0097 | Buy gifts for your family | 60 days before | 60 days before | | |
| mv-0098 | Prepare your speech | 30 days before | 30 days before | | |
| mv-0099 | Finalize your speech (Invitation Builder) | 15 days before | 15 days before | | **mv-0098** |

The Invitation Builder checks off mv-0089 and mv-0092 together when the invitation is published (P1). With mv-0092 moved to 8 weeks out, a member who publishes early gets both checked, which is right.

### Health coverage after EAS **R**

| Task | Title | Now | Proposed | Open until | After | Guide line |
|---|---|---|---|---|---|---|
| mv-0038 | Enroll in TRICARE for retirees (Prime or Select) | 30 days before EAS | 30 days before EAS | **90 days after EAS** | **mv-0042** | 6 to 1: "Register for TRICARE" |
| mv-0039 | Enroll in FEDVIP dental and vision | 30 days before EAS | 30 days before EAS | **60 days after EAS** | **mv-0042** | Month-of: "FEDVIP at BENEFEDS.com (within 60 days)" |
| mv-0040 | Pay your TRICARE premium, if one applies | 30 days before EAS | 30 days before EAS | | **mv-0038** | |

### After EAS

Today mv-0101 to mv-0104 are dated the day *before* EAS, although each happens after it. mv-0106 to mv-0108 have no date at all, which is why My Plan says "3 items need your EAS date" even when the EAS is set.

| Task | Title | Now | Proposed | Open until | After | Guide line |
|---|---|---|---|---|---|---|
| mv-0100 | **Book your retiree ID card appointment (you and your family)** | 90 days before EAS | 90 days before EAS | | | 6 to 1: "Schedule retiree ID appointment" |
| mv-0101 **R** | Get your retiree ID cards | the day before EAS | **the day after EAS** | **30 days after EAS** | **mv-0100** | Month-of: "Pick up Retiree ID card" |
| mv-0102 | Get your Veteran Health ID Card | the day before EAS | **30 days after EAS** | | **mv-0033** | |
| mv-0103 | Get your Veteran ID Card | the day before EAS | **30 days after EAS** | | | |
| mv-0104 | Spouse FSGLI: convert within 120 days after EAS, if you want | the day before EAS | **EAS** | **120 days after EAS** | | |
| mv-0105 | Decide on VGLI (apply within 240 days after EAS to skip the health review) | 90 days before EAS | 90 days before EAS | **240 days after EAS** | | Month-of: "Enroll in VGLI" |
| N6 (new) | **Apply for your state's veteran benefits** | | **30 days after EAS** | | | 6 to 1: "Apply for state-level veteran benefits (NASDVA.us)" |
| mv-0106 | Update DEERS when your family changes | no date | **the day after EAS** | | | Standing reminder |
| mv-0107 | Compare schools with the GI Bill Comparison Tool | no date | **12 mo before EAS** | **6 mo before EAS** | | 18 to 12: "Research VA-approved schools and programs" |
| mv-0108 | Check Yellow Ribbon schools | no date | **12 mo before EAS** | **6 mo before EAS** | **mv-0107** | Same |

## Guide lines left out, and why

| Guide line | Why it is not a plan item |
|---|---|
| Family conversations, school research, spouse career, MyCAA (every guide) | Family planning, not a task with a date. A candidate for a family resource in the Knowledge Base (item 4 of the pre-hardening list). |
| Transferring the GI Bill to dependents (36 to 24, 24 to 18, 18 to 12) | Transfer needs an added service obligation, so for most members 24 months out the decision has already passed. It belongs in "While you serve", years earlier. I'll bring it as its own item for sign-off. |
| Credentials through COOL, Tuition Assistance (36 to 24 to 12 to 6) | Already in "While you serve" (items 4 and 5). |
| Business plan, SBA, SCORE (6 to 1) | Only for members starting a business. A candidate for the Knowledge Base. |
| Final travel voucher (month-of) | Depends on when the member moves. DMO briefs it with the move (N5). |
| Track the VA claim, C&P exams, supplemental claims (6 to 1, month-of, post) | Follows the BDD claim (mv-0014). The VA chat covers it. |
| Celebrate, stay connected, wellness, quarterly resume updates (0 to 1 year) | Advice for the first year out, not tasks. |
| Mission statement, transition binder, journal (36 to 24, 24 to 18) | The plan itself is the binder. |
| House hunting, VA home loan (6 to 1) | Depends on the member's move. A candidate for the Knowledge Base. |

## What members will see after this

- A member 45 days out (your case) sees the resume, LinkedIn and job research items as past their window. Picks come only from what is open now or still ahead, so they no longer suggest the MOS Translator, Master Resume or LinkedIn.
- A member 20 months out sees job research open now, and the master resume and LinkedIn opening in 2 months.
- A separating member no longer sees the ceremony, Appendix J, SBP or retiree health items.
- No tool check-off changes. The five rules from P1 still point at the same task ids.

## As built

1. `data/milvector_transition_tasks.json`: dates, windows, anchors, comes-after, titles and texts as above; new items N1 to N6 are mv-0109 (RED), mv-0110 (.mil email), mv-0111 (physical), mv-0112 (fund), mv-0113 (move), mv-0114 (state benefits); mv-0086 hidden; `retire_only` on the **R** items. The file is now written with 2-space indents.
2. `lib/plan-mirror.test.ts`: every row above, the retiree-only list, the after-EAS dates, the 20-months-out walk, and that dates already run in order when only an EAS is set. The 45-days-out walk stays in `lib/plan-anchors.test.ts`.
3. Migration `0053_plan_mmsr_mirror.sql` that adds rows for N1 to N6. Changes to the existing 81 tasks need none, because the curated data overlays their rows. A new item needs its own row before it reaches a plan or can be checked off, as the "While you serve" items needed 0048. Until 0053 runs, everything else on this sheet is live and the six new items simply do not show.
4. A What's New draft: "Your plan now follows the Marine Corps retirement guides".
