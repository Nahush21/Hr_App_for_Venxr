# P2 designs

The brief says P2 modules should be designed even if they aren't built. This doc is that design: for each module, who uses it, the flow, the screens with their contents, and the rules. It reuses the P0 building blocks (request/approval engine, notifications, reporting chain, Venxr components), so building any of these later is mostly new screens, not new plumbing.

**Status (Fri 11 Dec):** this was written on Thursday, when all four modules were cut. Once every P0 flow was green on Friday morning, **M4 Badges, M8 Appraisal and M5 Expenses were built** (decision-log #22, #27, #31; criteria AC-M4, AC-M8, AC-M5). For those three, the built app and the [acceptance criteria](acceptance-criteria.md) are the source; the sections below are kept as the original design, with a note on where the build differs. **M9 Goals/KPIs is the one module still design only**, and its section below is the live spec.

The planned order was **M4 Badges → M9 Goals/KPIs → M8 Appraisal → M5 Expenses** (decision-log #10). Appraisal went ahead of goals, with one overall rating instead of per-goal ratings, so it didn't wait for M9.

Screen ids continue the numbering in [user-flows.md](user-flows.md).

---

## M4 Badges (recognition)

> **Built** (decision-log #22, #26; AC-M4-01 – M4-05). Differences from this design: a nomination can be decided by any manager, HR or the super-admin (the nominee's manager and HR are notified), not only the nominee's manager; citations go up to 300 characters; the screen is one Badges page (S-46) with Create Badges in Admin. The once-a-month rule is built as "the same badge for the same person, once a month".

**Why:** HR asked for badges "with a description, linked to roles and performance; maybe rewards". Cheap, visible and good for adoption, because everyone sees the feed.

**Roles:** HR and super-admin define badges. Managers and HR award them. Employees nominate a colleague, and the nominee's manager approves the nomination.

**Flow (manager awards)**
1. Home → **Badges (S-70)** → **Give a badge**.
2. **S-71 Give a badge:** pick a person (search) → pick a badge (grid of badge cards) → write a citation (required, ≤ 280 characters) → **Give**.
3. The badge appears on the company feed (S-70) and the person's profile (S-42, new "Badges" section). The person gets a notification.

**Flow (employee nominates):** same form, button says **Nominate**. It goes to the nominee's manager as a request in **Approvals (S-31)**, type *Badge nomination*. Approve publishes it; reject needs a comment.

**Screens**
| ID | Screen | Contents |
|---|---|---|
| S-70 | Badges feed | "Give a badge" card (managers) or "Nominate a colleague" (employees). Feed items: badge icon on lilac tile, "Rahul gave Priya **Client Champion**", the citation, date. Filter: All / My team |
| S-71 | Give / nominate | Person picker, badge grid, citation field with character count, primary button |
| S-72 | Badge library (HR) | List of badges (icon, name, description), + New badge, archive |

**Rules:** citation required; can't award yourself; one badge type per person per month (stops spamming); archived badges stay on old awards. Lilac (#B8A9FE) is reserved for recognition, as the theme says.

**Later:** monthly leaderboard; badges shown as evidence in the appraisal (M8).

---

## M9 Goals / KPIs (performance management)

> **Not built: this is the live spec** for the next phase. When it's built, appraisal (M8) changes from one overall rating to a rating per agreed goal.

**Why:** HR: "manager and employee decide KPIs, with a rating scale and a comment."

**Roles:** employee drafts goals, manager agrees them, both update progress, manager rates.

**Flow**
1. At the start of a period (e.g. H1/H2), the employee opens **My goals (S-80)** → **+ Goal**: title, how it's measured, weightage %.
2. The weightages must total 100%; the **Send for agreement** button stays disabled until they do.
3. The manager gets an approval item: agree, or send back with a comment. Agreed goals are locked (title, measure and weight); only progress changes.
4. During the period, either person adds a **progress update** (percentage + note) on **S-81**.
5. At period end, the goals carry into the appraisal form (M8).

**Screens**
| ID | Screen | Contents |
|---|---|---|
| S-80 | My goals | Period chip, status chip (Draft / Agreed), goal cards: title, weight chip "40%", progress bar, last update |
| S-81 | Goal detail | Measure, weight, progress history timeline, **+ Update** (percentage slider + note) |
| S-82 | Team goals (manager) | Each report: number of goals, average progress, status; tap → their S-80 |

**Rules:** weights total 100%; 3–6 goals per person; only the direct manager agrees goals (no HR fallback, because it's a conversation between those two).

---

## M8 Appraisal cycle

> **Built** (decision-log #27; AC-M8-01 – M8-05). Differences from this design: cycles are **half-yearly on India's financial year** (H1 Apr–Sep, H2 Oct–Mar) with a review window of up to 31 days; participants are everyone active (not chosen by department); **one overall 1–5 rating** with a comment, because goals (M9) don't exist yet; HR sees progress only, never the content.

**Why:** brief must-have for M8. Uses M9 goals as its content.

**Roles:** HR creates, opens and closes a cycle. Employee writes a self-review. Manager reviews and rates. Each person sees only their own appraisal; managers also see their reports'.

**Flow**
1. HR → **Appraisal cycles (S-90)** → **+ Cycle**: name, period, participants (all / by department), rating scale (1–5 with labels) → **Open**.
2. Each participant is notified. **S-91 Self-review:** each agreed goal is listed with a 1–5 rating and a comment, plus an overall comment → **Submit**. Once submitted it can't be edited.
3. The manager gets **S-92 Manager review:** the employee's self-rating beside the manager's own 1–5 rating and comment per goal, an overall rating, and badges from the period as evidence → **Submit**.
4. HR sees progress (submitted / pending per person) and **Closes** the cycle. Everyone then sees the final result on **S-93**.

**Screens**
| ID | Screen | Contents |
|---|---|---|
| S-90 | Cycles (HR) | List with status chips (Draft / Open / Closed), progress counts |
| S-91 | Self-review | Stepper "Self-review → Manager review → Closed", goal cards with 1–5 rating circles and comment |
| S-92 | Manager review | Same layout, plus the employee's ratings shown read-only beside the manager's, and the badges list |
| S-93 | Result | Final ratings and comments, read-only |

**Rules:** the employee can't see the manager's rating until HR closes the cycle; a manager can't rate before the self-review is submitted; HR can extend a deadline. Skip-level review, 360° and calibration are stretch goals.

---

## M5 Expense claims

> **Built** (decision-log #31; AC-M5-01 – M5-05). Differences from this design: the receipt is always required (photo or PDF, up to 5 MB), not only above ₹500; claims must be within 90 days and at most ₹2,00,000; a rejected claim is resubmitted as a new claim; a claim can be cancelled while still Submitted.

**Why:** brief must-have for M5. Cut from Friday because it adds a receipt photo, a finance step and a paid state, which means more to test (decision-log #1).

**Roles:** anyone claims; the manager approves; HR/Finance marks it paid; HR sees all claims.

**Flow**
1. Requests → **+ Expense (S-100)**: category (Travel / Client meeting / Purchase / Other), amount ₹, date, description, **receipt photo** (camera or gallery) → **Submit**.
2. The manager approves or rejects through the same approval engine (S-31/S-32, type *Expense*).
3. HR/Finance sees approved claims in **S-102** → **Mark paid** (with payment date), or select several and mark them paid together.
4. The employee sees the status tracker on **S-101**: Submitted → Approved → Paid, or Rejected with the reason.

**Screens**
| ID | Screen | Contents |
|---|---|---|
| S-100 | New claim | Category select, amount, date, description, receipt upload tile (camera icon), primary Submit |
| S-101 | Claim detail | Amount large, category chip, receipt thumbnail, 3-step status tracker |
| S-102 | All claims (HR) | Filters: month, status. Rows: person, category, amount, status chip. **Export CSV**, **Mark paid** |

**Rules:** receipt required above ₹500 (HR to confirm); amount > 0; date not in the future; a rejected claim can be edited and resubmitted. Category limits and reading the receipt automatically are stretch goals.
