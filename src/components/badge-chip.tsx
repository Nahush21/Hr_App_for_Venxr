import { BADGE_ICONS, type BadgeIcon } from "@/lib/badges";

/** The badge mark: icon on a lilac disc. */
export function BadgeMark({ icon, size = 40 }: { icon: BadgeIcon; size?: number }) {
  const Icon = BADGE_ICONS[icon] ?? BADGE_ICONS.award;
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-lilac/30" style={{ width: size, height: size }} aria-hidden>
      <Icon className="text-navy" strokeWidth={2} style={{ width: size * 0.5, height: size * 0.5 }} />
    </span>
  );
}
