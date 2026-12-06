<script lang="ts">
  import { onMount } from "svelte";
  import { sfx } from "../lib/audio";

  let { src, onprinted }: { src: string; onprinted: () => void } = $props();
  let print: HTMLImageElement, slot: HTMLElement, sheen: HTMLElement;
  let finished = false;

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function run() {
    await print.decode().catch(() => {});
    await slot.animate([{ transform: "translateY(-30px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 700, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" }).finished;
    await wait(250);
    // A stepper motor feeds the print out in four detents.
    for (let i = 1; i <= 4 && !finished; i++) {
      sfx.motor(undefined, 0.42);
      await print.animate([{ transform: `translateY(${-100 + (i - 1) * 25}%)` }, { transform: `translateY(${-100 + i * 25}%)` }], {
        duration: 440, easing: "cubic-bezier(.3,.7,.25,1)", fill: "forwards",
      }).finished;
      await wait(230);
    }
    if (finished) return;
    sheen.animate([{ backgroundPosition: "160% 0" }, { backgroundPosition: "-60% 0" }], { duration: 1400, easing: "cubic-bezier(.65,0,.35,1)", fill: "both" });
    await wait(900);
    done();
  }

  function done() {
    if (finished) return;
    finished = true;
    print.getAnimations().forEach((a) => a.cancel());
    print.style.transform = "none";
    slot.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-12px)" }], { duration: 600, fill: "both", easing: "ease-in" });
    print.parentElement!.animate([{ transform: "none" }, { transform: "translateY(10px) rotate(-1.2deg)" }], { duration: 900, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "both" });
    sfx.slide(undefined, 0.3);
    onprinted();
  }

  onMount(() => {
    run();
  });
</script>

<div class="printer">
  <div class="slot" bind:this={slot} aria-hidden="true">
    <span class="screw"></span><span class="plate">North Pole Post · Delivery</span><span class="screw"></span>
    <span class="mouth"></span>
  </div>
  <button class="feed" onclick={done} aria-label="Skip the printing animation">
    <div class="paper">
      <img bind:this={print} {src} alt="The finished North Pole Post strip" />
      <span class="sheen" bind:this={sheen}></span>
    </div>
  </button>
</div>

<style>
  .printer {
    position: relative;
    width: calc(var(--sw) * 1.02);
    display: grid;
    justify-items: center;
  }
  .slot {
    position: relative;
    z-index: 2;
    width: 112%;
    height: calc(var(--sw) * 0.13);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 6%;
    border-radius: 10px 10px 6px 6px;
    background: linear-gradient(180deg, #f1dcaa 0%, #c39c58 35%, #8a6a35 70%, #5e461f 100%);
    box-shadow:
      inset 0 1px 0 #fff6,
      inset 0 -2px 4px #0006,
      0 14px 30px -10px #000c;
  }
  .plate {
    font: 600 calc(var(--sw) * 0.026) var(--cond);
    letter-spacing: 0.3em;
    text-transform: uppercase;
    color: #3a2a10;
    text-shadow: 0 1px 0 #fff6;
  }
  .screw {
    width: calc(var(--sw) * 0.03);
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, #fff4d0, #8a6a35 60%, #3a2a10);
    box-shadow: 0 1px 1px #0008;
  }
  .mouth {
    position: absolute;
    left: 5%;
    right: 5%;
    bottom: -4px;
    height: 8px;
    border-radius: 4px;
    background: #0c0905;
    box-shadow: inset 0 2px 4px #000;
  }
  .feed {
    position: relative;
    z-index: 1;
    width: 100%;
    margin-top: -2px;
    padding: 0;
    border: 0;
    background: none;
    overflow: hidden;
    cursor: pointer;
  }
  .paper {
    position: relative;
  }
  img {
    display: block;
    width: 100%;
    transform: translateY(-100%);
    box-shadow: 0 30px 50px -20px #000c;
  }
  .sheen {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(110deg, transparent 38%, #ffffff55 48%, #ffffff10 52%, transparent 62%) no-repeat;
    background-size: 260% 100%;
    background-position: 160% 0;
    mix-blend-mode: soft-light;
  }
</style>
