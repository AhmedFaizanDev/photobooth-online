<script lang="ts">
  import { onMount } from "svelte";

  // A brass ring that trails the pointer and swells over anything you can press. Mouse and trackpad only.
  let ring: HTMLDivElement;
  let on = $state(false), hot = $state(false), down = $state(false);

  onMount(() => {
    if (!matchMedia("(pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let x = -100, y = -100, tx = x, ty = y, raf = 0;
    const step = () => {
      x += (tx - x) * 0.2;
      y += (ty - y) * 0.2;
      ring.style.transform = `translate(${x}px, ${y}px)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.2 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      on = true;
      hot = !!(e.target as Element).closest?.("a, button:not(:disabled), input, [role=radio], label, .cell.filled");
      if (!raf) raf = requestAnimationFrame(step);
    };
    const leave = () => (on = false);
    const press = () => (down = true), lift = () => (down = false);
    addEventListener("pointermove", move);
    document.addEventListener("pointerleave", leave);
    addEventListener("pointerdown", press);
    addEventListener("pointerup", lift);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      removeEventListener("pointerdown", press);
      removeEventListener("pointerup", lift);
    };
  });
</script>

<div class="ring" bind:this={ring} class:on class:hot class:down aria-hidden="true"><i></i></div>

<style>
  .ring {
    position: fixed;
    left: 0;
    top: 0;
    z-index: 200;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.3s;
  }
  .ring.on {
    opacity: 1;
  }
  i {
    display: block;
    width: 30px;
    height: 30px;
    margin: -15px 0 0 -15px;
    border-radius: 50%;
    border: 1px solid #ecd39a99;
    transition:
      scale 0.35s var(--ease-spring),
      background 0.3s,
      border-color 0.3s;
  }
  .hot i {
    scale: 1.7;
    border-color: #ecd39a;
    background: #ecd39a1f;
  }
  .down i {
    scale: 0.8;
  }
  .hot.down i {
    scale: 1.4;
  }
  :global(html[data-lamp]) i {
    border-color: #17110f66;
  }
</style>
