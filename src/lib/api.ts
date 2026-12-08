import type { TierId } from "./tiers";

export interface Room {
  id: string;
  tier: TierId;
  note: string;
  aName: string;
  aCity: string;
  toName: string;
  bName: string;
  bCity: string;
  status: "sent" | "in_booth" | "complete";
  createdAt: number;
  completedAt: number | null;
  expiresAt: number;
  a: string[];
  b: string[] | null;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Where the Worker lives. Empty when the page is served by the Worker itself; set VITE_API_ORIGIN when it isn't. */
const API = (import.meta.env.VITE_API_ORIGIN ?? "").replace(/\/$/, "");

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch(API + path, init);
  } catch {
    throw new ApiError(0, "You appear to be offline. Check your connection and try again.");
  }
  const body: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, body.error || "Something went wrong. Please try again.");
  return body as T;
}

function form(fields: Record<string, string>, photos: Blob[]) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  photos.forEach((p, i) => f.set("p" + i, p, `p${i}.jpg`));
  return f;
}

export const api = {
  get: (id: string) => call<Room>(`/api/rooms/${id}`),
  create: (fields: { tier: TierId; note: string; aName: string; aCity: string; toName: string }, photos: Blob[]) =>
    call<{ id: string; token: string }>("/api/rooms", { method: "POST", body: form(fields, photos) }),
  retake: (id: string, token: string, photos: Blob[]) =>
    call<Room>(`/api/rooms/${id}/a`, { method: "PUT", body: form({}, photos), headers: { authorization: "Bearer " + token } }),
  presence: (id: string) => call(`/api/rooms/${id}/presence`, { method: "POST" }).catch(() => {}),
  here: () => call<{ city: string; lat: number | null; lon: number | null }>("/api/here"),
  complete: (id: string, fields: { bName: string; bCity: string }, photos: Blob[]) =>
    call<Room>(`/api/rooms/${id}/b`, { method: "POST", body: form(fields, photos) }),
};

// ── This browser's own dispatches, so a sender never loses their strip ─────────
export interface Dispatch {
  id: string;
  token: string;
  tier: TierId;
  toName: string;
  createdAt: number;
}

const KEY = "npp:dispatches";
export const dispatches = {
  all(): Dispatch[] {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "[]");
    } catch {
      return [];
    }
  },
  get(id: string) {
    return this.all().find((d) => d.id === id);
  },
  save(d: Dispatch) {
    try {
      localStorage.setItem(KEY, JSON.stringify([d, ...this.all().filter((x) => x.id !== d.id)].slice(0, 30)));
    } catch {}
  },
};

/** A city guess: the one they last typed, else the time zone's. No permission prompt, always editable. */
export function guessCity() {
  try {
    const saved = localStorage.getItem("npp:city");
    if (saved) return saved;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const legacy: Record<string, string> = { Calcutta: "Kolkata", Saigon: "Ho Chi Minh City", Kiev: "Kyiv", Rangoon: "Yangon", Katmandu: "Kathmandu" };
    const raw = tz.split("/").pop()!.replace(/_/g, " ");
    const city = legacy[raw] ?? raw;
    return /^(UTC|GMT|Etc)/.test(tz) ? "" : city;
  } catch {
    return "";
  }
}

export async function blobFrom(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new ApiError(r.status, "Could not load a photograph.");
  return r.blob();
}
