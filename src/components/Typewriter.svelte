<script lang="ts">
  import { now, sfx } from "../lib/audio";

  /** Types `text` starting at audio time `at`, with a key clack per character. */
  let { text, at = now(), rate = 0.034 }: { text: string; at?: number; rate?: number } = $props();
  let shown = $state(0);

  $effect(() => {
    const t0 = Math.max(at, now());
    shown = 0;
    [...text].forEach((ch, i) => ch !== " " && sfx.clack(t0 + i * rate));
    let raf = 0;
    const step = () => {
      shown = Math.min(text.length, Math.max(0, Math.floor((now() - t0) / rate) + 1));
      if (shown < text.length) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  });
</script>

<span class="tw" aria-label={text}><span aria-hidden="true">{text.slice(0, shown)}</span><i class:done={shown >= text.length} aria-hidden="true"></i></span>

<style>
  i {
    display: inline-block;
    width: 0.5em;
    height: 0.95em;
    margin-left: 2px;
    vertical-align: -0.12em;
    background: currentColor;
    opacity: 0.8;
  }
  i.done {
    animation: blink 1s steps(1) infinite;
  }
  @keyframes blink {
    50% {
      opacity: 0;
    }
  }
</style>
