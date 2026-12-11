# PM checklist and ratings

The living list of everything the brief asks of the Product Manager, with where each item stands and how well it's done. Update it whenever something moves, and add a line to the changelog at the bottom.

**Last updated:** Fri 11 Dec 2026, morning (IST) · **Repo:** `hnimje14/venxr_pune`, folder `PM/` · **Go-live:** Fri 11 Dec, 2:00 PM

## How to read it

- **Scope:** how much the task matters, from the brief.
  - **Must:** a named deliverable, part of the definition of done, or a grading criterion.
  - **Should:** asked for in the timeline or strongly implied.
  - **Nice:** polish.
- **Area weight:** the PM grading weights from brief §7.
- **Score:** how well it's done right now.
  - **5** done, checked, nothing missing
  - **4** done, small gaps
  - **3** half done, or done but out of date
  - **2** started, or badly out of date
  - **1** not started
  - **N/A** can't happen yet (Friday)
- **Status:** ✅ done · 🟡 partial · ⚠️ needs fixing · ❌ not done · ⏳ Friday

## Summary

**Area score** = average of its rated tasks, with Must counted ×2, Should ×1, Nice ×0.5 (N/A and unrated tasks left out). **Total** = area scores × the brief's weights. Sections 6–7 aren't PM grading areas; they feed the "Both" criteria and protect everything else.

