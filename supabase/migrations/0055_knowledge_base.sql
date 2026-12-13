-- The Knowledge Base review (docs/content-review/knowledge-base.md).
--
-- 1. The four one-line stub articles become real articles (lib/knowledge/articles.ts),
--    matched by their old titles. Run twice, the second run changes nothing.
-- 2. library_links follows the curated file (data/milvector_library_links.json):
--    fixed titles and addresses, and the removed links deleted.
--
-- Before this runs, the site already shows the fixed links (the curated file
-- wins on every page and in reminder emails) and the old stub articles.

-- 1. Articles
update public.knowledge_articles set title = 'How your plan is timed', category = 'Transition Planning', content = $kb$My Plan counts back from your EAS. Add the day your terminal leave or PTAD starts and your ceremony date to your profile, and the steps that hang on them move to fit: checkout and your DD-214 count from the day your terminal leave starts, and the ceremony steps count from your ceremony date.

Each step opens on a date and stays open for a while, and some wait for another step first. Your retirement request, for one, opens 18 months out and stays open until 12 months out. The rule is no more than 18 and no less than 6 months before your date.

Start with TRS. SkillBridge needs it done, and it is a good idea before you submit your retirement request. Capstone comes about a year out, and it has to be done before your outbound interview at 6 months.

If you are separating rather than retiring, the retirement-only steps (the ceremony, Appendix J, SBP and retiree TRICARE) do not show. Tap any step to see what it takes, the tool that helps, and where to read more.$kb$
where title in ('Build Your Transition Timeline', 'How your plan is timed');

update public.knowledge_articles set title = 'How to translate your MOS into civilian language', category = 'Military to Civilian Translation', content = $kb$Hiring managers do not know what your MOS or your billet means. Translating is saying the same work in the words their job postings use.

Start with the jobs. The MOS Translator shows the civilian roles your experience fits and the keywords each one uses. O*NET and My Next Move for Veterans show what those jobs involve day to day.

Then write it once, in full. Your master resume holds every billet, deployment, school and award in civilian terms: what you were responsible for, how many people and how much equipment, and what changed because of you. Numbers carry over. Acronyms and unit names do not.

Each job you apply for later gets a targeted copy cut from the master, aimed at the words in that posting. Your LinkedIn profile comes from the same master, so the two always agree.$kb$
where title in ('How to Translate MOS into Civilian Language', 'How to translate your MOS into civilian language');

update public.knowledge_articles set title = 'VA benefits: what to do while you are still in', category = 'VA Benefits', content = $kb$Set up your VA.gov sign-in about a year out, with Login.gov or ID.me. Your claim, your VA letters and your claim status all live there.

Book your retirement physical early, for about 6 months before your EAS. Appointments fill up, and the physical has to be done while you are still on active duty.

File your disability claim 180 to 90 days before your EAS, through Benefits Delivery at Discharge. Gather your medical and dental records first, list every condition, and work with an accredited VSO, who helps you file for free. The VA Rating Navigator shows how VA rates each condition from the regulation itself, so you know what the exam will look for.

You get your DD-214 the day your terminal leave starts. Send your VSO a copy then. VA alone decides your rating.$kb$
where title in ('VA Benefits Quick Start', 'VA benefits: what to do while you are still in');

update public.knowledge_articles set title = 'Planning for SkillBridge', category = 'SkillBridge', content = $kb$SkillBridge lets you spend up to your last 180 days of service training or working with a civilian employer, while you are still paid as a Marine. It takes planning.

About 18 months out, decide whether you want it. You need TRS done to apply.

About 14 months out, talk to the program contacts and the providers you are interested in, so you know your command's requirements and each provider's timeline.

About a year out, get your command's written endorsement, then submit the complete package.

If it is approved, you can start as early as 180 days before your EAS, when the timeline, the provider and your command all line up. The Marine Corps policy and the DoD list of approved programs are linked under this topic.$kb$
where title in ('SkillBridge Planning', 'Planning for SkillBridge');

