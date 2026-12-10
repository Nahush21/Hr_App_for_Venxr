"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { Button, Card } from "@/components/ui";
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
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lavender">
              <MapPin className="size-5 text-navy" strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-bold">{office.name}</h2>
              <p className="text-sm text-graphite/70">
                {office.latitude.toFixed(5)}, {office.longitude.toFixed(5)} · radius {office.radius_m} m
              </p>
              <a
                href={`https://www.google.com/maps?q=${office.latitude},${office.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-navy underline"
              >
                View on map
              </a>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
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
              <Button variant="secondary" className="w-full border-coral text-[#a3202a]">
                Delete
              </Button>
            </form>
          </div>
        </div>
      )}
    </Card>
  );
}
