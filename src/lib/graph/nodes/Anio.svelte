<script lang="ts">
  import { useSvelteFlow, type NodeProps } from "@xyflow/svelte";
  import type { NodoAnio } from "../types.js";
  import { centrarAnio } from "../viewport.js";

  let { data }: NodeProps<NodoAnio> = $props();
  const flow = useSvelteFlow();
</script>

<div
  class="pointer-events-none flex items-center justify-center text-center text-3xl leading-tight font-semibold"
  style:width={`${data.width}px`}
  style:height={`${data.height}px`}
>
  <button
    type="button"
    class="nodrag nopan pointer-events-auto cursor-pointer px-8 py-1"
    title="Clic para centrar este año"
    onclick={(event) => {
      event.stopPropagation();
      centrarAnio(flow, data.indice);
    }}
    onkeydown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        centrarAnio(flow, data.indice);
      }
    }}
  >
    {data.descripcion}
  </button>
</div>
