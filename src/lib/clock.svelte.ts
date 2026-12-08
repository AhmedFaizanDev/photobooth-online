// Your clock and a far-away one, for the front page. Each tick moves "there" to the next city.
const DESTS: [string, string][] = (
  [
    ["Seoul", "Asia/Seoul"], ["Lagos", "Africa/Lagos"], ["Toronto", "America/Toronto"], ["Lisbon", "Europe/Lisbon"],
    ["Melbourne", "Australia/Melbourne"], ["Reykjavík", "Atlantic/Reykjavik"], ["Buenos Aires", "America/Argentina/Buenos_Aires"],
    ["Nairobi", "Africa/Nairobi"], ["Osaka", "Asia/Tokyo"], ["Vancouver", "America/Vancouver"], ["Dubai", "Asia/Dubai"],
  ] as [string, string][]
).filter(([, tz]) => tz !== Intl.DateTimeFormat().resolvedOptions().timeZone);

// The colour of the light through a window, hour by hour.
const SKY: [number, number[]][] = [
  [0, [22, 32, 58]], [5, [30, 42, 74]], [6.5, [196, 140, 128]], [8.5, [232, 217, 191]], [12, [241, 236, 224]],
  [16, [234, 214, 178]], [18, [210, 122, 74]], [19.5, [92, 70, 112]], [21, [31, 40, 71]], [24, [22, 32, 58]],
];

class Clock {
  here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  /** Your city, read off the time zone: no permission asked. */
  hereCity = this.here.split("/").pop()!.replace(/_/g, " ");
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
