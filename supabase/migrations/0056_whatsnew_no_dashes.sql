-- Three published What's New entries were written with em dashes, which the
-- project's writing rule does not allow. Each body is rewritten, not just
-- the character swapped, and WHATSNEW.md carries the same text. A row is changed only while its body is still the
-- original, so wording the admin edited on the portal is left alone. Run
-- twice, the second run changes nothing. Titles are unchanged, so the
-- What's New publisher does not add them again.

update public.product_updates set body = $wn$You can now upload an award Summary of Action (or citation), and the Master Resume Builder folds its scope and impact into the right role. It never double-counts what your FITREPs already cover. Upload the Summary of Action if you have it; the citation works too.$wn$
where title = $wn$Add your awards to your Master Resume$wn$ and body = $wn$You can now upload an award Summary of Action (or citation) and the Master Resume Builder folds its scope and impact into the right role — without double-counting what your FITREPs already cover. Upload the Summary of Action if you have it; the citation works too.$wn$;

update public.product_updates set body = $wn$If you have a master resume saved, the Decoder now compares the posting against your actual background. It shows where you match and the real gaps, then gives a straight go, stretch or not-worth-it recommendation. No master resume yet? It will tell you, and you can build one first.$wn$
where title = $wn$Job Description Decoder now reads your real fit$wn$ and body = $wn$If you have a master resume saved, the Decoder now compares the posting against your actual background and gives you an honest fit read — where you match, the real gaps, and a straight go / stretch / not-worth-it recommendation. No master resume yet? It will tell you, and you can build one first.$wn$;

update public.product_updates set body = $wn$Targeted resumes now come with a candid "read before you send" review that tells you where the resume is weak and how to strengthen it. The tools will never invent a clearance, degree, or metric to match a posting. Your resume stays true to your record.$wn$
where title = $wn$An honest review on every targeted resume$wn$ and body = $wn$Targeted resumes now come with a candid "read before you send" review that tells you where the resume is weak and how to strengthen it. The tools will never invent a clearance, degree, or metric to match a posting — your record stays true to your record.$wn$;
