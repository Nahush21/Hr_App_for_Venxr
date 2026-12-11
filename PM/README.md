# PM: product management for Venxr People

Everything the Product Manager owns for the Venxr People HR app: what we're building and why, how each role uses it, how we launch it, and how we'll present it. Start with the **[PM checklist](pm-checklist.md)**: it lists every PM task from the brief with its status and score.

**Team:** Nahush Kale (PM) and Harshal Nimje (PE) · **Mentor:** Rakshit · **Repo:** [hnimje14/venxr_pune](https://github.com/hnimje14/venxr_pune) · **Go-live:** Fri 11 Dec 2026, 2:00 PM IST

## In this folder

| File | What it is |
|---|---|
| [brief-checklist.md](brief-checklist.md) | **The build checked against the brief**: every module, user and access-level requirement with what's built, a 1–5 rating, how it's proved, and what would make it a 5. Also how to proceed without Venxr emails |
| [demo-test-plan.md](demo-test-plan.md) | **Test every module and role with the demo accounts** (no Venxr emails needed): setup, scenarios A–N with AC ids, cleanup, and moving to @venxr emails with `npm run emails:switch` |
| [pm-checklist.md](pm-checklist.md) | Every PM task from the brief, with scope, status, a 1–5 score and the next action. Kept up to date |
| [PRD.md](PRD.md) | **v1.1.** Problem and objectives, interview findings by persona (manager needs marked as unvalidated), users, access matrix, scope with reasons, solution overview, dependency flow, PM/PE ownership, persona and module stories, rules, cross-module edge cases, success metrics, open questions |
| [acceptance-criteria.md](acceptance-criteria.md) | Numbered Given/When/Then criteria (`AC-M1-02`…), each with how it's tested, plus a table mapping the brief's must-haves to criteria |
| [user-flows.md](user-flows.md) | Screen list (S-01…S-64) and step-by-step flows for employee, manager, HR and super-admin, with error messages and tap counts |
| [decision-log.md](decision-log.md) | Every product decision: when, options, choice, why |
| [p2-designs.md](p2-designs.md) | Flows, screens and rules for the cut modules: badges, goals/KPIs, appraisal, expenses |
| [uat-plan.md](uat-plan.md) | **User acceptance test plan**: objectives, scope, testers and sign-off roles, environment and test data, entry/exit criteria, 26 business scenarios (UAT-001…026) covering every AC id, defect handling, execution/defect/feedback logs, sign-off record, what's still missing to call UAT done, and a trace of all 73 items in the VenXR evaluation scorecard to their evidence |
| [launch-plan.md](launch-plan.md) | HR inputs, Friday go/no-go, dry-run test script, onboarding waves, support, feedback, first-month follow-up |
| [how-to-start.md](how-to-start.md) | One-page guide for employees: install, sign in, check in, leave/WFH, fix a day |
| [demo-and-retro.md](demo-and-retro.md) | 15-minute demo script, Q&A answers (product and engineering), retro template |
| [demo-slides.pptx](demo-slides.pptx) | 8 demo slides in the Venxr theme |
| [ai-use-and-walkthrough.md](ai-use-and-walkthrough.md) | How we used AI, and a 20-minute walkthrough so the PM can explain every line |

The PE's build plan, which follows these docs slice by slice, is in [docs/IMPLEMENTATION_MAP.md](../docs/IMPLEMENTATION_MAP.md). The test process is in [docs/TESTING.md](../docs/TESTING.md).

## Outside the repo

**Figma**
- [User-flow diagrams (FigJam)](https://www.figma.com/board/K7NAMveK1hyhiH35R4WcL0): check-in, approvals, request lifecycle, regularisation, navigation map
- [PRD as a Figma spec](https://www.figma.com/spec/hnPzCBkF1QMcEMId169YvF)
- [Hi-fi screens](https://www.figma.com/design/Uxzq11TVw9sYSZu8OS0g3g): **"Screens · as built (Fri 11 Dec)"** has 12 screens captured from the live app (employee and manager); Venxr components on "Foundations"; Thursday's 19 P0 designs kept on "P0 screens · Thu 10 Dec design (superseded)"

**Google Drive** ([PM docs folder](https://drive.google.com/drive/folders/1Dli6Hqd1EmaaOxP1o2VNT557UkeGYB3t)), for the mentor to read and comment on
- Docs (copies of the files above): [Demo test plan](https://docs.google.com/document/d/1wSH-GNTpYQA-SHGATnCR_-HWdtMfEhgG052fYxjHlIg/edit) · [Build checklist against the brief](https://docs.google.com/document/d/1rq6jn3y22LDBDBooxGzEEoAiHcXrG7710ooU4b6gqTs/edit) · [PRD](https://docs.google.com/document/d/1qopSJ2cYn4wivRmhsv6bDiHAkHETW_N_jJykt26IhWg/edit) · [Acceptance criteria](https://docs.google.com/document/d/1phS4kWEsIpKaKgYTSEZresbp49vXWSdBPS8y2rbANtU/edit) · [User flows](https://docs.google.com/document/d/1QgokdISU48hEjF7-P-NOB7_rSoocLTj1EqvVSvqW3r0/edit) · [Decision log](https://docs.google.com/document/d/1fC_hXnJtUba0RFP2KxQ34T2TicY6ntDY_GC4s3Sm0bs/edit) · [Launch plan](https://docs.google.com/document/d/1Jf8GBN7Ydi2cJgG8KYFOxdFBq_f5y0KW4-Pczs746tE/edit) · [How to start](https://docs.google.com/document/d/11u8Raa06GCHgnBs9j620lgngKfOvlM8TKXopviT6tUM/edit) · [Demo & retro](https://docs.google.com/document/d/1Q1vmF1GmBWoQXYwNEKO2hpBuWt6cNs2m8KWvms282og/edit) · [P2 designs](https://docs.google.com/document/d/1CW6AjYaf4ukdaecuC-RBA92CJBSo_6yhFQCVta6zy5Q/edit) · [AI use & walkthrough](https://docs.google.com/document/d/1M36UjgPhOYBVi992xeBqEylScwBLFTHv31uwY7oua5M/edit) · [PM checklist](https://docs.google.com/document/d/1apH0h0roOm1krq92E3zV81vJsd8Zj8ABSC0vJK7bNVk/edit) · [Designs (Figma links)](https://docs.google.com/document/d/1SN9W3vAA-hpr-3zF_bhjqJ0j2DEaZIGdPPvkGlMAE6Y/edit) · [Demo slides (pptx)](https://drive.google.com/file/d/1X8iAfGhUkurGrilPX-MfZFC0hmqzh3D2/view)
- Working sheets (these live only in Drive): [UAT results](https://docs.google.com/spreadsheets/d/1GuBQL7rkCg406MYhhL2aiZ5oWDAILf-jgluaqSdKf0Y/edit) · [Onboarding & feedback tracker](https://docs.google.com/spreadsheets/d/1P2xBV32u2D9O49By2xAd1FS--dbjYTPObIurPgFrX4E/edit)

The files in this folder are the source. The Drive docs are copies, re-uploaded after changes, so if the two disagree, this folder wins.

## How PM changes get here

1. Edit and commit on `main` (the `nahush1_pm` branch is no longer used). Stage only files under `PM/`, so a PM commit never touches the PE's code.
2. Re-upload the changed docs to the Drive folder so the mentor's copies match.
3. Update the [PM checklist](pm-checklist.md) and its changelog.
