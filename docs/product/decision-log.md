# Decision log

Each product decision gets a row with when it was made, what the options were, what we chose, and why. New rows go at the bottom.

| # | When | Decision | Options considered | Why |
|---|---|---|---|---|
| 1 | Thu 10 Dec | P0 = M0–M3. P1 = M7 (simple tree) and M6 (only if P0 is green by Fri 10:00). M4, M5, M8, M9 are design only | Follow the README order (M7 → M4 → M9 → M8) / brief's suggested P1 set | The definition of done needs only M0–M3. M7 is cheap because the reporting data already exists. M4/M8/M9 aren't daily actions and wouldn't get enough testing by Friday. M5 has too many states to test (receipts, finance step, paid) |
| 2 | Thu 10 Dec | Ship as an installable PWA | APK / TestFlight / PWA | Installs from a link on both Android and iPhone without app-store review, and updates on every deploy (PE decision; PM agrees) |
| 3 | Thu 10 Dec | Approval routing: direct manager → anyone higher in the chain if the manager is on leave → HR as fallback. No self-approval | Direct manager only / multi-level | Covers the "manager on leave" case without building multi-level approval |
| 4 | Thu 10 Dec | Missed punch = session auto-closed at 23:59 with 0 minutes and flagged | Count until 23:59 / auto-close at shift end / regularisation | Counting to midnight inflates hours. Regularisation is a v2 feature. Flagging lets the manager see the gap |
| 5 | Thu 10 Dec | In-app notifications only (list + unread count) | Web push / email | Web push on iOS works only after install and needs extra setup. In-app is enough for v1 |
| 6 | Thu 10 Dec | GPS accuracy limit: 100 m | None / 50 m | Indoor phones often report 30–80 m. 100 m keeps false refusals low with a 150 m fence |
