<script lang="ts">
  import type { Snippet } from "svelte";

  // Cruza el texto con "¡Copiado!" en el mismo lugar, sin que cambie el ancho del botón.
  let {
    copiado,
    class: clase = "",
    claseCopiado = "",
    children,
  }: { copiado: boolean; class?: string; claseCopiado?: string; children: Snippet } = $props();

  const capa =
    "col-start-1 row-start-1 min-w-0 transition-opacity duration-150 motion-reduce:transition-none";
</script>

<span class="grid {clase}" aria-hidden="true">
  <span class={[capa, copiado && "opacity-0"]}>{@render children()}</span>
  <span class={[capa, claseCopiado, !copiado && "opacity-0"]}>¡Copiado!</span>
</span>
