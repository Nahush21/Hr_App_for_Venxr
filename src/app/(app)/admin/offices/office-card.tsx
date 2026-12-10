"use client";

import { useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { Button, Card, Chip } from "@/components/ui";
import { deleteOffice } from "../actions";
import { OfficeForm } from "./office-form";

type Office = { id: string; name: string; latitude: number; longitude: number; radius_m: number };

export function OfficeCard({ office }: { office: Office }) {
  const [editing, setEditing] = useState(false);

  return (
    <Card>
      {editing ? (
        <>
          <OfficeForm office={office} onDone={() => setEditing(false)} />
          <Button variant="secondary" className="mt-3 w-full" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-lavender/80 text-navy">
              <MapPin className="size-5" strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">{office.name}</h2>
                <Chip>{office.radius_m} m</Chip>
              </div>
              <p className="mt-0.5 text-xs text-graphite/65 tabular-nums">
                {office.latitude.toFixed(5)}, {office.longitude.toFixed(5)}
              </p>
              <a
                href={`https://www.google.com/maps?q=${office.latitude},${office.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-navy underline decoration-periwinkle underline-offset-4 hover:decoration-navy"
              >
                View on map <ExternalLink className="size-3" strokeWidth={2} />
              </a>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <form
              action={deleteOffice}
              onSubmit={(e) => {
                if (!confirm(`Delete ${office.name}? Check-ins there will stop working.`)) e.preventDefault();
              }}
            >
              <input type="hidden" name="id" value={office.id} />
              <Button variant="danger" className="w-full">
                Delete
              </Button>
            </form>
          </div>
        </div>
      )}
    </Card>
  );
}
