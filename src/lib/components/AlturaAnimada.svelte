<script lang="ts">
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();

  let alto = $state<number>();
</script>

<!--
  Anima la altura cuando cambia el contenido, para que el panel no salte. El `-m-1 p-1` deja lugar a
  los anillos de foco que `overflow-hidden` recortaría. Dentro de una pestaña oculta `alto` mide 0:
  no se fija la altura hasta volver a medirla.
-->
<div
  class="-m-1 overflow-hidden p-1 transition-[height] duration-200 ease-out motion-reduce:transition-none"
  style:height={alto ? `${alto + 8}px` : undefined}
>
  <div bind:clientHeight={alto}>
    {@render children()}
  </div>
</div>
