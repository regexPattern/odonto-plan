<script lang="ts">
  import Cargador from "@withicons/svelte/solid/icons/loader";
  import { ELECTIVAS_REQUERIDAS, TOTAL_MATERIAS, TOTAL_OBLIGATORIAS } from "#lib/plan/progreso.js";
  import progreso from "#lib/progreso/state.svelte.js";
  import { lanzarConfetti } from "#lib/ui/confetti.js";
  import { ICONO } from "#lib/ui/icons.js";
  import ui from "#lib/ui/state.svelte.js";
  import Muela from "./Muela.svelte";

  const cargando = $derived(!progreso.cargado);
  const resumen = $derived(progreso.resumen);
  const porcentaje = $derived(Math.round(resumen.porcentaje));

  let completa: boolean | null = null;
  $effect(() => {
    if (cargando) return;
    if (resumen.completa && completa === false) void lanzarConfetti();
    completa = resumen.completa;
  });
</script>

<div
  tabindex="-1"
  class={[
    "group relative w-full outline-none motion-safe:transition-[width] motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)]",
    cargando ? "sm:w-80" : "sm:w-[min(23rem,calc(100vw-1rem))]",
  ]}
  onfocusin={() => ui.deseleccionar()}
>
  {#if !cargando}
    <div
      id="detalle-progreso"
      data-visible={ui.detalleProgreso}
      role="tooltip"
      class="pointer-events-none absolute inset-x-0 bottom-full mb-2 flex origin-bottom translate-y-2 scale-98 transform-gpu justify-evenly gap-3 superficie px-3 py-3 text-center text-sm opacity-0 group-focus-within:translate-y-0 group-focus-within:scale-100 group-focus-within:opacity-100 group-focus-within:duration-180 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 group-hover:duration-180 data-[visible=true]:translate-y-0 data-[visible=true]:scale-100 data-[visible=true]:opacity-100 data-[visible=true]:duration-180 motion-safe:transition-[opacity,translate,scale] motion-safe:duration-400 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)]"
    >
      <div>
        <p class="text-xl font-medium tabular-nums">
          <span class="text-bg-aprobada">{resumen.obligatoriasAprobadas}</span> de {TOTAL_OBLIGATORIAS}
        </p>
        <p>obligatorias<br />aprobadas</p>
      </div>
      <div>
        <p class="text-xl font-medium tabular-nums">
          <span class="text-bg-aprobada">{resumen.electivasAprobadas}</span> de {ELECTIVAS_REQUERIDAS}
        </p>
        <p>electivas<br />aprobadas</p>
      </div>
    </div>
  {/if}
  <div class="flex items-center gap-2 rounded-full superficie py-1 pr-4 pl-[11px]">
    {#if cargando}
      <div
        class="-mr-1 flex h-8 flex-1 items-center justify-center gap-2 text-sm font-medium whitespace-nowrap"
        role="status"
      >
        <Cargador
          {...ICONO.texto}
          class="animate-spin text-texto-tenue motion-reduce:animate-none"
          aria-hidden="true"
        />
        <span class="texto-shimmer">Cargando progreso...</span>
      </div>
    {:else}
      <div
        class="relative h-8 flex-1 motion-safe:animate-qr-aparecer"
        role="progressbar"
        aria-label="Progreso de la carrera"
        aria-valuemin="0"
        aria-valuemax={TOTAL_MATERIAS}
        aria-valuenow={resumen.aprobadas}
        aria-valuetext={`${resumen.aprobadas} de ${TOTAL_MATERIAS} materias aprobadas (${porcentaje}%)`}
        style:--p={resumen.porcentaje / 100}
      >
        <div class="absolute inset-x-0 inset-y-[7px] overflow-hidden pista" aria-hidden="true">
          <div
            class="absolute inset-0 bg-bg-aprobada [clip-path:inset(0_calc(100%-(100%-24px)*var(--p)-6px)_0_0)]"
          ></div>
        </div>
        <Muela
          posicion="calc(12px + (100% - 24px) * var(--p))"
          relleno="var(--color-bg-aprobada)"
          contorno="var(--color-fg-aprobada)"
        />
      </div>
      <button
        type="button"
        class="cursor-help text-sm font-medium whitespace-nowrap motion-safe:animate-qr-aparecer"
        aria-describedby="detalle-progreso"
      >
        <span class="font-semibold text-bg-aprobada tabular-nums">{porcentaje}%</span> completado
      </button>
    {/if}
  </div>
</div>
