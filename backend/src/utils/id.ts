/**
 * Generate a random hex ID (16 chars) without external dependencies.
 */
export function v4Hex(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
