// Profile photos live in the public "avatars" bucket as <employee id>/<random>.jpg (0028).

/** The storage path of my uploaded photo, or null for no photo or a photo from elsewhere (e.g. the HR import). */
export function avatarPath(url: string | null, employeeId: string): string | null {
  const marker = "/storage/v1/object/public/avatars/";
  const at = url?.indexOf(marker) ?? -1;
  if (!url || at < 0) return null;
  const path = url.slice(at + marker.length);
  return path.startsWith(`${employeeId}/`) && !path.includes("..") ? path : null;
}
