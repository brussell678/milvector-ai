# Knowledge Base: review sheet

Content review for linking the Knowledge Base to what MilVector already has (item 4 of the order agreed before hardening). Version: `draft-2026-12-12`.

**Status:** for Brandon's review at the gate. `lib/knowledge/topics.ts`, `lib/knowledge/articles.ts`, `data/milvector_library_links.json` and migration `0055_knowledge_base.sql` follow this sheet, and `lib/knowledge/topics.test.ts` fails if they drift from it.

**Decided 2026-12-12.** Keep both places and cross-link: the links and documents stay in My Files, and the Knowledge Base topics point at them. I draft the articles and the topic intros, and nothing goes live before this sheet is signed off. Link fixes are listed here for sign-off before the migration changes them.

**What changes.**

- The Knowledge Base is organized by topic. Each topic shows a short intro, its articles, the MilVector tools for it, the plan steps it covers ("On your plan"), and its links and documents, with a link to all of them in My Files. A topic with nothing in it yet (Starting a business) does not show.
- Every plan step shows "Read about this in the Knowledge Base", which opens its topic.
- In My Files, each link group says "Read about this in the Knowledge Base", and the documents section points to the Knowledge Base too. Its description no longer says `docs/public`.
- The four one-line stub articles are rewritten (below). The FITREP and EVAL article stays as it is.
- The link fixes show on the site at merge, because the curated file wins over the database. Migration 0055 brings the database in line and puts the articles in.

## Topics

### Your retirement request (for Marines retiring)

**Intro:** Your request goes in no more than 18 and no less than 6 months before your date, and most Marines submit close to 18. Pick the date first: once it is in, you cannot move it just to raise your pay.

- Tools: Appendix J Request
- On your plan (3): Submit your retirement request (Appendix J); Plan / finalize terminal leave; Plan / finalize PTAD
- Links (1): Separation and Retirement Branch (MMSR)
- Documents (3): 0 - Appendix J Fillable Form.pdf; 0 - Request outside 6-18 Month Retirement AA Form Template (REV. 07-20).pdf; 0 - Request outside 6-18 Month Retirement Endorsement.docx

### Transition planning and TRS

**Intro:** Your plan counts back from your EAS, and from the day your terminal leave or PTAD starts. TRS comes first: SkillBridge needs it done, and it is a good idea before you submit your retirement request.

- Articles in: Transition Planning
- On your plan (20): Add the reports you already have; Complete TRS; Find an ACP mentor; Set up your VA.gov sign-in; Complete Capstone; Get your CO's verification (DD 2648); Complete outbound interview; Verify with IPAC they have your OBI, get the checklist; Review your OMPF; Review your DD-214 with IPAC; Complete your "I love me" book; Transfer electronic files via DoD SAFE; Sign your DD-214; Conduct turnover; Check out of USMC; Turn in computer; Receive certified true copies of DD 214; Check your RED and beneficiaries; Move your accounts off your .mil email; Book your retirement move (DPS)
- Links (7): VA.gov: set up your sign-in; Login.gov: the sign-in many federal sites need after you retire; MCCS Quantico: Transition Readiness; MCCS Quantico: Marine For Life Cycle; DoD Transition Assistance Program (DoD TAP); MyArmyBenefits (for Army members); National Resource Directory
- Documents (4): 1a - Retirement or Separation Timelines.pdf; 1b - Retirement Planning Timeline.pdf; 1c -Retirement Gouge Booklet 1 Jul 22.docx; 1d - Retirement Planning Checklist.docx

### Your retirement ceremony (for Marines retiring)

**Intro:** Pick the date, ask your retiring officer, and book the venue early. The templates here cover the letter of instruction, the program, certificates and invitations, and the Invitation Builder puts it all on one page your guests open on their phones.

