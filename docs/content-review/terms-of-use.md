# Terms of Use: review sheet

Content sign-off per docs/SHELL_REDESIGN_PRD.md, section 9. Version: `draft-2026-12-08`.

**Status:** hidden. Only the admin account can open /terms; everyone else gets a 404, and the footer link does not appear. You chose counsel review first, so the admin switch also asks you to confirm counsel has read this version.

**Before sign-off:** resolve every bracketed item (the page shows them, and a test refuses a signed-off version that still has one), get counsel's read, then flip the switch on /app/admin.

The text below is copied from `lib/legal/terms.ts`, which is what the page renders. Change it there (or tell Claude), and this sheet is regenerated; `lib/legal/terms.test.ts` fails if the two drift.

## Open items

1. Minimum age (Your account). There is no age check at sign-up today.
2. Liability cap amount (Warranty disclaimer).
3. Governing law: the LLC's state of formation.

## Who we are and what these terms cover

MilVector AI ("MilVector") is a product of Russell Innovation Group LLC ("we" or "us"). These terms cover your use of milvector.org, the MilVector workspace, and every tool in it.

By creating an account or using MilVector, you agree to these terms and to our Privacy Policy. If you do not agree, do not use MilVector.

> **Protects against:** Names the legal entity (Russell Innovation Group LLC) so the agreement is with the LLC, not you personally, and ties in the Privacy Policy. Uses 'a product of' wording because MilVector AI is not a registered trade name.

## Not a government service

MilVector is not affiliated with, endorsed by, or operated by the Department of Defense, the Department of the Navy, the U.S. Marine Corps, the Department of Veterans Affairs, or any other branch or agency. Nothing here is official guidance.

Your command, your installation transition office, and the agencies that run your benefits have the final word. When MilVector and an official source disagree, follow the official source.

> **Protects against:** Stops anyone reading MilVector as official DoD, USMC or VA guidance (a false-endorsement risk, and reliance on the site over an official source).

## Your account

You must be at least [MINIMUM AGE TO CONFIRM] years old to create an account. Keep your sign-in details to yourself; you are responsible for what happens under your account.

Give accurate information. The tools work from what you enter and upload.

> **Protects against:** Sets who may hold an account and puts account security on the account holder. COUNSEL: there is no age check at sign-up today, and some service members are 17. Pick the minimum age, and whether sign-up needs a checkbox.

## AI output can be wrong

MilVector uses artificial intelligence to translate experience, draft resumes, decode job postings, and answer questions. AI can misunderstand, leave things out, or state something false with confidence.

Check everything before you rely on it or send it to anyone: every resume line, figure, date, credential and benefit estimate. You are responsible for what you submit to an employer, an agency or anyone else.

The VA Rating Navigator, the SBP Decision Advisor and the Retirement Pay Calculator give educational information and estimates. They are not legal, financial, tax or medical advice, and they do not decide anything for you.

> **Protects against:** The core reliance disclaimer: AI output can be wrong, the member checks it, and the decision tools are educational, not legal, financial, tax or medical advice. Matches the notices members already confirm in the VA Navigator and SBP Advisor.

## What you upload is yours

You keep ownership of everything you upload or create in MilVector. You give us permission to store it and process it only to run the tools for you, including sending text to the AI service that powers a tool, as the Privacy Policy describes.

You can delete individual files, and you can delete your account in Profile. Deleting your account deletes your records, documents and saved work, as the Privacy Policy describes.

> **Protects against:** Members keep ownership; we take only the permission needed to run the tools (including sending text to OpenAI, as the Privacy Policy says). States that file and account deletion exist (they do: My Files, and Profile, Delete account).

## Never upload classified or controlled information

Do not upload or paste classified information, Controlled Unclassified Information (CUI), operational details, or anything your command has not cleared for release. MilVector is not approved to hold any of it.

Fitness reports and evaluations can contain personal information. MilVector removes Social Security numbers and DoD ID numbers automatically, but you are responsible for what you choose to upload.

> **Protects against:** Puts responsibility for spillage on the uploader: no classified, CUI or uncleared operational material. States the automatic SSN and DoD ID removal the Privacy Policy already describes.

## Acceptable use

Do not use MilVector to break the law, harass anyone, impersonate anyone, post someone else's private information, or misrepresent your service, rank, awards or credentials.

Do not try to break, overload, scrape or get around the limits of the site or its tools, or use them to build a competing product.

In the Community, be civil and keep it useful. We may remove posts and limit or close accounts that break these rules.

> **Protects against:** Gives a basis to remove posts and close accounts (Community moderation already happens on the admin portal), and bars scraping and misrepresenting service, rank or awards.

## Pages you publish

A digital business card or retirement invitation you publish is a public page that anyone with its link can see. Put on it only what you would hand to a stranger. You are responsible for its content, and you can unpublish or delete it at any time.

> **Protects against:** Business cards and retirement invitations are public pages; the member owns what they put on them.

## Changes and availability

MilVector is free and provided as it is. We may change, pause or retire any tool, and the site may be unavailable at times. Keep your own copies of anything important.

We may update these terms. When we make a material change, we will say so on the site before it takes effect. Using MilVector after that means you accept the updated terms.

> **Protects against:** A free service with no uptime promise, the right to change tools, and how changes to these terms are announced.

## Warranty disclaimer and limit of liability

To the fullest extent the law allows, MilVector is provided "as is" and "as available", without warranties of any kind, including any warranty that its output is accurate, complete, or fit for a particular purpose.

To the fullest extent the law allows, Russell Innovation Group LLC is not liable for any indirect, incidental, special or consequential loss, or for any loss that comes from relying on MilVector's output, such as a missed job, a benefit decision, or a submitted document. Because MilVector is free, our total liability for any claim is limited to [LIABILITY CAP TO CONFIRM, placeholder 100 U.S. dollars].

Some places do not allow these limits, so some of them may not apply to you.

> **Protects against:** Warranty disclaimer and a liability cap. COUNSEL: confirm the cap (USD 100 is a placeholder figure for a free service) and that the 'as is' wording holds up where members live.

## Governing law

These terms are governed by the laws of [STATE TO CONFIRM], without regard to its conflict-of-law rules.

> **Protects against:** Which state's law applies. COUNSEL and Brandon: fill in the LLC's state of formation (bracketed).

## Questions

Questions about these terms go through the Support page in your workspace, or the feedback page on the public site.

> **Protects against:** Where questions go. Uses the existing Support and feedback pages rather than publishing an email address.
