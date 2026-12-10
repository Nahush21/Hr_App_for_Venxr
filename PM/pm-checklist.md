# PM checklist and ratings

The living list of everything the brief asks of the Product Manager, with where each item stands and how well it's done. Update it whenever something moves, and add a line to the changelog at the bottom.

**Last updated:** Thu 10 Dec 2026, 22:00 IST · **Repo:** `hnimje14/venxr_pune`, folder `PM/` · **Go-live:** Fri 11 Dec, 2:00 PM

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
| Prioritisation & scope (25%) | **4.1** | Strong scope work, but three build changes aren't logged as decisions (password sign-in, auto check-out, 3-tab nav) |
| User understanding (20%) | **3.3** | Only HR interviewed; flows no longer match the built login and navigation |
| Design quality (20%) | **3.8** | All P0 screens exist, but the app has moved on (3-tab nav, sidebar, Requests hub, password login) and the org chart has no design |
| Specs & communication (15%) | **2.7** | Criteria drive the build, but sign-in criteria are wrong, decisions bypassed the PM, and nobody has reviewed the PM docs yet |
| Launch & adoption (20%) | **2.8** | Plans exist, but the guide and launch plan describe the old sign-in; HR data missing; no build gate confirmed on phones |
| **Weighted total** | **≈ 3.4 / 5** | Was ≈ 3.95 before tonight's build changes. The drop is from the docs drifting out of date, not from lost work |

---

## 1. Prioritisation & scope (25%)

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 1.1 | P0 scope with reasons | Must | ✅ | 5 | PRD §4 | — | — |
| 1.2 | PRD: problem, users, scope, stories, metrics, matrix | Must | ⚠️ | 4 | PRD §5 still says "sign in with a code"; auto check-out listed as out | Update PRD for password sign-in and auto check-out | PM |
| 1.3 | Cut modules designed (M4, M5, M8, M9) | Must | 🟡 | 3 | Written spec in `p2-designs.md`; the Expenses "not built" page in the app matches it. No Figma hero screens | Figma hero screens when the limit resets | Claude |
| 1.4 | Scope changes logged when reality changes | Must | ⚠️ | 3 | Decisions #1–#14 logged. **Not logged:** password sign-in instead of OTP (`5aa77e6`), auto check-out after 30 min outside (`929de37`), 3-tab navigation | Add decisions #15–#17 with reasons | PM + PE |
| 1.5 | Access matrix changes explained | Must | ✅ | 5 | PRD §3 table | Add "single super-admin" (`0010`) if it changes the matrix | PM |
| 1.6 | Plan for slipping (cut order) | Should | ✅ | 5 | Launch plan §2, used in the PE's implementation map | — | — |

## 2. User understanding (20%)

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 2.1 | Interview 3–4 employees + HR | Must | 🟡 | 2 | HR session only (PRD §2) | 5–10 min with 3 employees from 2 teams; send notes | PM |
| 2.2 | Flows for all four roles | Must | ⚠️ | 3 | `user-flows.md` + FigJam. Out of date: login is now password, nav is 3 tabs + sidebar, Leave/WFH/Expenses live under Requests | Update F-E1 (sign-in) and the navigation map | Claude |
| 2.3 | Edge cases (half days, missed punches, manager on leave) | Must | ✅ | 5 | PRD §6, flows | Add "auto check-out after 30 min outside" as an edge case | Claude |

