# Demo video script (target 2:30, hard cap 3:00)

Judges shortlist the Top 100 by this video, so the first 20 seconds must show the product working.
Record the live site (http://raunakmonda.me/petfinder-longstay-sponsor/) at 1280×800 with QuickTime
(File → New Screen Recording) and voice-over. Upload to YouTube as Unlisted or Public, then paste the link into the writeup.

| Time | Screen | Say (roughly) |
|---|---|---|
| 0:00–0:20 | Gallery, scroll slowly | "Some rescue pets wait months for a home, and they cost the most to care for. Long Stay Sponsors finds the pets most likely to wait over 100 days and lets donors sponsor their stay." |
| 0:20–0:55 | Click the top pet (Goldie, 79%) | "This is a real listing from the PetFinder dataset. The model gives Goldie a 79% chance of still waiting after 100 days. Here's the expected care cost, and here are the reasons: her age, the listing details, words in her description." |
| 0:55–1:20 | Pick RM 20/mo, type an email, click Sponsor (demo) | "A donor picks a monthly amount. In this demo the checkout is simulated: no card, no money moves. In production the payment goes straight to the verified rescuer." |
| 1:20–1:55 | Score a listing: fill a weak listing (no photos, short description), then improve it | "Rescuers can score a listing before posting it. With no photos and a one-line description the risk is high. Add photos and a fuller description and it drops: that's advice they can act on." |
| 1:55–2:25 | How it works page (metrics table, calibration) | "The model is a logistic regression on listing fields and description text, validated with cross-validation grouped by rescuer: AUC 0.75, and the riskiest 20% it flags are long-stayers 58% of the time, about twice the base rate. It runs entirely in your browser, so hosting costs nothing." |
| 2:25–2:40 | Back to gallery | "Near-zero running cost, money aimed at the pets who need it longest. Code and notebook are linked below." |

Tips: hide bookmarks bar, zoom browser to 110%, close other tabs, keep the cursor still while talking.
