"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Paperclip } from "lucide-react";
import { Button } from "@/components/ui";
import { CATEGORY_LABEL, formatInr, MAX_AGE_DAYS, parseAmount, type ExpenseCategory } from "@/lib/expenses";
import { uploadReceipt } from "@/lib/receipt-upload";
import { todayIst } from "@/lib/requests";
import { createClient } from "@/lib/supabase/client";

const FIELD = "h-12 w-full rounded-2xl border border-periwinkle bg-white px-4 text-base text-graphite outline-none focus:border-navy";
const LABEL = "flex flex-col gap-1 text-sm font-medium text-navy";

function daysAgo(n: number) {
  return todayIst(new Date(Date.now() - n * 86400000));
}

export function ExpenseForm({ employeeId }: { employeeId: string }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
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
      if (fileInput.current) fileInput.current.value = "";
      router.refresh();
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className={LABEL}>
        Category
        <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className={FIELD}>
          {(Object.keys(CATEGORY_LABEL) as ExpenseCategory[]).map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABEL[c]}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          Amount (₹)
          <input
            inputMode="decimal"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="450"
            className={FIELD}
          />
        </label>
        <label className={LABEL}>
          Date
          <input type="date" required value={date} min={daysAgo(MAX_AGE_DAYS)} max={todayIst()} onChange={(e) => setDate(e.target.value)} className={FIELD.replace("px-4", "px-2")} />
        </label>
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
          className="w-full rounded-2xl border border-periwinkle bg-white px-4 py-3 text-base text-graphite outline-none focus:border-navy"
        />
      </label>

      <div className={LABEL}>
        Receipt
        <input
          ref={fileInput}
          type="file"
          accept="image/*,application/pdf"
          capture="environment"
          className="sr-only"
          id="receipt"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <label
          htmlFor="receipt"
          className="flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-navy/40 bg-arctic px-4 py-3 text-sm font-normal text-graphite"
        >
          {file ? <Paperclip className="size-5 text-navy" strokeWidth={2} /> : <Camera className="size-5 text-navy" strokeWidth={2} />}
          <span className="min-w-0 truncate">{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : "Take a photo or attach a PDF"}</span>
        </label>
      </div>

      {problem && <p className="rounded-2xl bg-amber/25 px-4 py-3 text-sm text-[#7a5a00]">{problem}</p>}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`rounded-2xl px-4 py-3 text-sm ${message.ok ? "bg-emerald/15 text-[#02664b]" : "bg-coral/20 text-[#a3202a]"}`}>
          {message.text}
        </p>
      )}
      <Button type="submit" disabled={!ready}>
        {busy ?? "Submit claim"}
      </Button>
    </form>
  );
}
