// M4 badges: the icon set and the words used for an award.
import { Award, Flame, Handshake, Heart, Lightbulb, Rocket, Shield, Sparkles, Star, Target, Trophy, Zap, type LucideIcon } from "lucide-react";

export type BadgeIcon = "award" | "star" | "trophy" | "heart" | "rocket" | "lightbulb" | "handshake" | "target" | "shield" | "sparkles" | "zap" | "flame";

/** Mirrors the badge_icon type in 0016_badges.sql. */
export const BADGE_ICONS: Record<BadgeIcon, LucideIcon> = {
  award: Award,
  star: Star,
  trophy: Trophy,
  heart: Heart,
  rocket: Rocket,
  lightbulb: Lightbulb,
  handshake: Handshake,
  target: Target,
  shield: Shield,
  sparkles: Sparkles,
  zap: Zap,
  flame: Flame,
};

export const BADGE_ICON_KEYS = Object.keys(BADGE_ICONS) as BadgeIcon[];

export type FeedAward = {
  id: string;
  badge_name: string;
  icon: BadgeIcon;
  citation: string;
  created_at: string;
  recipient_id: string;
  recipient_name: string;
  recipient_photo: string | null;
  recipient_designation: string | null;
  awarded_by_name: string | null;
  nominated_by_name: string | null;
};

/** "Rohan gave Sneha the Team player badge" / "…, nominated by Arjun". */
export function awardLine(a: Pick<FeedAward, "badge_name" | "recipient_name" | "awarded_by_name" | "nominated_by_name">): string {
  const first = (name: string | null) => name?.split(" ")[0] ?? "Someone";
  const base = `${first(a.awarded_by_name)} gave ${first(a.recipient_name)} the ${a.badge_name} badge`;
  return a.nominated_by_name ? `${base}, nominated by ${first(a.nominated_by_name)}` : base;
}

/** "just now", "20 minutes ago", "3 days ago" — for the feed. */
export function timeAgo(iso: string, now = new Date()): string {
  const seconds = Math.round((now.getTime() - Date.parse(iso)) / 1000);
  if (seconds < 60) return "just now";
  const units: [number, string][] = [
    [60, "minute"],
    [3600, "hour"],
    [86400, "day"],
    [604800, "week"],
  ];
  let unit: [number, string] = units[0];
  for (const u of units) if (seconds >= u[0]) unit = u;
  if (seconds >= 2592000) return "over a month ago";
  const n = Math.floor(seconds / unit[0]);
  return `${n} ${unit[1]}${n === 1 ? "" : "s"} ago`;
}
