"use client";

import { createClient } from "./supabase/client";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 1600;

/** Shrinks a phone photo to ≤1600 px JPEG; PDFs and small files pass through. */
async function prepare(file: File): Promise<Blob> {
  if (file.type === "application/pdf" || !file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1024 * 1024 && file.type === "image/jpeg") return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.82));
  } catch {
    return file; // Format the browser can't decode (e.g. HEIC on Android): upload as-is.
  }
}

/** Uploads a receipt to receipts/<employeeId>/<random>.<ext> and returns that path. */
export async function uploadReceipt(employeeId: string, file: File): Promise<string> {
  const blob = await prepare(file);
  if (blob.size > MAX_BYTES) throw new Error("The receipt is over 5 MB. Take the photo again or attach a smaller PDF.");
  const type = blob.type || file.type;
  if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(type)) {
    throw new Error("Use a photo (JPG or PNG) or a PDF of the receipt.");
  }
  const ext = type === "application/pdf" ? "pdf" : type.split("/")[1].replace("jpeg", "jpg");
  const path = `${employeeId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient().storage.from("receipts").upload(path, blob, { contentType: type, upsert: false });
  if (error) throw new Error(`Couldn't upload the receipt: ${error.message}`);
  return path;
}
