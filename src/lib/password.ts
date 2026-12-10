// Password rules shared by the sign-in screens, admin reset and the bulk script.

export const PASSWORD_MIN = 8;

/** Returns a problem to show the user, or null if the password is acceptable. */
export function passwordProblem(password: string, email?: string): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (password.length > 72) return "Use at most 72 characters.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Use both letters and numbers.";
  if (email && password.toLowerCase().includes(email.split("@")[0].toLowerCase())) {
    return "Don't use your email name in the password.";
  }
  return null;
}

// No 0/O, 1/l/I: temporary passwords are read aloud or typed from a sheet.
const LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "23456789";

/** Random temporary password like "Kp7r-x4Tm-9wQa": 12 characters plus dashes. */
export function generateTempPassword(random: (n: number) => number = cryptoRandom): string {
  const pick = (set: string) => set[random(set.length)];
  const groups = Array.from({ length: 3 }, (_, g) =>
    Array.from({ length: 4 }, (_, i) => ((g + i) % 3 === 1 ? pick(DIGITS) : pick(LETTERS))).join(""),
  );
  return groups.join("-");
}

function cryptoRandom(n: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % n;
}