- Tools: Retirement Invitation Builder
- On your plan (14): Pick the ceremony date; Ask your retiring officer; Decide if and where you want a flag flown; Build the guest list and send a save-the-date; Pick the key people for the ceremony; Book the venue; Send the invitations; Book the Marine Corps Band (no more than 90 days out); Pick up your retirement certificates from MMSR-20; Design the ceremony program; Finalize the sequence of events; Buy gifts for your family; Prepare your speech; Finalize your speech
- Documents (20): 2a - Retirement Ceremony Notification.docx; 2b - Retirement Ceremony Checklist v3.pdf; 2c - Retirement Ceremony Checklist Template v3.docx; 3a - Retirement Ceremony  LOI.docx; 3b - Retirement Ceremony LOI Encl 1_SOE.docx; 3c - Retirement Ceremony LOI Encl 2_Key Personnel.docx; 3d - Retirement Ceremony LOI Encl 3_Band Request.pdf; 3e - Retirement Ceremony LOI Encl 4_Layout.pptx; 3f - Retirement Ceremony Old Glory - Johnny Cash Version.docx; 3g - Retirement Ceremony_The Watch Script.docx; 4 - Certificate of Appreciation_Family_Template.pptx; 5 - Retirement Ceremony Invitation Template.docx; 5 - Retirement Ceremony Invitation via Email Template.docx; 6 - Retirement Ceremony Program Sample_1.pptx; 6 - Retirement Ceremony Program Sample_2.pptx; 6 - Retirement Ceremony Program Sample_3.pptx; 7 - Flag Certificate Template_1.docx; 7 - Flag Certificate Template_2.pptx; 8a - Relief and Appointment with Retirement (Final).docx; 8b - Enclosure 4 - Key Personnel Roster IRT Retirement Parade.xlsx

### Retired pay, SBP and money

**Intro:** Know your monthly income after retirement before you choose a date, weigh SBP, or talk salary. Then get the paperwork in order: allotments, insurance, wills and powers of attorney.

- Tools: Retirement Pay Calculator, SBP Decision Advisor
- On your plan (12): Set up allotments for retired pay in myPay; Conduct a gap analysis / financial assessment; List every insurance plan with its login; Living Will; Durable POA; Medical POA; Determine what to do with TSP; Lay out your burial and memorial wishes; Make your SBP election (DD 2656); Spouse FSGLI: convert within 120 days after EAS, if you want; Decide on VGLI: apply within 240 days after EAS to skip the health review; Build your transition fund
- Links (4): DoD military pay and retirement calculators (official); SmartAsset: financial calculators; MOAA: retirement and benefits guidance; DFAS: the Survivor Benefit Plan

### VA benefits

**Intro:** File your disability claim 180 to 90 days before your EAS (Benefits Delivery at Discharge), with your retirement physical done. An accredited VSO can help you file for free.

- Tools: VA Rating Navigator
- Articles in: VA Benefits
- On your plan (6): Complete your BDD claim (180 to 90 days before EAS); Apply for VA health care; Get your Veteran Health ID Card; Get your Veteran ID Card; Book your retirement physical; Apply for your state's veteran benefits
- Links (6): Veterans Benefits Administration; 38 CFR Part 4: the VA rating schedule; VA: file before you separate (Benefits Delivery at Discharge); State Veterans Homes; VA: find a free accredited VSO or representative; My HealtheVet: manage your VA health care

### TRICARE and medical records

**Intro:** Retiree TRICARE and FEDVIP dental and vision are separate enrollments with their own deadlines. Get copies of your medical and dental records before you turn them in.

- On your plan (10): Enroll in TRICARE for retirees (Prime or Select); Enroll in FEDVIP dental and vision; Pay your TRICARE premium, if one applies; Compare retiree medical and dental plans; Complete DD Form 2807-1 and 2697 (medical history); Gather copies of your medical and dental records; Turn in your medical and dental records to IPAC; Book your retiree ID card appointment; Get your retiree ID cards; Update DEERS when your family changes
- Links (2): TRICARE: when you retire; BENEFEDS: FEDVIP dental and vision

### Military to civilian translation

**Intro:** Hiring managers read civilian words. Find the jobs your experience fits, then build one master resume and a LinkedIn profile in their language.

