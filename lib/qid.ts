const QID_PATTERN = /^QID-C1-[0-9A-F]{32}$/;

export function isQid(value: unknown): value is string {
  return typeof value === "string" && QID_PATTERN.test(value);
}

export function formatQid(value: unknown): string {
  if (!isQid(value)) throw new Error("Invalid QID");
  return value;
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}
