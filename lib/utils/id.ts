let counter = 0;

/**
 * Unique id generator safe for client-side usage.
 * Avoids crypto.randomUUID so it can never trip build-time prerender checks.
 */
export function createId(prefix = "obj"): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}
