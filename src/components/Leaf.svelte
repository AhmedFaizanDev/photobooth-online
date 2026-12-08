<script lang="ts">
  import { onMount } from "svelte";

  // A shower of gold leaf when the print comes out: torn flakes that tumble, catching the lamp as they turn.
  let canvas: HTMLCanvasElement;

  onMount(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = canvas.getContext("2d")!;
    const dpr = devicePixelRatio;
    const w = (canvas.width = innerWidth * dpr), h = (canvas.height = innerHeight * dpr);
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const flakes = Array.from({ length: innerWidth < 700 ? 55 : 110 }, () => {
      const s = rnd(5, 15) * dpr;
      // Each flake is a torn, uneven quad.
      const pts = [[-1, -0.7], [0.9, -1], [1, 0.8], [-0.8, 1]].map(([x, y]) => [(x + rnd(-0.35, 0.35)) * s, (y + rnd(-0.35, 0.35)) * s * 0.7]);
      return {
        pts, x: rnd(0, w), y: rnd(-h * 0.6, -20 * dpr), vx: rnd(-0.4, 0.4) * dpr, vy: rnd(1.1, 2.4) * dpr,
        rot: rnd(0, 6.28), vr: rnd(-0.05, 0.05), spin: rnd(0, 6.28), vs: rnd(0.06, 0.16), sway: rnd(0, 6.28),
      };
    });
    let raf = 0, t0 = 0;
    const loop = (t: number) => {
      t0 ||= t;
      const age = (t - t0) / 1000;
      c.clearRect(0, 0, w, h);
      let alive = 0;
      for (const f of flakes) {
        f.sway += 0.03;
        f.x += f.vx + Math.sin(f.sway) * 0.6 * dpr;
        f.y += f.vy * (0.75 + 0.35 * Math.abs(Math.cos(f.spin))); // flat flakes float, edge-on ones drop
        f.rot += f.vr;
        f.spin += f.vs;
        if (f.y > h + 30 * dpr) continue;
        alive++;
        const turn = Math.cos(f.spin); // -1..1: which face, and how much of it, faces the lamp
        const lit = 0.55 + 0.45 * Math.abs(Math.sin(f.spin * 0.5 + f.rot));
        c.save();
        c.translate(f.x, f.y);
        c.rotate(f.rot);
        c.scale(Math.max(0.08, Math.abs(turn)), 1);
        c.globalAlpha = Math.min(1, 4.5 - age * 0.6);
        // Leaf is never one flat colour: a highlight runs across it, brightest when it faces the lamp.
        const g = c.createLinearGradient(-10 * dpr, -8 * dpr, 10 * dpr, 8 * dpr);
        g.addColorStop(0, `hsl(38, 62%, ${24 + lit * 20}%)`);
        g.addColorStop(0.5, `hsl(44, 85%, ${52 + lit * 34}%)`);
        g.addColorStop(1, `hsl(36, 60%, ${28 + lit * 18}%)`);
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(f.pts[0][0], f.pts[0][1]);
        for (const [x, y] of f.pts.slice(1)) c.lineTo(x, y);
        c.fill();
        c.restore();
      }
      if (alive && age < 7.5) raf = requestAnimationFrame(loop);
      else c.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas {
    position: fixed;
    inset: 0;
    z-index: 40;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
</style>
