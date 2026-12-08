<script lang="ts">
  /** Lines rise out of a mask while the ink settles: weight and softness ease in like a fresh impression. */
  let { lines, size = "lg" }: { lines: string[]; size?: "lg" | "md" } = $props();
</script>

{#key lines.join("|")}
  <h1 class={size} tabindex="-1">
    {#each lines as line, i (i)}
      <span class="line"><span class="in" style:animation-delay="{i * 90 + 60}ms">{line}</span></span>
    {/each}
  </h1>
{/key}

<style>
  h1 {
    margin: 28px 0 18px;
    font-family: var(--serif);
    font-weight: 300;
    letter-spacing: -0.025em;
    line-height: 0.92;
    outline: none;
  }
  .lg {
    font-size: clamp(52px, min(6vw, 10vh), 96px);
  }
  .md {
    font-size: clamp(46px, min(5vw, 8.4vh), 80px);
  }
  .line {
    display: block;
    overflow: hidden;
    padding-bottom: 0.08em;
    margin-bottom: -0.08em;
  }
  .in {
    display: inline-block;
    animation: rise 1s var(--ease-out) both;
  }
  @keyframes rise {
    from {
      transform: translateY(105%) rotate(2deg);
      letter-spacing: 0.04em;
      opacity: 0;
    }
  }
</style>