-- 2. Links: fixed titles and addresses
update public.library_links set title = 'VA.gov: set up your sign-in', category = 'Registration', url = 'https://www.va.gov/' where external_id = 'link-0001';
update public.library_links set title = 'Login.gov: the sign-in many federal sites need after you retire', category = 'Registration', url = 'https://login.gov/' where external_id = 'link-0002';
update public.library_links set title = 'MCCS Quantico: Transition Readiness', category = 'TRS', url = 'https://quantico.usmc-mccs.org/marine-family-support/transition-readiness' where external_id = 'link-0005';
update public.library_links set title = 'MCCS Quantico: Marine For Life Cycle', category = 'TRS', url = 'https://quantico.usmc-mccs.org/about/marine-for-life-cycle' where external_id = 'link-0006';
update public.library_links set title = 'DoD Transition Assistance Program (DoD TAP)', category = 'TRS', url = 'https://www.dodtap.mil/dodtap/app/home' where external_id = 'link-0007';
update public.library_links set title = 'MyArmyBenefits (for Army members)', category = 'TRS', url = 'https://myarmybenefits.us.army.mil/' where external_id = 'link-0009';
update public.library_links set title = 'Separation and Retirement Branch (MMSR)', category = 'Appendix J Submission', url = 'https://www.manpower.marines.mil/Manpower-Management/Separation-and-Retirement/' where external_id = 'link-0011';
update public.library_links set title = 'TRICARE: when you retire', category = 'Medical', url = 'https://www.tricare.mil/LifeEvents/Retiring' where external_id = 'link-0012';
update public.library_links set title = 'BENEFEDS: FEDVIP dental and vision', category = 'Medical', url = 'https://www.benefeds.gov/programs' where external_id = 'link-0013';
update public.library_links set title = 'Veterans Benefits Administration', category = 'VA Reference', url = 'https://benefits.va.gov/benefits/' where external_id = 'link-0014';
update public.library_links set title = '38 CFR Part 4: the VA rating schedule', category = 'VA Reference', url = 'https://www.ecfr.gov/current/title-38/chapter-I/part-4' where external_id = 'link-0015';
update public.library_links set title = 'VA: file before you separate (Benefits Delivery at Discharge)', category = 'VA Reference', url = 'https://www.va.gov/disability/how-to-file-claim/when-to-file/pre-discharge-claim/' where external_id = 'link-0016';
update public.library_links set title = 'State Veterans Homes', category = 'VA Reference', url = 'https://www.nasvh.org/' where external_id = 'link-0017';
update public.library_links set title = 'VA: find a free accredited VSO or representative', category = 'VA Reference', url = 'https://www.va.gov/get-help-from-accredited-representative/' where external_id = 'link-0018';
update public.library_links set title = 'My HealtheVet: manage your VA health care', category = 'VA Reference', url = 'https://www.va.gov/health-care/manage-health/' where external_id = 'link-0019';
update public.library_links set title = 'DoD military pay and retirement calculators (official)', category = 'Retiree Pay', url = 'https://militarypay.defense.gov/' where external_id = 'link-0020';
update public.library_links set title = 'American Corporate Partners: a free mentor', category = 'Transition Planning', url = 'https://www.acp-usa.org/' where external_id = 'link-0021';
update public.library_links set title = 'SmartAsset: financial calculators', category = 'Transition Planning', url = 'https://smartasset.com/' where external_id = 'link-0022';
update public.library_links set title = 'National Resource Directory', category = 'Transition Planning', url = 'https://www.nrd.gov/' where external_id = 'link-0023';
update public.library_links set title = 'MOAA: retirement and benefits guidance', category = 'Transition Planning', url = 'https://www.moaa.org/' where external_id = 'link-0024';
update public.library_links set title = 'Boots to Suits: two free suits', category = 'Transition Planning', url = 'https://bootstosuits.org/' where external_id = 'link-0025';
update public.library_links set title = 'USMC SkillBridge policy (NAVMC 1700.2A)', category = 'SkillBridge', url = 'https://www.marines.mil/News/Publications/MCPEL/Electronic-Library-Display/Article/3251254/navmc-17002a/' where external_id = 'link-0026';
update public.library_links set title = 'DoD SkillBridge: programs and providers', category = 'SkillBridge', url = 'https://www.skillbridge.mil/' where external_id = 'link-0027';
update public.library_links set title = 'Onward to Opportunity (Syracuse IVMF)', category = 'SkillBridge', url = 'https://ivmf.syracuse.edu/' where external_id = 'link-0028';
update public.library_links set title = 'O*NET OnLine: what civilian jobs involve', category = 'Job Seeking', url = 'https://www.onetonline.org/' where external_id = 'link-0029';
update public.library_links set title = 'My Next Move for Veterans: match your MOS to careers', category = 'Job Seeking', url = 'https://www.mynextmove.org/vets/' where external_id = 'link-0030';
update public.library_links set title = 'BLS: pay by occupation and area', category = 'Job Seeking', url = 'https://www.bls.gov/oes/' where external_id = 'link-0031';
update public.library_links set title = 'Salary.com: salary research', category = 'Job Seeking', url = 'https://www.salary.com/' where external_id = 'link-0032';
update public.library_links set title = 'Glassdoor: know your worth', category = 'Job Seeking', url = 'https://www.glassdoor.com/Salaries/know-your-worth.htm' where external_id = 'link-0033';
update public.library_links set title = 'TagCrowd: see the words a posting repeats', category = 'Job Seeking', url = 'https://tagcrowd.com/' where external_id = 'link-0036';
update public.library_links set title = 'CareerOneStop: career exploration', category = 'Job Seeking', url = 'https://www.careeronestop.org/' where external_id = 'link-0037';
update public.library_links set title = 'Portraits for Patriots: a free professional photo', category = 'Job Seeking', url = 'https://portraitsforpatriots.org/' where external_id = 'link-0038';
update public.library_links set title = 'Corporate Gray: veteran job fairs', category = 'Job Seeking', url = 'https://www.corporategray.com/' where external_id = 'link-0039';
update public.library_links set title = 'Apprenticeship.gov', category = 'Job Seeking', url = 'https://www.apprenticeship.gov/' where external_id = 'link-0040';
update public.library_links set title = 'The Ladders: job board', category = 'Job Seeking', url = 'https://www.theladders.com/' where external_id = 'link-0041';
update public.library_links set title = 'USAJOBS: federal jobs', category = 'Job Seeking', url = 'https://www.usajobs.gov/' where external_id = 'link-0042';
update public.library_links set title = 'Mil2FedJobs: federal jobs that match your MOS', category = 'Job Seeking', url = 'https://www.dllr.state.md.us/mil2fedjobs/' where external_id = 'link-0043';
update public.library_links set title = 'DFAS: the Survivor Benefit Plan', category = 'Estate Planning', url = 'https://www.dfas.mil/RetiredMilitary/provide/sbp/' where external_id = 'link-0044';

-- 2. Links: removed
-- link-0003: VA retired eBenefits; VA.gov covers it.
delete from public.library_links where external_id = 'link-0003';
-- link-0004: Page not found.
delete from public.library_links where external_id = 'link-0004';
-- link-0008: Page not found.
delete from public.library_links where external_id = 'link-0008';
-- link-0010: The site no longer exists; link-0011 is the branch's page.
delete from public.library_links where external_id = 'link-0010';
-- link-0034: A pay converter, not salary research.
delete from public.library_links where external_id = 'link-0034';
-- link-0035: Not a working address; link-0043 is the same site.
delete from public.library_links where external_id = 'link-0035';
-- seed-skillbridge: Repeats link-0027.
delete from public.library_links where external_id is null and title = 'SkillBridge Program' and category = 'Employment';
-- seed-va-portal: Repeats link-0001.
delete from public.library_links where external_id is null and title = 'VA Benefits Portal' and category = 'VA Benefits';
