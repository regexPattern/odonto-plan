<script lang="ts">
  import { Tooth } from "@withicons/svelte/kawaii";
  import { ICONO } from "#lib/ui/icons.js";

  let {
    posicion,
    relleno,
    contorno,
  }: {
    posicion: string;
    relleno: string;
    contorno: string;
  } = $props();
</script>

<span
  class="pointer-events-none absolute top-1/2 flex size-6 -translate-x-1/2 -translate-y-1/2 text-(--contorno) motion-safe:transition-colors motion-safe:duration-200 [&>svg]:drop-shadow-[0_1px_2px_rgb(0_0_0/0.4)] [&>svg>path:first-child]:fill-(--relleno) [&>svg>path:first-child]:[fill-opacity:1] motion-safe:[&>svg>path:first-child]:transition-[fill] motion-safe:[&>svg>path:first-child]:duration-200"
  style:left={posicion}
  style:--relleno={relleno}
  style:--contorno={contorno}
  aria-hidden="true"
>
  <Tooth {...ICONO.control} />
</span>
