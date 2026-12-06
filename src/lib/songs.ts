// Public-domain carols, arranged as beat maps. Every timing in the booth derives from these beats.
export type Voice = "musicbox" | "celesta" | "piano";
export type Style = "waltz" | "jingle";

export interface Song {
  bpm: number;
  beatsPerBar: number;
  voice: Voice;
  style: Style;
  /** [startBeat, durationBeats, note] */
  melody: [number, number, string][];
  /** one chord per bar from bar 0 (intro), e.g. "C", "G7", "Em" */
  chords: string[];
  /** beats on which the four shutters fire */
  shutters: [number, number, number, number];
  end: number;
}

// Compact melody notation: "G4:1.5 A4:.5 G4" -> sequential notes from a start beat. Default duration 1.
function line(start: number, s: string): [number, number, string][] {
  let t = start;
  return s.split(/\s+/).map((tok) => {
    const [n, d] = tok.split(":");
    const dur = d ? parseFloat(d) : 1;
    const out: [number, number, string] = [t, dur, n];
    t += dur;
    return out;
  });
}

export const SONGS: Record<"silent" | "jingle" | "wewish", Song> = {
  silent: {
    bpm: 72,
    beatsPerBar: 3,
    voice: "musicbox",
    style: "waltz",
    melody: line(3, "G5:1.5 A5:.5 G5 E5:3 G5:1.5 A5:.5 G5 E5:3 D6:2 D6 B5:3 C6:2 C6 G5:3 A5:2 A5 C6:1.5 B5:.5 A5 G5:1.5 A5:.5 G5 E5:3"),
    chords: ["C", "C", "C", "C", "C", "G7", "G7", "C", "C", "F", "F", "C", "C", "C"],
    shutters: [6, 12, 18, 24],
    end: 39,
  },
  jingle: {
    bpm: 108,
    beatsPerBar: 4,
    voice: "celesta",
    style: "jingle",
    melody: line(
      4,
      "E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 E5 D5 D5 E5 D5:2 G5:2 " +
        "E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4",
    ),
    chords: ["C", "C", "C", "C", "C", "F", "C", "D7", "G7", "C", "C", "C", "C", "F", "C", "G7", "C", "C"],
    shutters: [8, 16, 24, 32],
    end: 72,
  },
  wewish: {
    bpm: 88,
    beatsPerBar: 3,
    voice: "piano",
    style: "waltz",
    melody: [
      ...line(2, "D5"),
      ...line(3, "G5 G5:.5 A5:.5 G5:.5 F#5:.5 E5 E5 E5 A5 A5:.5 B5:.5 A5:.5 G5:.5 F#5 D5 D5 B5 B5:.5 C6:.5 B5:.5 A5:.5 G5 E5 D5:.5 D5:.5 E5 A5 F#5 G5:3"),
      ...line(27, "B5 B5:.5 C6:.5 B5:.5 A5:.5 G5 E5 D5:.5 D5:.5 E5 A5 F#5 G5:3"),
    ],
    chords: ["G", "G", "C", "A7", "D", "B7", "Em", "C", "G", "B7", "Em", "C", "G", "G"],
    shutters: [6, 12, 18, 24],
    end: 39,
  },
};

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function midi(n: string) {
  const m = n.match(/^([A-G])(#|b)?(-?\d)$/);
  if (!m) throw new Error("Bad note " + n);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}

export const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Chord symbol -> root midi (octave 3) and intervals. */
export function chord(sym: string) {
  const m = sym.match(/^([A-G])(#|b)?(m)?(7)?$/)!;
  const root = 48 + NAMES[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  const iv = m[3] ? [0, 3, 7] : [0, 4, 7];
  if (m[4]) iv.push(10);
  return { root, iv };
}

/** Seconds per beat. */
export const spb = (s: Song) => 60 / s.bpm;

if (import.meta.env?.DEV) {
  // ponytail: dev-only self-check that every melody fits its bar grid and shutters land on beats inside the song.
  for (const [k, s] of Object.entries(SONGS)) {
    const last = s.melody[s.melody.length - 1];
    console.assert(last[0] + last[1] <= s.end, k + " melody overruns end");
    console.assert(s.chords.length * s.beatsPerBar >= s.end - s.beatsPerBar, k + " chords too short");
    console.assert(s.shutters.every((b) => b < s.end), k + " shutter beyond end");
  }
}
