<script lang="ts">
  import { Tooth } from "@withicons/svelte/kawaii";
  import Cargador from "@withicons/svelte/solid/icons/loader";
  import graph from "#lib/graph/state.svelte.js";
  import {
    calcularProgreso,
    ELECTIVAS_REQUERIDAS,
    TOTAL_MATERIAS,
    TOTAL_OBLIGATORIAS,
  } from "#lib/plan/progreso.js";
  import { lanzarConfetti } from "#lib/ui/confetti.js";
  import { escucharAyuda, escucharClicEnCanvas, EVENTOS_AYUDA } from "#lib/ui/eventos.js";
  import { ICONO, mascota } from "#lib/ui/iconos.js";

  let { cargando = false }: { cargando?: boolean } = $props();

  const progreso = $derived(calcularProgreso(graph.materiasAprobadas));
  const porcentaje = $derived(Math.round(progreso.porcentaje));

  // Desde la ayuda: abre el detalle solo y lo cierra a los 5 segundos.
  let detalleAyuda = $state(false);
  let temporizadorDetalle: ReturnType<typeof setTimeout>;

  function mostrarDetalleAyuda() {
    detalleAyuda = true;
    clearTimeout(temporizadorDetalle);
    temporizadorDetalle = setTimeout(() => (detalleAyuda = false), 5000);
  }

  $effect(() => {
    const dejarDeEscuchar = escucharAyuda(EVENTOS_AYUDA.progreso, mostrarDetalleAyuda);
    return () => {
      dejarDeEscuchar();
      clearTimeout(temporizadorDetalle);
    };
  });

  // Un clic en el canvas cierra el detalle abierto desde la ayuda.
  $effect(() => {
    if (detalleAyuda) return escucharClicEnCanvas(() => (detalleAyuda = false));
  });

  let completa: boolean | null = null;

  $effect(() => {
    if (cargando) return;
    // Solo al pasar a 100% (no al cargar una carrera ya completa).
    if (progreso.completa && completa === false) void lanzarConfetti();
    completa = progreso.completa;
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  tabindex="-1"
  class={[
    "group relative w-full outline-none motion-safe:transition-[width] motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)]",
    cargando ? "sm:w-80" : "sm:w-[min(23rem,calc(100vw-1rem))]",
  ]}
  onclick={() => graph.deseleccionarMateria()}
>
  {#if !cargando}
    <div
      id="detalle-progreso"
      data-visible={detalleAyuda}
      role="tooltip"
      class="pointer-events-none absolute inset-x-0 bottom-full mb-2 flex origin-bottom translate-y-2 scale-98 transform-gpu justify-evenly gap-3 superficie px-3 py-3 text-center text-sm opacity-0 group-focus-within:translate-y-0 group-focus-within:scale-100 group-focus-within:opacity-100 group-focus-within:duration-180 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 group-hover:duration-180 data-[visible=true]:translate-y-0 data-[visible=true]:scale-100 data-[visible=true]:opacity-100 data-[visible=true]:duration-180 motion-safe:transition-[opacity,translate,scale] motion-safe:duration-400 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)]"
    >
      <div>
        <p class="text-xl font-medium tabular-nums">
          <span class="text-bg-aprobada">{progreso.obligatoriasAprobadas}</span> de {TOTAL_OBLIGATORIAS}
        </p>
        <p>obligatorias<br />aprobadas</p>
      </div>
      <div>
        <p class="text-xl font-medium tabular-nums">
          <span class="text-bg-aprobada">{progreso.electivasAprobadas}</span> de {ELECTIVAS_REQUERIDAS}
        </p>
        <p>electivas<br />aprobadas</p>
      </div>
    </div>
  {/if}
  <div
    data-ayuda="progreso"
    class="flex items-center gap-2 rounded-full superficie py-1 pr-4 pl-[11px]"
  >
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
        aria-valuenow={progreso.aprobadas}
        aria-valuetext={`${progreso.aprobadas} de ${TOTAL_MATERIAS} materias aprobadas (${porcentaje}%)`}
        style={`--p: ${progreso.porcentaje / 100}`}
      >
        <div
          class="absolute inset-x-0 inset-y-[7px] overflow-hidden rounded-full bg-pista ring-1 ring-pista-anillo"
          aria-hidden="true"
        >
          <div
            class="absolute inset-0 bg-bg-aprobada [clip-path:inset(0_calc(100%-(100%-24px)*var(--p)-6px)_0_0)]"
          ></div>
        </div>
        <span
          class="pointer-events-none absolute top-1/2 flex size-6 -translate-x-1/2 -translate-y-1/2 text-fg-aprobada drop-shadow-[0_1px_2px_rgb(0_0_0/0.4)] [&_svg>path:first-child]:fill-bg-aprobada [&_svg>path:first-child]:[fill-opacity:1]"
          style:left="calc(12px + (100% - 24px) * var(--p))"
          aria-hidden="true"
        >
          <Tooth {...mascota(24)} />
        </span>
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