| Area (weight) | Score | Main reason |
|---|---|---|
| Prioritisation & scope (25%) | **4.8** | Every scope change is logged (#1–#36); the PRD shows P0 first, then what was built once it was green |
| User understanding (20%) | **4.3** | Flows match the build; 2 HR and 2 employees interviewed (brief suggests 3–4 employees) |
| Design quality (20%) | **4.2** | Figma now holds the as-built screens from the live app; Admin and Documents screens still to capture |
| Specs & communication (15%) | **3.3** | Criteria now cover everything built; nobody outside the team has reviewed the PM docs yet |
| Launch & adoption (20%) | **3.6** | Launch plan and guide match the build; HR data and the UAT sheet still to update; adoption happens today |
| **Weighted total** | **≈ 4.1 / 5** | Back up from ≈ 3.4 now the docs match the build. Next gains: employee interviews, mentor review, Figma refresh, UAT |

---

## 1. Prioritisation & scope (25%)

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 1.1 | P0 scope with reasons | Must | ✅ | 5 | PRD §4 | — | — |
| 1.2 | PRD: problem, users, scope, stories, metrics, matrix | Must | ✅ | 5 | PRD matches the build: password sign-in (#33), auto check-out (#34), M5/salary stories, scope table shows what was built after P0 went green | Fill the cover fields (team, PE, mentor, kick-off time) | PM |
| 1.3 | Cut modules designed (M4, M5, M8, M9) | Must | ✅ | 4 | `p2-designs.md`: M4, M5, M8 now built (differences noted); M9 is the live spec. No Figma hero screen for M9 | Figma hero screen for M9 if time allows | Claude |
| 1.4 | Scope changes logged when reality changes | Must | ✅ | 5 | Decisions #1–#36, incl. password sign-in (#33), auto check-out (#34), 3 tabs + menu (#35), salary (#36) | Confirm #36's reason with HR | PM |
| 1.5 | Access matrix changes explained | Must | ✅ | 5 | PRD §3 table | Add "single super-admin" (`0010`) if it changes the matrix | PM |
| 1.6 | Plan for slipping (cut order) | Should | ✅ | 5 | Launch plan §2, used in the PE's implementation map | — | — |

## 2. User understanding (20%)

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 2.1 | Interview 3–4 employees + HR | Must | 🟡 | 4 | Interviewed 2 HR people and 2 employees on Thu (the mentor wasn't present); PRD §2 | Talk to 1–2 more employees during UAT and add what they say to PRD §2 | PM |
| 2.2 | Flows for all four roles | Must | 🟡 | 4 | `user-flows.md` matches the build (3 tabs + menu, password, auto check-out, expenses, nominations). FigJam regularisation and navigation diagrams still show Thursday's version | Update the two FigJam diagrams | Claude |
| 2.3 | Edge cases (half days, missed punches, manager on leave) | Must | ✅ | 5 | PRD §6, flows; auto check-out added (F-E3, AC-M1-29) | — | — |

## 3. Design quality (20%)

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 3.1 | Wireframes | Should | 🟡 | 3 | Skipped on purpose (decision #12) | Be ready to explain | PM |
| 3.2 | Hi-fi screens for every P0 module | Must | ✅ | 4 | Figma page "Screens · as built (Fri 11 Dec)": 12 screens captured from the live app (sign-in, home ×2, attendance, leave, WFH, expenses, notifications, Company today, org chart, approvals, team). Thursday's designs kept as superseded. Admin screens (offices, leave setup) not captured: they need an HR or super-admin sign-in | Capture the Admin screens with an HR sign-in | Claude |
| 3.3 | Venxr theme (Appendix A) | Must | 🟡 | 4 | Colours, fonts, pills, icons fine. Spacing off the 8 px grid; logo now added in app (`dcd0160`) | Spacing fix in Figma | Claude |
| 3.4 | Few taps for daily actions | Must | ✅ | 5 | Tap counts in user flows | Re-check with the 3-tab nav on a phone | PM |
| 3.5 | P1 designs (org chart, policies) | Should | 🟡 | 3 | Org chart captured from the built app; policies not yet | Capture Documents | Claude |
| 3.6 | Figma links in the PRD | Must | ✅ | 5 | PRD header | — | — |

## 4. Specs & communication (15%)

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 4.1 | Acceptance criteria the PE can build from | Must | ✅ | 5 | Sign-in (M0-01/02), password reset (M0-07), salary (M0-08), auto check-out (M1-29), nominations (M4-05), expenses (M5-02…05), traceability rows for M4/M5 | — | — |
| 4.2 | PM ↔ PE agreement on what's built | Must | 🟡 | 4 | The PE's changes are now logged (#33–#36) | 10-min sync with Harshal: confirm #36 and anything else coming | PM + PE |
| 4.3 | Mentor/senior reviews PRD v1 + flows (due Day 1 end) | Must | ❌ | 1 | **Overdue.** Drive folder is still private | Share the Drive folder + Figma files tonight | PM |
| 4.4 | Daily stand-up with the mentor | Should | — | — | Not recorded | Note 3 lines per stand-up | PM |

## 5. Launch & adoption (20%)

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 5.1 | Launch plan (who first, how, feedback) | Must | ✅ | 4 | Password handout, demo-data cleanup, dry run rows for HR regularisation, password reset, expenses, auto check-out | Fill the feedback log during UAT | PM |
| 5.2 | UAT script + results sheet | Must | ⚠️ | 3 | Dry run + 51 criteria in the Drive sheet. DR-01 says "sign in with code"; no rows for auto check-out, org chart, password reset | Update the sheet | Claude |
| 5.3 | One-page how-to-start guide | Must | ✅ | 5 | Password sign-in, pop-ups, auto check-out wording, expenses | Fill the PE's name | PM |
| 5.4 | Real HR data (office, reporting lines, quotas, WFH limit) | Must | 🟡 | 2 | Not confirmed | Chase HR first thing Friday | PM |
| 5.5 | Build ready for the dry run (S0–S7) | Must | 🟡 | 4 | S0–S7 committed (team views + CSV in `8954842`). The PE's progress tracker is empty, so no gate is confirmed on phones | Ask the PE to fill the tracker; PM runs DR-01…16 at 08:00 | PE + PM |
| 5.6 | UAT with employees + feedback | Must | ⏳ | N/A | Friday 10:00–13:30 | — | PM |
| 5.7 | ≥10 users, ≥2 teams, GPS check-in, 1 approved request | Must | ⏳ | N/A | Friday | — | PM + PE |

## 6. Demo, retro & ground rules

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 6.1 | Demo script + slides | Must | ✅ | 4 | Script and slides tell "P0 first, then more once green"; regularisation by HR; next phase = M9 | Fill names and launch numbers after UAT | PM |
| 6.2 | Q&A prep (incl. the PE's area) | Must | ✅ | 5 | Answers for "why so much?", passwords, auto check-out privacy, salary | — | — |
| 6.3 | Honest retro | Must | ⏳ | N/A | Template ready | — | Both |
| 6.4 | AI-use statement + PM walkthrough | Must | ✅ | 4 | Walkthrough answers match today's rules (14 days, HR decides, passwords) | Do the 20-min walkthrough | PM |
| 6.5 | **Data & consent: collect only what's needed, honest consent screen** | Must | ✅ | 4 | Consent sheet, settings card, guide, PRD and AC-M1-04/14/29 all say: read at check-in/out and while checked in with the app open; stored only at check-in/out | Settings-card wording needs a deploy to go live | PE |
| 6.6 | Cover fields (team, PE, mentor, kick-off time) | Nice | ✅ | 4 | Team Nahush Kale & Harshal Nimje, PE Harshal Nimje, mentor Rakshit (PRD, README, guide, slides) | Add the kick-off time | PM |

## 7. Housekeeping

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 7.1 | One repo, one current copy of each doc | Should | 🟡 | 3 | All PM work in `venxr_pune/PM/` with an index ([README](README.md)) ✅. Drive still has a duplicate old "Decision log"; some Drive docs and the Figma spec link to the old repo | Delete the old Drive decision log; Claude re-points links | PM + Claude |
| 7.2 | One working folder per person | Should | ⚠️ | 2 | The build continues in `~/Venxr_App` while `~/venxr_pune` is the new clone. Both push to the same repo | Pick one folder each; work on branches | PM + PE |

---

## Top 5 for tonight / first thing Friday

1. **Decide auto check-out vs the consent promise** (6.5). It's a privacy issue, and the brief grades it.
2. **Share Drive and Figma with your senior** (4.3). The Day-1 review is overdue.
3. **Log decisions #15–#17** (1.4) with the PE: password sign-in, auto check-out, 3-tab navigation. Claude then updates the PRD, criteria, guide, launch plan and UAT sheet.
4. **Interview 3 employees** (2.1). This is the biggest single gain in user understanding.
5. **Chase HR data** (5.4) and ask the PE to fill the progress tracker before the 08:00 dry run (5.5).

## Changelog

| When | Change | Total |
|---|---|---|
| Thu 10 Dec, 14:30 | First audit against the brief | ≈ 3.6 |
| Thu 10 Dec, 15:00 | Access matrix, P2 specs, UAT sheet, slides, AI-use note, 7 more P0 screens | ≈ 3.9 |
| Thu 10 Dec, 15:20 | PE's implementation map confirmed to follow the specs | ≈ 3.95 |
| Thu 10 Dec, 21:45 | Re-rated after moving to `venxr_pune`: build added password sign-in, auto check-out, 3-tab nav, org chart; PM docs now out of date in those places | ≈ 3.4 |
| Thu 10 Dec, 22:00 | All PM files moved from `docs/product/` to `PM/`, with a README index of repo, Drive and Figma items | ≈ 3.4 |
| Fri 11 Dec, morning | Docs brought up to the build: decisions #34–#36; PRD scope and stories; criteria for password reset, salary, auto check-out, nominations and expenses; flows (3 tabs + menu, expenses, nominations); launch plan (passwords, cleanup, dry run); demo script, Q&A and slides; P2 designs reframed around M9; AI walkthrough; consent wording. Still open: Figma/FigJam, employee interviews, mentor review, UAT | ≈ 3.9 |
| Fri 11 Dec, late morning | Names filled (team Nahush Kale & Harshal Nimje, PE Harshal Nimje, mentor Rakshit); interviews recorded as 2 HR + 2 employees; Figma "Screens · as built" page with 12 captured screens; FigJam flows updated; all PM docs re-uploaded to Drive | ≈ 4.1 |
