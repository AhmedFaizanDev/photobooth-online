import { guessCity } from "./api";
// Your clock and a far-away one, for the front page. Each tick moves "there" to the next city.
const DESTS: [string, string, number, number][] = (
  [
    ["Seoul", "Asia/Seoul", 37.57, 126.98], ["Lagos", "Africa/Lagos", 6.52, 3.38], ["Toronto", "America/Toronto", 43.65, -79.38],
    ["Lisbon", "Europe/Lisbon", 38.72, -9.14], ["Melbourne", "Australia/Melbourne", -37.81, 144.96],
    ["Reykjavík", "Atlantic/Reykjavik", 64.15, -21.94], ["Buenos Aires", "America/Argentina/Buenos_Aires", -34.6, -58.38],
    ["Nairobi", "Africa/Nairobi", -1.29, 36.82], ["Osaka", "Asia/Tokyo", 34.69, 135.5], ["Vancouver", "America/Vancouver", 49.28, -123.12],
    ["Dubai", "Asia/Dubai", 25.2, 55.27],
  ] as [string, string, number, number][]
).filter(([, tz]) => tz !== Intl.DateTimeFormat().resolvedOptions().timeZone);

// The colour of the light through a window, hour by hour.
const SKY: [number, number[]][] = [
  [0, [22, 32, 58]], [5, [30, 42, 74]], [6.5, [196, 140, 128]], [8.5, [232, 217, 191]], [12, [241, 236, 224]],
  [16, [234, 214, 178]], [18, [210, 122, 74]], [19.5, [92, 70, 112]], [21, [31, 40, 71]], [24, [22, 32, 58]],
];

class Clock {
  here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  /** Your city, read off the time zone: no permission asked. */
  hereCity = $state(guessCity());
  /** Where you are, if your connection says: for the distance between you. */
  at = $state<[number, number] | null>(null);
  now = $state(new Date());
  i = $state(0);
  there = $derived(DESTS[this.i % DESTS.length]);
  /** Row of the four-row script currently being shown. */
  row = $derived(this.i % 4);

  tick() {
    this.now = new Date();
    this.i++;
  }

  time(tz: string) {
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(this.now).toLowerCase();
  }

  hour(tz: string) {
    const p = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone: tz }).formatToParts(this.now);
    const get = (t: string) => +(p.find((x) => x.type === t)?.value ?? 0);
    return get("hour") + get("minute") / 60;
  }

  /** Kilometres from here to there, as the post flies; null until we know where here is. */
  km(lat: number, lon: number) {
    if (!this.at) return null;
    const r = Math.PI / 180, [a, b] = this.at;
    const h = Math.sin(((lat - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(lat * r) * Math.sin(((lon - b) * r) / 2) ** 2;
    return Math.round(12742 * Math.asin(Math.sqrt(h)));
  }

  /** "3½ hours ahead", "9 hours behind", "the same time". */
  gap(tz: string) {
    const off = (z: string) => {
      const m = new Intl.DateTimeFormat("en-US", { timeZone: z, timeZoneName: "longOffset" }).format(this.now).match(/([+-])(\d\d):?(\d\d)?/);
      return m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +(m[3] ?? 0)) : 0;
    };
    const d = (off(tz) - off(this.here)) / 60;
    if (!d) return "the same time";
    const n = Math.abs(d), whole = Math.floor(n), frac = n - whole;
    const num = (whole || "") + (frac === 0.5 ? "½" : frac === 0.75 ? "¾" : frac === 0.25 ? "¼" : "");
    return `${num} hour${n > 1 ? "s" : ""} ${d > 0 ? "ahead" : "behind"}`;
  }

  sky(tz: string) {
    const h = this.hour(tz);
    const i = SKY.findIndex(([t]) => t > h);
    const [t0, a] = SKY[i - 1], [t1, b] = SKY[i];
    const k = (h - t0) / (t1 - t0);
    return { color: `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(",")})`, night: h < 6.2 || h >= 19 };
  }
}

export const clock = new Clock();

/** Run the clock while `active`; returns a cleanup for $effect. */
export function runClock(ms = 3200) {
  const t = setInterval(() => clock.tick(), ms);
  return () => clearInterval(t);
}
