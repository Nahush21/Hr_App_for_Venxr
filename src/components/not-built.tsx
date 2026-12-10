import type { LucideIcon } from "lucide-react";
import { Card, Chip } from "./ui";

/** Honest placeholder for a module that is in the plan but not built yet. */
export function NotBuilt({ icon: Icon, title, module, points, note }: { icon: LucideIcon; title: string; module: string; points: string[]; note: string }) {
  return (
    <Card className="flex flex-col gap-3 px-5 py-6">
      <div className="flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-full bg-lavender">
          <Icon className="size-6 text-navy" strokeWidth={2} />
        </span>
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          <Chip>{module} · not built yet</Chip>
        </div>
      </div>
      <p className="text-sm font-medium text-navy">What it will do</p>
      <ul className="list-disc pl-5 text-sm text-graphite/80">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p className="text-xs text-graphite/60">{note}</p>
    </Card>
  );
}