- Tools: MOS Translator, Master Resume Builder, LinkedIn Profile Builder
- Articles in: Military to Civilian Translation
- On your plan (8): Pick a career field to aim at; Build your master resume; Set up your LinkedIn profile; Build your master resume; Sign up for LinkedIn Premium (1 year free); Get a professional photo taken; Update your LinkedIn profile; Research jobs in the market
- Links (2): O*NET OnLine: what civilian jobs involve; My Next Move for Veterans: match your MOS to careers

### Job search

**Intro:** Aim each resume at one real posting, research the pay, and practice for the interview. Get the offer in writing before you count on it.

- Tools: Job Description Decoder, Targeted Resume Builder, Interview Strategist, Digital Business Card
- Articles in: Employment
- On your plan (10): Line up your references; Network: tell people you are retiring; Make a transition business card; Attend job fairs; Get a statement of service for veterans' preference; Update your USAJOBS profile, if you want a federal job; Send targeted resumes to companies; Attend interviews; Get hired: get the offer in writing; Reach out to "Boots to Suits"
- Links (13): American Corporate Partners: a free mentor; Boots to Suits: two free suits; BLS: pay by occupation and area; Salary.com: salary research; Glassdoor: know your worth; TagCrowd: see the words a posting repeats; CareerOneStop: career exploration; Portraits for Patriots: a free professional photo; Corporate Gray: veteran job fairs; Apprenticeship.gov; The Ladders: job board; USAJOBS: federal jobs; Mil2FedJobs: federal jobs that match your MOS

### SkillBridge

**Intro:** SkillBridge lets you train with a civilian employer in your last months of service. You need TRS done and your command's endorsement before you apply, so start about 18 months out.

- Articles in: SkillBridge
- On your plan (5): Decide whether you want SkillBridge; Reach out to SkillBridge contacts; Get your command's endorsement; Apply for SkillBridge; Eligible to start SkillBridge
- Links (3): USMC SkillBridge policy (NAVMC 1700.2A); DoD SkillBridge: programs and providers; Onward to Opportunity (Syracuse IVMF)

### Education and the GI Bill

**Intro:** While you serve, Tuition Assistance and COOL pay for classes and credentials. Before you use your GI Bill, compare schools and programs and check which ones take part in Yellow Ribbon.

- Articles in: Education
- On your plan (5): Earn a credential through COOL; Take a class with Tuition Assistance; Make steady progress on a degree; Compare schools with the GI Bill Comparison Tool; Check Yellow Ribbon schools

### Starting a business

**Intro:** Thinking about your own business after you get out? Articles on this are coming.

- Articles in: Entrepreneurship

## The four articles

Each replaces a one-line stub, matched by the old title. Built from the signed-off plan steps.

### How your plan is timed

Was "Build Your Transition Timeline". Topic: Transition planning and TRS (category Transition Planning).

> My Plan counts back from your EAS. Add the day your terminal leave or PTAD starts and your ceremony date to your profile, and the steps that hang on them move to fit: checkout and your DD-214 count from the day your terminal leave starts, and the ceremony steps count from your ceremony date.
>
> Each step opens on a date and stays open for a while, and some wait for another step first. Your retirement request, for one, opens 18 months out and stays open until 12 months out. The rule is no more than 18 and no less than 6 months before your date.
>
> Start with TRS. SkillBridge needs it done, and it is a good idea before you submit your retirement request. Capstone comes about a year out, and it has to be done before your outbound interview at 6 months.
>
> If you are separating rather than retiring, the retirement-only steps (the ceremony, Appendix J, SBP and retiree TRICARE) do not show. Tap any step to see what it takes, the tool that helps, and where to read more.

### How to translate your MOS into civilian language

Was "How to Translate MOS into Civilian Language". Topic: Military to civilian translation (category Military to Civilian Translation).

