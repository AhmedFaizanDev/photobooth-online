<script lang="ts">
  import { onMount } from "svelte";
  import { Mono } from "../lib/mono";
  import { booth } from "../lib/store.svelte";

  let canvas: HTMLCanvasElement;

  onMount(() => {
    const mono = new Mono(canvas);
    let raf = 0;
    const size = () => {
      const w = Math.min(1280, Math.round(canvas.clientWidth * devicePixelRatio));
      canvas.width = w;
      canvas.height = Math.round(w * 0.75);
    };
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    size();
    let seed = 0;
    const loop = () => {
      const v = booth.camera?.video;
      if (v && v.readyState >= 2) mono.draw(v, true, (seed = (seed + 7.31) % 97));
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  });
</script>

<canvas bind:this={canvas} aria-label="Live camera preview"></canvas>

<style>
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
