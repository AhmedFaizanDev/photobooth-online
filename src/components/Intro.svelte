<script lang="ts">
  /** One orchestrated opening per visit: the house stamp is laid down, cancelled, and the night post is sorted. */
  import { onMount } from "svelte";
  import Postmark from "./Postmark.svelte";

  let { ondone }: { ondone: () => void } = $props();
  let leaving = $state(false);
  let stamped = $state(false);
  let cancel = $state(false);
  const line = "Sorting the night post";

  function leave() {
    if (leaving) return;
    leaving = true;
    try {
      sessionStorage.setItem("npp:intro", "1");
    } catch {}
    setTimeout(ondone, 900);
  }

  onMount(() => {
    const t = setTimeout(leave, 2400);
    const c = setTimeout(() => (cancel = true), 650);
    const skip = () => leave();
    addEventListener("keydown", skip, { once: true });
    return () => (clearTimeout(t), clearTimeout(c), removeEventListener("keydown", skip));
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="intro" class:leaving onclick={leave} aria-hidden="true">
  <div class="half top"></div>
  <div class="half bottom"></div>
  <div class="center">
    <div class="mark" class:stamped>
      <img class="perf" src="/stamps/plate-3.jpg" alt="" />
      {#if cancel}<span class="pm"><Postmark text={{ top: "NORTH POLE POST", bottom: "NIGHT MAIL", day: "DEC 24", year: String(new Date().getFullYear()) }} onimpact={() => (stamped = true)} /></span>{/if}
    </div>
    <p class="line" style:--n={line.length}>{line}<span class="dots"><i>.</i><i>.</i><i>.</i></span></p>
  </div>
</div>

<style>
  .intro {
    position: fixed;
    inset: 0;
    z-index: 100;
    cursor: pointer;
  }
  .half {
    position: absolute;
    left: 0;
    right: 0;
    height: 50.5%;
    background:
      radial-gradient(90% 120% at 50% 100%, #1e4031 0%, transparent 70%),
      var(--felt-0);
    transition: transform 0.9s var(--ease-io);
  }
  .half.top {
    top: 0;
    background:
      radial-gradient(90% 120% at 50% 100%, #1e4031 0%, transparent 70%),
      var(--felt-0);
  }
  .half.bottom {
    bottom: 0;
    background:
      radial-gradient(90% 120% at 50% 0%, #1e4031 0%, transparent 70%),
      var(--felt-0);
  }
  .leaving .top {
    transform: translateY(-100%);
  }
  .leaving .bottom {
    transform: translateY(100%);
  }
  .center {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 34px;
    transition:
      opacity 0.5s,
      scale 0.9s var(--ease-io);
  }
  .leaving .center {
    opacity: 0;
    scale: 1.15;
  }
  .mark {
    position: relative;
    width: clamp(110px, 12vw, 150px);
    animation: lay 0.9s var(--ease-spring) both;
  }
  .mark img {
    display: block;
    width: 100%;
    --hole: 6px;
    rotate: -6deg;
    filter: drop-shadow(0 10px 14px #000a);
  }
  .mark.stamped {
    animation: lay 0.9s var(--ease-spring) both, jolt 0.3s var(--ease-out);
  }
  @keyframes lay {
    from {
      opacity: 0;
      transform: translateY(-50px) rotate(-24deg) scale(1.5);
    }
  }
  @keyframes jolt {
    40% {
      translate: 0 3px;
      scale: 0.97;
    }
  }
  .pm {
    position: absolute;
    left: 38%;
    top: 22%;
    height: 70%;
    rotate: -12deg;
  }
  .line {
    margin: 0;
    font: 400 17px var(--mono);
    color: var(--fg-dim);
    white-space: nowrap;
    overflow: hidden;
    width: 0;
    animation: type calc(var(--n) * 40ms) 0.75s steps(var(--n)) forwards;
  }
  @keyframes type {
    to {
      width: calc(var(--n) * 1ch + 3ch);
    }
  }
  .dots i {
    font-style: normal;
    animation: dot 1.2s infinite;
  }
  .dots i:nth-child(2) {
    animation-delay: 0.2s;
  }
  .dots i:nth-child(3) {
    animation-delay: 0.4s;
  }
  @keyframes dot {
    50% {
      opacity: 0.2;
    }
  }
</style>