> Hiring managers do not know what your MOS or your billet means. Translating is saying the same work in the words their job postings use.
>
> Start with the jobs. The MOS Translator shows the civilian roles your experience fits and the keywords each one uses. O*NET and My Next Move for Veterans show what those jobs involve day to day.
>
> Then write it once, in full. Your master resume holds every billet, deployment, school and award in civilian terms: what you were responsible for, how many people and how much equipment, and what changed because of you. Numbers carry over. Acronyms and unit names do not.
>
> Each job you apply for later gets a targeted copy cut from the master, aimed at the words in that posting. Your LinkedIn profile comes from the same master, so the two always agree.

### VA benefits: what to do while you are still in

Was "VA Benefits Quick Start". Topic: VA benefits (category VA Benefits).

> Set up your VA.gov sign-in about a year out, with Login.gov or ID.me. Your claim, your VA letters and your claim status all live there.
>
> Book your retirement physical early, for about 6 months before your EAS. Appointments fill up, and the physical has to be done while you are still on active duty.
>
> File your disability claim 180 to 90 days before your EAS, through Benefits Delivery at Discharge. Gather your medical and dental records first, list every condition, and work with an accredited VSO, who helps you file for free. The VA Rating Navigator shows how VA rates each condition from the regulation itself, so you know what the exam will look for.
>
> You get your DD-214 the day your terminal leave starts. Send your VSO a copy then. VA alone decides your rating.

### Planning for SkillBridge

Was "SkillBridge Planning". Topic: SkillBridge (category SkillBridge).

> SkillBridge lets you spend up to your last 180 days of service training or working with a civilian employer, while you are still paid as a Marine. It takes planning.
>
> About 18 months out, decide whether you want it. You need TRS done to apply.
>
> About 14 months out, talk to the program contacts and the providers you are interested in, so you know your command's requirements and each provider's timeline.
>
> About a year out, get your command's written endorsement, then submit the complete package.
>
> If it is approved, you can start as early as 180 days before your EAS, when the timeline, the provider and your command all line up. The Marine Corps policy and the DoD list of approved programs are linked under this topic.

## The links

Every link was opened on 2026-12-12. "Could not check" means the site turns away automated checks (the Marine Corps, DFAS, MCCS, BLS and Glassdoor all do), not that it is broken: please open those once. Each line: the link, what the check found, and the fix.

