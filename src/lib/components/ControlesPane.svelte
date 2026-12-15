<script lang="ts">
  import RotateCcw from "@withicons/svelte/kawaii/icons/rotate-ccw";
  import ZoomIn from "@withicons/svelte/kawaii/icons/zoom-in";
  import ZoomOut from "@withicons/svelte/kawaii/icons/zoom-out";
  import { useSvelteFlow, useViewport } from "@xyflow/svelte";
  import { animarVista } from "#lib/graph/animacion.js";
  import { MAX_ZOOM, MIN_ZOOM, vistaParaAnio } from "#lib/graph/layout.js";
  import graph from "#lib/graph/state.svelte.js";
  import { cargarViewport } from "#lib/graph/viewport.js";
  import { indiceAnioActual } from "#lib/plan/progreso.js";
  import { ICONO } from "#lib/ui/iconos.js";

  const flow = useSvelteFlow();
  const { setViewport, zoomIn, zoomOut } = flow;
  const options = { duration: 200 };

  // Al llegar a un límite de zoom el botón correspondiente se deshabilita.
  const viewport = useViewport();
  const EPSILON = 1e-3;
  const puedeAcercar = $derived(viewport.current.zoom < MAX_ZOOM - EPSILON);
  const puedeAlejar = $derived(viewport.current.zoom > MIN_ZOOM + EPSILON);

  export function inicializarVista() {
    // Actualiza también el controlador de gestos, no solo el transform visual.
    return setViewport(cargarViewport(), { duration: 0 });
  }

  // Centra el año "actual" de cursada.
  function restablecerVista(opciones?: { duracion: number }) {
    const anio = indiceAnioActual(graph.materiasAprobadas);
    animarVista(flow, vistaParaAnio(anio, window.innerWidth), opciones);
  }

  // Al cambiar el ancho del viewport (rotar, abrir un plegable, redimensionar) se recentra el año actual.
  // Se ignoran los cambios de solo alto (p. ej. la barra del navegador en mobile).
  let anchoPrevio = typeof window === "undefined" ? 0 : window.innerWidth;
  function alRedimensionar() {
    if (window.innerWidth === anchoPrevio) return;
    anchoPrevio = window.innerWidth;
    restablecerVista({ duracion: 0 });
  }
</script>

<svelte:window onresize={alRedimensionar} />

<div class="flex items-center gap-1.5 sm:gap-2" role="group" aria-label="Controles de vista">
  <!-- En mobile alcanza con el gesto de pellizcar. -->
  <button
    type="button"
    class="boton-herramienta disabled:cursor-not-allowed disabled:opacity-40 max-sm:hidden!"
    aria-label="Acercar"
    title="Acercar"
    disabled={!puedeAcercar}
    onclick={() => zoomIn(options)}
  >
    <ZoomIn {...ICONO.control} />
  </button>
  <button
    type="button"
    class="boton-herramienta disabled:cursor-not-allowed disabled:opacity-40 max-sm:hidden!"
    aria-label="Alejar"
    title="Alejar"
    disabled={!puedeAlejar}
    onclick={() => zoomOut(options)}
  >
    <ZoomOut {...ICONO.control} />
  </button>
  <button
    type="button"
    class="boton-herramienta"
    aria-label="Restablecer vista"
    title="Restablecer vista"
    onclick={() => restablecerVista()}
  >
    <RotateCcw {...ICONO.control} />
  </button>
</div>
