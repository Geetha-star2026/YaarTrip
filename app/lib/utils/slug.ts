import { customAlphabet } from "nanoid";

// URL-safe, no ambiguous chars (0/O/l/1/i)
const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
const nanoid = customAlphabet(alphabet, 8);

export function generateSlug(): string {
  return nanoid();
}