- **link-0001** "Register for VA website" (https://va.gov/): works, forwards to www.va.gov/. Fix: retitle "VA.gov: set up your sign-in", new address https://www.va.gov/ (checked: works).
- **link-0002** "Register for login.gov - will need this to access sites after retirement" (https://login.gov/): works. Fix: retitle "Login.gov: the sign-in many federal sites need after you retire".
- **link-0003** "eBenefits" (https://eauth.va.gov/ebenefits/profilepostauth): works, forwards to login.va.gov. Fix: **Remove.** VA retired eBenefits; VA.gov covers it.
- **link-0004** "TRS Transition Guide" (https://ppr-quantico.libguides.com/MCCSQuantico/): page not found. Fix: **Remove.** Page not found.
- **link-0005** "TRS Readiness" (https://quantico.usmc-mccs.org/marine-family-support/transition-readiness): could not check: the site blocks automated checks; please open it once. Fix: retitle "MCCS Quantico: Transition Readiness".
- **link-0006** "Marine For Life Cycle" (https://quantico.usmc-mccs.org/about/marine-for-life-cycle): could not check: the site blocks automated checks; please open it once. Fix: retitle "MCCS Quantico: Marine For Life Cycle".
- **link-0007** "DoD Transition Assistance Program" (https://www.dodtap.mil/dodtap/app/home): works. Fix: retitle "DoD Transition Assistance Program (DoD TAP)".
- **link-0008** "DoD Transition Assistance Products" (https://www.dvidshub.net/unit/DoDTAP): page not found. Fix: **Remove.** Page not found.
- **link-0009** "US Army Transition resources" (https://myarmybenefits.us.army.mil/): works. Fix: retitle "MyArmyBenefits (for Army members)".
- **link-0010** "M&RA Separation & Retirement Branch" (https://www.manpower.usmc.mil/webcenter/portal/MMSR): does not load (ENOTFOUND). Fix: **Remove.** The site no longer exists; link-0011 is the branch's page.
- **link-0011** "M&RA Retired Services" (https://www.manpower.marines.mil/Manpower-Management/Separation-and-Retirement/): could not check: the site blocks automated checks; please open it once. Fix: retitle "Separation and Retirement Branch (MMSR)".
- **link-0012** "Tricare" (https://www.tricare.mil/): works. Fix: retitle "TRICARE: when you retire", new address https://www.tricare.mil/LifeEvents/Retiring (checked: works).
- **link-0013** "Retiree Dental & Vision Plans" (https://www.benefeds.com/programs): works, forwards to www.benefeds.gov/programs. Fix: retitle "BENEFEDS: FEDVIP dental and vision", new address https://www.benefeds.gov/programs (checked: works).
- **link-0014** "Veterans Benefits" (https://benefits.va.gov/benefits/): works. Fix: retitle "Veterans Benefits Administration".
- **link-0015** "38 CFR - VA Rating Scale" (https://www.benefits.va.gov/WARMS/bookc.asp): page not found. Fix: retitle "38 CFR Part 4: the VA rating schedule", new address https://www.ecfr.gov/current/title-38/chapter-I/part-4 (checked: works).
- **link-0016** "Benefits Delivery at Discharge Info" (https://error.vba.va.gov/BENEFITS/benefits-delivery-discharge-program.asp): works. Fix: retitle "VA: file before you separate (Benefits Delivery at Discharge)", new address https://www.va.gov/disability/how-to-file-claim/when-to-file/pre-discharge-claim/ (checked: works).
- **link-0017** "Veterans Homes Info" (https://www.nasvh.org/): works, forwards to nasvh.org/. Fix: retitle "State Veterans Homes".
- **link-0018** "Help understand VA benefits" (https://militarydisabilitymadeeasy.com/): works, forwards to vaclaimsinsider.com/. Fix: retitle "VA: find a free accredited VSO or representative", new address https://www.va.gov/get-help-from-accredited-representative/ (checked: works).
- **link-0019** "Manage VA Health" (https://www.myhealth.va.gov/mhv-portal-web/home): works, forwards to www.va.gov/health-care/manage-health/. Fix: retitle "My HealtheVet: manage your VA health care", new address https://www.va.gov/health-care/manage-health/ (checked: works).
- **link-0020** "Retired Pay Calculator" (https://militarypay.defense.gov/): could not check: the site blocks automated checks; please open it once. Fix: retitle "DoD military pay and retirement calculators (official)".
- **link-0021** "ACP Mentorship" (https://www.acp-usa.org/): works. Fix: retitle "American Corporate Partners: a free mentor".
- **link-0022** "Financial Management resource" (https://smartasset.com/): works. Fix: retitle "SmartAsset: financial calculators".
- **link-0023** "National Resource Directory" (https://www.nrd.gov/): works, forwards to nrd.gov/. Fix: keep.
- **link-0024** "Retirement Benefit info" (https://www.moaa.org/): works. Fix: retitle "MOAA: retirement and benefits guidance".
- **link-0025** "Boots to Suits - Get 2 free suits" (https://bootstosuits.org/): works. Fix: retitle "Boots to Suits: two free suits".
- **link-0026** "USMC SkillBridge Policy" (https://www.marines.mil/News/Publications/MCPEL/Electronic-Library-Display/Article/3251254/navmc-17002a/): could not check: the site blocks automated checks; please open it once. Fix: retitle "USMC SkillBridge policy (NAVMC 1700.2A)".
- **link-0027** "DoD SkillBridge Program" (https://skillbridge.osd.mil/): works, forwards to www.skillbridge.mil/. Fix: retitle "DoD SkillBridge: programs and providers", new address https://www.skillbridge.mil/ (checked: works).
- **link-0028** "Onward to Opportunity" (https://ivmf.syracuse.edu/): works. Fix: retitle "Onward to Opportunity (Syracuse IVMF)".
- **link-0029** "Help" (https://www.onetonline.org/): works. Fix: retitle "O*NET OnLine: what civilian jobs involve".
- **link-0030** "Help decide what you want to do for a living" (https://www.mynextmove.org/vets/): works. Fix: retitle "My Next Move for Veterans: match your MOS to careers".
- **link-0031** "Salary research" (https://www.bls.gov/oes): could not check: the site blocks automated checks; please open it once. Fix: retitle "BLS: pay by occupation and area", new address https://www.bls.gov/oes/ (could not check; please open it once).
- **link-0032** "Salary research" (https://www.salary.com/): works. Fix: retitle "Salary.com: salary research".
- **link-0033** "Salary research" (https://www.glassdoor.com/Salaries/know-your-worth.htm): could not check: the site blocks automated checks; please open it once. Fix: retitle "Glassdoor: know your worth".
- **link-0034** "Salary research" (https://www.calculator.net/salary-calculator.html): works. Fix: **Remove.** A pay converter, not salary research.
- **link-0035** "Salary research" (https://mil2fedjobs/): does not load (ENOTFOUND). Fix: **Remove.** Not a working address; link-0043 is the same site.
- **link-0036** "Take keywords from job announcement and put in this site" (https://tagcrowd.com/): works. Fix: retitle "TagCrowd: see the words a posting repeats".
- **link-0037** "Career exploration" (https://www.careeronestop.org/): works. Fix: retitle "CareerOneStop: career exploration".
- **link-0038** "1 free photo" (https://www.portraitsforpatriots.org/): works, forwards to portraitsforpatriots.org/. Fix: retitle "Portraits for Patriots: a free professional photo", new address https://portraitsforpatriots.org/ (checked: works).
- **link-0039** "Connects employers with veterans | job fair opportunities" (https://www.corporategray.com/): works. Fix: retitle "Corporate Gray: veteran job fairs".
- **link-0040** "Apprenticeship resources" (https://www.apprenticeship.gov/): works. Fix: retitle "Apprenticeship.gov".
- **link-0041** "Job seeking site" (https://www.theladders.com/): could not check: the site blocks automated checks; please open it once. Fix: retitle "The Ladders: job board".
- **link-0042** "Federal Jobs" (https://federalgovernmentjobs.us/): works. Fix: retitle "USAJOBS: federal jobs", new address https://www.usajobs.gov/ (checked: works).
- **link-0043** "Military to federal jobs" (https://www.dllr.state.md.us/mil2fedjobs): works. Fix: retitle "Mil2FedJobs: federal jobs that match your MOS", new address https://www.dllr.state.md.us/mil2fedjobs/ (checked: works).
- **link-0044** "Survivor Benefit Program" (https://calculators.navymutual.org/default.aspx): does not load (UND_ERR_CONNECT_TIMEOUT). Fix: retitle "DFAS: the Survivor Benefit Plan", new address https://www.dfas.mil/RetiredMilitary/provide/sbp/ (could not check; please open it once).
- **seed-skillbridge** "SkillBridge Program" (https://skillbridge.osd.mil/): works, forwards to www.skillbridge.mil/. Fix: **Remove.** Repeats link-0027.
- **seed-va-portal** "VA Benefits Portal" (https://www.va.gov/): works. Fix: **Remove.** Repeats link-0001.

Two links from the first setup (migration 0008) stay as they are: GI Bill Comparison Tool and ClearanceJobs.

## For Brandon to check

1. The topic intros and the four articles.
2. The links marked "could not check": open each once, especially the new DFAS SBP address (link-0044) and the MMSR page (link-0011).
3. link-0018 used to go to militarydisabilitymadeeasy.com, which now forwards to VA Claims Insider, a paid claims coaching company that is not VA accredited. The fix points to VA's page for finding a free accredited VSO, which matches the VA tool's notice.
4. link-0042 "Federal Jobs" went to federalgovernmentjobs.us, a third-party listing site. The fix points to USAJOBS, which the plan step for federal jobs already names.
5. Keep or drop SmartAsset (link-0022) and The Ladders (link-0041)? Both are commercial sites. Kept for now.
6. MCCS Quantico links (link-0005, link-0006) are for Quantico. Marines at other bases have their own MCCS pages. Kept for now.
