"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ChevronDown, FileText, ImagePlus, ReceiptText, X } from "lucide-react";
import { Button } from "@/components/ui";
import { CATEGORY_LABEL, formatInr, MAX_AGE_DAYS, parseAmount, type ExpenseCategory } from "@/lib/expenses";
import { uploadReceipt } from "@/lib/receipt-upload";
import { todayIst } from "@/lib/requests";
import { createClient } from "@/lib/supabase/client";

const FIELD =
  "h-12 w-full rounded-2xl border border-lavender bg-arctic/60 px-4 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";
const LABEL = "flex flex-col gap-2 text-sm font-bold text-navy";

function daysAgo(n: number) {
  return todayIst(new Date(Date.now() - n * 86400000));
}

export function ExpenseForm({ employeeId }: { employeeId: string }) {
  const router = useRouter();
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<ExpenseCategory>("travel");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayIst());
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const parsed = amount.trim() ? parseAmount(amount) : null;
  const problem = parsed && !parsed.ok ? parsed.error : null;
  const ready = parsed?.ok && description.trim() && file && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || !parsed?.ok) return;
    setMessage(null);
    try {
      setBusy("Uploading receipt…");
      const path = await uploadReceipt(employeeId, file!);
      setBusy("Sending…");
      const { error } = await createClient().rpc("submit_expense", {
        p_category: category,
        p_amount: parsed.value,
        p_date: date,
        p_description: description.trim(),
        p_receipt_path: path,
      });
      if (error) throw new Error(error.message);
      setMessage({ ok: true, text: `Sent to your manager: ${formatInr(parsed.value)} for ${CATEGORY_LABEL[category].toLowerCase()}.` });
      setAmount("");
      setDescription("");
      setFile(null);
      if (cameraInput.current) cameraInput.current.value = "";
      if (galleryInput.current) galleryInput.current.value = "";
      router.refresh();
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className={LABEL}>
        Category
        <span className="relative">
          <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className={`${FIELD} appearance-none pr-10`}>
            {(Object.keys(CATEGORY_LABEL) as ExpenseCategory[]).map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-navy/70" strokeWidth={2} />
        </span>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          Amount
          <span className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-navy">₹</span>
            <input
              inputMode="decimal"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="450"
              className={`${FIELD} pl-8 font-bold text-navy tabular-nums`}
            />
          </span>
        </label>
        <label className={LABEL}>
          Date
          <input
            type="date"
            required
            value={date}
            min={daysAgo(MAX_AGE_DAYS)}
            max={todayIst()}
            onChange={(e) => setDate(e.target.value)}
            className={FIELD.replace("px-4", "px-3")}
          />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold text-navy">Receipt</span>
        <input
          ref={cameraInput}
          type="file"
          accept="image/*,application/pdf"
          capture="environment"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <input
          ref={galleryInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        {/* A separate picker for PDFs: on phones the gallery picker shows photos only. */}
        <input
          ref={pdfInput}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <div className="grid grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => cameraInput.current?.click()}
            className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-lavender/65 px-3 py-4 text-xs font-bold text-navy ring-1 ring-periwinkle/60 transition-colors hover:bg-lavender"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-navy text-white">
              <Camera className="size-4" strokeWidth={2} />
            </span>
            Take photo
          </button>
          <button
            type="button"
            onClick={() => galleryInput.current?.click()}
            className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-lavender/65 px-3 py-4 text-xs font-bold text-navy ring-1 ring-periwinkle/60 transition-colors hover:bg-lavender"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-navy text-white">
              <ImagePlus className="size-4" strokeWidth={2} />
            </span>
            From gallery
          </button>
          <button
            type="button"
            onClick={() => pdfInput.current?.click()}
            className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-lavender/65 px-3 py-4 text-xs font-bold text-navy ring-1 ring-periwinkle/60 transition-colors hover:bg-lavender"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-navy text-white">
              <FileText className="size-4" strokeWidth={2} />
            </span>
            Upload PDF
          </button>
        </div>
        <p className="text-[11px] text-graphite/55">A photo (JPG, PNG) or a PDF such as an e-invoice or e-ticket, up to 5 MB.</p>

        {file && (
          <div className="mt-1 flex items-center gap-3 rounded-2xl bg-arctic px-3.5 py-2.5 ring-1 ring-lavender">
            <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-lavender/80 text-navy">
              <ReceiptText className="size-4" strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-navy">{file.name}</p>
              <p className="text-[11px] text-graphite/60">{(file.size / 1024 / 1024).toFixed(1)} MB attached</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                if (cameraInput.current) cameraInput.current.value = "";
                if (galleryInput.current) galleryInput.current.value = "";
                if (pdfInput.current) pdfInput.current.value = "";
              }}
              aria-label="Remove receipt"
              className="flex size-7 items-center justify-center rounded-full bg-navy text-white transition-colors hover:bg-navy/85"
            >
              <X className="size-3.5" strokeWidth={2.5} />
            </button>
          </div>
        )}
      </div>

      <label className={LABEL}>
        What was it for?
        <textarea
          required
          maxLength={500}
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Taxi to the client office in Baner"
          className="w-full rounded-2xl border border-lavender bg-arctic/60 px-4 py-3 text-sm text-graphite outline-none transition-all placeholder:text-graphite/40 focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70"
        />
      </label>

      {problem && <p className="rounded-2xl bg-amber/20 px-4 py-3 text-xs font-semibold text-[#7a5a00]">{problem}</p>}
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`rounded-2xl px-4 py-3 text-xs font-semibold ${message.ok ? "bg-emerald/15 text-[#02664b]" : "bg-coral/20 text-[#a3202a]"}`}
        >
          {message.text}
        </p>
      )}

      <Button type="submit" disabled={!ready} className="h-12 w-full">
        {busy ?? "Send for approval"}
      </Button>
    </form>
  );
}
