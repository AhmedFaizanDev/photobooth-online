<script lang="ts">
  import { onMount } from "svelte";

  // Dust drifting through the desk lamp's cone. Quiet, slow, and off for reduced motion.
  let canvas: HTMLCanvasElement;

  onMount(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = canvas.getContext("2d")!;
    let w = 0, h = 0, raf = 0;
    const size = () => {
      w = canvas.width = innerWidth * devicePixelRatio;
      h = canvas.height = innerHeight * devicePixelRatio;
    };
    size();
    addEventListener("resize", size);
    const motes = Array.from({ length: 46 }, () => ({
      x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + 0.4,
      a: Math.random() * 0.35 + 0.05, s: Math.random() * 0.00012 + 0.00004, p: Math.random() * 6.28,
    }));
    const loop = (t: number) => {
      c.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.y -= m.s * 16;
        if (m.y < -0.02) (m.y = 1.02), (m.x = Math.random());
        const x = (m.x + Math.sin(t / 4000 + m.p) * 0.01) * w;
        const cone = 1 - Math.min(1, Math.abs(m.x - 0.5) * 2.2) * (1 - m.y) * 0.9;
        c.globalAlpha = m.a * cone;
        c.fillStyle = "#f6e7c8";
        c.beginPath();
        c.arc(x, m.y * h, m.r * devicePixelRatio, 0, 6.29);
        c.fill();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
    };
  });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
    pointer-events: none;
    mix-blend-mode: screen;
  }
  :global(html[data-lamp]) canvas {
    opacity: 0;
    transition: opacity 1s;
  }
</style>
