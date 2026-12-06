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
    margin: 22px 0 20px;
    font-weight: 380;
    font-variation-settings: "SOFT" 100, "WONK" 0;
    letter-spacing: -0.035em;
    line-height: 0.98;
    outline: none;
  }
  .lg {
    font-size: clamp(42px, min(5vw, 8.2vh), 88px);
  }
  .md {
    font-size: clamp(34px, min(3.6vw, 6vh), 60px);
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
      font-weight: 200;
      letter-spacing: 0.02em;
    }
    60% {
      font-weight: 420;
    }
  }
</style>
