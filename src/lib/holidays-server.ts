import "server-only";
import { createClient } from "./supabase/server";

export type Holiday = { day: string; name: string };

/** Company holidays between two dates (inclusive), earliest first (0028). */
export async function getHolidays(from: string, to: string): Promise<Holiday[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("holidays").select("day,name").gte("day", from).lte("day", to).order("day").returns<Holiday[]>();
  return data ?? [];
}
