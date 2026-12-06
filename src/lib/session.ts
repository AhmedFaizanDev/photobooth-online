// The booth's conductor: turns a song's beat map into prompts, a 3·2·1 count, and shutters,
// all read from the audio clock so sight and sound never drift apart.
import { latency, now, play, sfx, type Playback } from "./audio";
import type { Song } from "./songs";

export interface SessionHooks {
  prompt(shot: number, at: number): void;
  count(n: number | null): void;
  shutter(shot: number): void | Promise<void>;
  done(): void;
}

export interface Session {
  playback: Playback;
  cancel(): void;
}

/** Run `shots` (indexes into the song's shutters). A single retake plays a shortened phrase. */
export function runSession(song: Song, shots: number[], hooks: SessionHooks): Session {
  const single = shots.length === 1;
  const lastShutter = song.shutters[shots.length - 1];
  const playback = play(song, single ? lastShutter + 3 : song.end);
  const t = playback.at;
  type Ev = { at: number; run(): void };
  const evs: Ev[] = [];

  shots.forEach((slot, k) => {
    const shutterBeat = song.shutters[k];
    const promptBeat = k === 0 ? 0 : song.shutters[k - 1] + 0.75;
    evs.push({ at: t(promptBeat), run: () => hooks.prompt(slot, t(promptBeat)) });
    for (const n of [3, 2, 1]) {
      evs.push({ at: t(shutterBeat - n), run: () => hooks.count(n) });
      sfx.count(t(shutterBeat - n), n === 1);
    }
    sfx.shutter(t(shutterBeat));
    evs.push({ at: t(shutterBeat), run: () => (hooks.count(null), hooks.shutter(slot)) });
  });
  evs.push({ at: t(lastShutter) + 0.9, run: () => hooks.done() });

  let i = 0, raf = 0, cancelled = false;
  const tick = () => {
    if (cancelled) return;
    const heard = now() - latency();
    while (i < evs.length && heard >= evs[i].at) evs[i++].run();
    if (i < evs.length) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    playback,
    cancel() {
      cancelled = true;
      cancelAnimationFrame(raf);
      playback.stop(0.4);
    },
  };
}
