<script lang="ts">
  import type { NodeProps } from "@xyflow/svelte";
  import { Handle, Position } from "@xyflow/svelte";
  import { correlativasDe, tieneDependientes } from "#lib/plan/index.js";
  import ui from "#lib/ui/state.svelte.js";
  import type { NodoMateria } from "../types.js";

  let { data }: NodeProps<NodoMateria> = $props();

  const conCorrelativas = $derived(correlativasDe(data.codigo).length > 0);
  const conDependientes = $derived(tieneDependientes(data.codigo));
</script>

{#if conCorrelativas}
  <Handle type="target" position={Position.Left} class="z-10" />
{/if}

<div
  class={[
    "materia-superficie relative flex items-center justify-center border-2 px-3 py-2 text-center leading-tight font-medium motion-safe:transition-colors motion-safe:duration-500",
    data.estado,
    "aprobada:border-border-aprobada aprobada:bg-bg-aprobada aprobada:text-fg-aprobada",
    "desbloqueada:border-border-desbloqueada desbloqueada:bg-bg-desbloqueada desbloqueada:text-fg-desbloqueada",
    "bloqueada:border-dashed bloqueada:border-border-bloqueada bloqueada:bg-bg-bloqueada bloqueada:text-fg-bloqueada",
    ui.materiasResaltadas && "ayuda-destacada",
  ]}
  style:width={`${data.width}px`}
  style:height={`${data.height}px`}
  onanimationend={() => (ui.materiasResaltadas = false)}
>
  {data.nombre}

  {#if data.estado === "aprobada" && data.calificacion !== null}
    <span
      class="absolute -top-3.5 -right-3.5 flex size-7 items-center justify-center rounded-full border-2 border-border-aprobada text-sm leading-none font-bold backdrop-blur-(--superficie-blur)"
    >
      {data.calificacion}
    </span>
  {/if}
</div>

{#if conDependientes}
  <Handle type="source" position={Position.Right} class="z-10" />
{/if}
