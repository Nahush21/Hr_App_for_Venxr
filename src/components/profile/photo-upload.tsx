"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { avatarPath } from "@/lib/photo";
import { createClient } from "@/lib/supabase/client";

const SIDE = 512;

/** Centre-crops a photo to a 512 px square JPEG, so every avatar is small and round-friendly. */
async function squareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const crop = Math.min(bitmap.width, bitmap.height);
  const side = Math.min(SIDE, crop);
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - crop) / 2, (bitmap.height - crop) / 2, crop, crop, 0, 0, side, side);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.85));
}

/** "Change photo" / "Remove" under my own profile picture (checklist M0-3). */
export function PhotoUpload({ employeeId, photoUrl }: { employeeId: string; photoUrl: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Deletes my previous photo file; best effort (an orphaned file is harmless).
  async function removeOld(supabase: ReturnType<typeof createClient>) {
    const old = avatarPath(photoUrl, employeeId);
    if (old) await supabase.storage.from("avatars").remove([old]);
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Pick a photo (JPG or PNG).");
    setBusy(true);
    try {
      let blob: Blob;
      try {
        blob = await squareJpeg(file);
      } catch {
        throw new Error("This photo format isn't supported here. Try a JPG or PNG, or take a new photo.");
      }
      const supabase = createClient();
      const path = `${employeeId}/${crypto.randomUUID()}.jpg`;
      const { error: upError } = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (upError) throw new Error(`Couldn't upload the photo: ${upError.message}`);
      const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      const { error: rpcError } = await supabase.rpc("set_my_photo", { p_url: url });
      if (rpcError) throw new Error(rpcError.message);
      await removeOld(supabase);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't change the photo.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setError(null);
    setBusy(true);
    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc("set_my_photo", { p_url: null });
    if (rpcError) setError(rpcError.message);
    else {
      await removeOld(supabase);
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <div className="mt-3 flex flex-col items-center gap-1.5">
      <input ref={input} type="file" accept="image/*" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} aria-label="Choose a profile photo" />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-bold text-navy ring-1 ring-periwinkle hover:bg-arctic disabled:opacity-60"
        >
          <Camera className="size-3.5" strokeWidth={2} /> {busy ? "Saving…" : photoUrl ? "Change photo" : "Add photo"}
        </button>
        {photoUrl && (
          <button
            type="button"
            disabled={busy}
            onClick={remove}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-graphite/70 hover:bg-arctic disabled:opacity-60"
          >
            <Trash2 className="size-3.5" strokeWidth={2} /> Remove
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="max-w-xs text-xs text-[#a3202a]">
          {error}
        </p>
      )}
    </div>
  );
}
