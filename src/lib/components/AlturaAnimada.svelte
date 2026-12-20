<script lang="ts">
  import type { Snippet } from "svelte";

  const MARGEN_ANILLO_FOCO_PX = 4;

  let { children }: { children: Snippet } = $props();

  let alto = $state<number>();
</script>

<div
  class="overflow-hidden transition-[height] duration-200 ease-out motion-reduce:transition-none"
  style:margin="-{MARGEN_ANILLO_FOCO_PX}px"
  style:padding="{MARGEN_ANILLO_FOCO_PX}px"
  style:height={alto !== undefined && alto > 0
    ? `${alto + MARGEN_ANILLO_FOCO_PX * 2}px`
    : undefined}
>
  <div bind:clientHeight={alto}>
    {@render children()}
  </div>
</div>
