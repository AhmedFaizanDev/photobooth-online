<script lang="ts">
  import { onMount } from "svelte";
  import { sfx } from "../lib/audio";
  import { fontsReady, postmark, type PostmarkText } from "../lib/paint";

  let {
    text,
    ink = "#6e1f1c",
    waves = true,
    animate = true,
    onimpact,
  }: { text: PostmarkText; ink?: string; waves?: boolean; animate?: boolean; onimpact?: () => void } = $props();

  let canvas: HTMLCanvasElement;
  let ready = $state(false);

  onMount(async () => {
    await fontsReady();
    const r = (canvas.clientHeight * devicePixelRatio) / 2.4;
    const art = postmark(r, text, ink, waves);
    canvas.width = art.width;
    canvas.height = art.height;
    canvas.getContext("2d")!.drawImage(art, 0, 0);
    ready = true;
    if (animate) setTimeout(() => (sfx.thud(), onimpact?.()), 380);
  });
</script>

<span class="pm" class:waves class:ready class:animate>
  <span class="shadow"></span>
  <canvas bind:this={canvas}></canvas>
</span>

<style>
  .pm {
    position: absolute;
    display: block;
    height: 100%;
    aspect-ratio: 5.6 / 2.4;
    pointer-events: none;
  }
  .pm:not(.waves) {
    aspect-ratio: 1;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    mix-blend-mode: multiply;
    opacity: 0;
  }
  .ready canvas {
    opacity: 0.92;
  }
  .ready.animate canvas {
    animation:
      press 0.5s 0.36s var(--ease-out) both,
      ink 0.6s 0.36s ease-out both;
  }
  /* The stamp's shadow closes in before the impact. */
  .shadow {
    position: absolute;
    left: 0;
    top: 0;
    height: 100%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(closest-side, #00000055, transparent);
    opacity: 0;
  }
  .ready.animate .shadow {
    animation: approach 0.4s ease-in both;
  }
  @keyframes approach {
    from {
      transform: scale(1.9) translate(-6%, -10%);
      opacity: 0;
      filter: blur(10px);
    }
    92% {
      opacity: 0.6;
    }
    to {
      transform: scale(1);
      opacity: 0;
      filter: blur(2px);
    }
  }
  @keyframes press {
    0% {
      transform: scale(1.12) rotate(-2deg);
      opacity: 0;
    }
    35% {
      transform: scale(0.97);
      opacity: 0.95;
    }
    100% {
      transform: scale(1);
      opacity: 0.92;
    }
  }
  @property --spread {
    syntax: "<percentage>";
    inherits: false;
    initial-value: 0%;
  }
  @keyframes ink {
    from {
      --spread: 8%;
    }
    to {
      --spread: 160%;
    }
  }
  .ready.animate canvas {
    -webkit-mask-image: radial-gradient(circle at 21% 50%, #000 var(--spread), transparent calc(var(--spread) + 18%));
    mask-image: radial-gradient(circle at 21% 50%, #000 var(--spread), transparent calc(var(--spread) + 18%));
  }
</style>