## 3. Design quality (20%)

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 3.1 | Wireframes | Should | 🟡 | 3 | Skipped on purpose (decision #12) | Be ready to explain | PM |
| 3.2 | Hi-fi screens for every P0 module | Must | ⚠️ | 3 | 19 screens in Figma. Built app now differs: 3-tab nav, sidebar, Requests hub, password login, Venxr logo | Re-sync key screens (login, home, nav) once Figma limit resets | Claude |
| 3.3 | Venxr theme (Appendix A) | Must | 🟡 | 4 | Colours, fonts, pills, icons fine. Spacing off the 8 px grid; logo now added in app (`dcd0160`) | Spacing fix in Figma | Claude |
| 3.4 | Few taps for daily actions | Must | ✅ | 5 | Tap counts in user flows | Re-check with the 3-tab nav on a phone | PM |
| 3.5 | P1 designs (org chart, policies) | Should | ❌ | 1 | Org chart is **built** (`/org`) with no design | Design S-41 from the built page | Claude |
| 3.6 | Figma links in the PRD | Must | ✅ | 5 | PRD header | — | — |

## 4. Specs & communication (15%)

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 4.1 | Acceptance criteria the PE can build from | Must | ⚠️ | 4 | The PE's implementation map follows them slice by slice. AC-M0-01/02 describe OTP; no criteria for password reset, forced change or auto check-out | Rewrite M0 sign-in criteria; add auto check-out criteria | Claude |
| 4.2 | PM ↔ PE agreement on what's built | Must | 🟡 | 3 | Build follows the PRD, but three product changes happened without a PM decision | 10-min sync with the PE: confirm #15–#17 and anything else coming | PM + PE |
| 4.3 | Mentor/senior reviews PRD v1 + flows (due Day 1 end) | Must | ❌ | 1 | **Overdue.** Drive folder is still private | Share the Drive folder + Figma files tonight | PM |
| 4.4 | Daily stand-up with the mentor | Should | — | — | Not recorded | Note 3 lines per stand-up | PM |

## 5. Launch & adoption (20%)

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 5.1 | Launch plan (who first, how, feedback) | Must | ⚠️ | 3 | `launch-plan.md`. Still has SMTP and "code not received"; nothing on handing out temporary passwords | Replace with password handout + reset steps | Claude |
| 5.2 | UAT script + results sheet | Must | ⚠️ | 3 | Dry run + 51 criteria in the Drive sheet. DR-01 says "sign in with code"; no rows for auto check-out, org chart, password reset | Update the sheet | Claude |
| 5.3 | One-page how-to-start guide | Must | ⚠️ | 2 | Tells people to wait for an emailed code, and promises location is read "only when you tap", which is **no longer true** with auto check-out | Rewrite sign-in step + privacy line | Claude |
| 5.4 | Real HR data (office, reporting lines, quotas, WFH limit) | Must | 🟡 | 2 | Not confirmed | Chase HR first thing Friday | PM |
| 5.5 | Build ready for the dry run (S0–S7) | Must | 🟡 | 4 | S0–S7 committed (team views + CSV in `8954842`). The PE's progress tracker is empty, so no gate is confirmed on phones | Ask the PE to fill the tracker; PM runs DR-01…16 at 08:00 | PE + PM |
| 5.6 | UAT with employees + feedback | Must | ⏳ | N/A | Friday 10:00–13:30 | — | PM |
| 5.7 | ≥10 users, ≥2 teams, GPS check-in, 1 approved request | Must | ⏳ | N/A | Friday | — | PM + PE |

## 6. Demo, retro & ground rules

| # | Task | Scope | Status | Score | Evidence / what's missing | Next action | Owner |
|---|---|---|---|---|---|---|---|
| 6.1 | Demo script + slides | Must | 🟡 | 4 | `demo-and-retro.md`, `demo-slides.pptx` (not in Drive yet) | Upload slides; add a slide on decisions #15–#17 | PM |
| 6.2 | Q&A prep (incl. the PE's area) | Must | 🟡 | 4 | No answers yet for "why passwords?" and "why auto check-out?" | Add after decisions are logged | Claude |
| 6.3 | Honest retro | Must | ⏳ | N/A | Template ready | — | Both |
| 6.4 | AI-use statement + PM walkthrough | Must | 🟡 | 4 | `ai-use-and-walkthrough.md` | Do the 20-min walkthrough | PM |
| 6.5 | **Data & consent: collect only what's needed, honest consent screen** | Must | ⚠️ | 2 | Auto check-out watches location while the app is open; the consent screen and guide say "only when you tap" | Reword consent + guide, or switch the feature off. **Decide before go-live** | PM + PE |
| 6.6 | Cover fields (team, PE, mentor, kick-off time) | Nice | 🟡 | 3 | PRD header says "to fill" | Fill in | PM |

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
