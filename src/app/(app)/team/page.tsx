import { redirect } from "next/navigation";

// My team moved into the Attendance tab (Team section); old links and bookmarks land there.
export default async function TeamPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; month?: string }> }) {
  const { view, date, month } = await searchParams;
  const query = new URLSearchParams();
  if (view) query.set("team", view);
  if (date) query.set("date", date);
  if (month) query.set("month", month);
  redirect(`/attendance${query.size ? `?${query}` : ""}#team`);
}
