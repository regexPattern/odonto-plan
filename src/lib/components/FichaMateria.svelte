<script lang="ts">
  import { Calendar, Clock, Star } from "@withicons/svelte/kawaii";
  import { useSvelteFlow } from "@xyflow/svelte";
  import { untrack } from "svelte";
  import { mostrarMateria } from "#lib/graph/viewport.js";
  import { CALIFICACION_MAXIMA, CALIFICACION_MINIMA } from "#lib/plan/calificacion.js";
  import { materiaDe } from "#lib/plan/index.js";
  import progreso from "#lib/progreso/state.svelte.js";
  import { animar } from "#lib/ui/attachments/animar.js";
  import { agrandado, ICONO } from "#lib/ui/icons.js";
  import { esEscritorio, siguienteFrame } from "#lib/ui/screen.js";
  import ui from "#lib/ui/state.svelte.js";
  import AlturaAnimada from "./AlturaAnimada.svelte";
  import Aviso from "./Aviso.svelte";

  const flow = useSvelteFlow();

  const materia = $derived(
    ui.materiaSeleccionada === null ? null : materiaDe(ui.materiaSeleccionada),
  );
  const estado = $derived(materia ? progreso.estadoDe(materia.codigo) : null);
  const calificacion = $derived(materia ? progreso.calificacionDe(materia.codigo) : null);
  let error = $state<string | null>(null);
  let ficha = $state<HTMLElement>();

  // `untrack`: mover la vista lee el viewport de xyflow, que no debe volver a correr el efecto.
  $effect(() => {
    const codigo = materia?.codigo;
    untrack(() => {
      error = null;
      if (codigo) void mostrar(codigo);
    });
  });

  // La ficha recién tiene su alto real después de pintarse.
  async function mostrar(codigo: string) {
    if (esEscritorio()) return mostrarMateria(flow, codigo);
    await siguienteFrame();
    mostrarMateria(flow, codigo, ficha?.getBoundingClientRect().top);
  }

  const aPosicion = (c: number | null) => (c === null ? 0 : c - CALIFICACION_MINIMA + 1);
  const aCalificacion = (p: number) => (p === 0 ? null : p + CALIFICACION_MINIMA - 1);
  const ULTIMA_POSICION = aPosicion(CALIFICACION_MAXIMA);
  const MARCAS = Array.from({ length: ULTIMA_POSICION + 1 }, (_, p) => ({
    posicion: p,
    etiqueta: aCalificacion(p) ?? "—",
  }));
  const fraccion = (p: number) => p / ULTIMA_POSICION;
  const ANCHO_THUMB = 40;
  const ubicacion = (p: number) =>
    `calc(${fraccion(p) * 100}% + ${ANCHO_THUMB / 2 - fraccion(p) * ANCHO_THUMB}px)`;

  const TECLAS_SLIDER = [
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "Home",
    "End",
    "PageUp",
    "PageDown",
  ];

  function bloquearSiHaceFalta(event: PointerEvent | KeyboardEvent) {
    if (!materia || estado !== "bloqueada") return;
    if (event instanceof KeyboardEvent && !TECLAS_SLIDER.includes(event.key)) return;
    event.preventDefault();
    (event.currentTarget as HTMLInputElement).focus();
    error = progreso.errorAlAprobar(materia.codigo, CALIFICACION_MINIMA);
  }

  function alCambiar(event: Event) {
    if (!materia) return;
    const input = event.currentTarget as HTMLInputElement;
    error = progreso.cambiarCalificacion(materia.codigo, aCalificacion(input.valueAsNumber));
    if (error) input.value = String(aPosicion(calificacion));
  }
</script>

<div
  bind:this={ficha}
  class={[
    "divide-y divide-borde superficie *:p-3 max-lg:max-h-[50dvh] max-lg:overflow-y-auto max-lg:overscroll-contain sm:w-72",
    !materia && "hidden",
  ]}
>
  {#if materia && estado}
    <h1 class="text-lg leading-snug font-medium sm:text-xl">
      {materia.nombre}
    </h1>
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-1">
      <div class="wm-trigger flex items-start gap-2">
        <span class="mt-0.5 flex shrink-0" {@attach animar("calendar")}>
          <Calendar {...ICONO.titulo} aria-hidden="true" />
        </span>
        <div><span class="font-medium">Duración:</span> {materia.duracion}</div>
      </div>
      <div class="wm-trigger flex items-start gap-2">
        <span class="mt-0.5 flex shrink-0" {@attach animar("clock", "wiggle")}>
          <Clock {...ICONO.titulo} aria-hidden="true" />
        </span>
        <div><span class="font-medium">Carga horaria:</span> {materia.horas}</div>
      </div>
    </div>
    <div>
      <div class="wm-trigger mb-2 flex items-start gap-2">
        <span class="mt-0.5 flex size-5 shrink-0 items-center justify-center" aria-hidden="true">
          <span class="flex shrink-0" {@attach animar("star", "pop")}>
            <Star {...agrandado(ICONO.titulo, 24)} />
          </span>
        </span>
        <label for="calificacion" class="font-medium">Calificación</label>
      </div>
      {#key materia.codigo}
        <div
          class="relative h-8"
          style:--ancho-thumb="{ANCHO_THUMB}px"
          style:--progreso="{fraccion(aPosicion(calificacion)) * 100}%"
          style:--color-slider="var(--color-bg-{estado})"
        >
          <div
            class="absolute inset-x-[calc(var(--ancho-thumb)/2)] inset-y-[10px] pista"
            aria-hidden="true"
          >
            {#if estado !== "bloqueada"}
              <div
                class="absolute inset-0 rounded-full bg-(--color-slider) [clip-path:inset(0_calc(100%-var(--progreso))_0_0_round_999px)] motion-safe:transition-[background-color] motion-safe:duration-200"
              ></div>
            {/if}
          </div>
          <input
            id="calificacion"
            type="range"
            min="0"
            max={ULTIMA_POSICION}
            step="1"
            value={aPosicion(calificacion)}
            aria-label="Calificación de {materia.nombre}"
            aria-valuetext={calificacion === null ? "Sin aprobar" : String(calificacion)}
            aria-describedby={error ? "calificacion-error" : undefined}
            aria-disabled={estado === "bloqueada"}
            onpointerdown={bloquearSiHaceFalta}
            onkeydown={bloquearSiHaceFalta}
            oninput={alCambiar}
            class="calificacion-input peer relative m-0 block h-8 w-full cursor-pointer bg-transparent p-0 outline-none aria-disabled:cursor-not-allowed"
          />
          <span
            class="pointer-events-none absolute top-1/2 size-5 -translate-1/2 rounded-full border-2 border-white bg-(--color-slider) shadow-[0_1px_3px_rgb(0_0_0/0.35)] outline-2 outline-offset-2 outline-transparent peer-hover:scale-110 peer-focus-visible:outline-(--color-slider) peer-active:scale-110 peer-aria-disabled:scale-100 motion-safe:transition-[scale,background-color,outline-color] motion-safe:duration-200"
            style:left={ubicacion(aPosicion(calificacion))}
            aria-hidden="true"
          ></span>
        </div>
      {/key}
      <AlturaAnimada>
        <div class="relative h-4 text-xs text-texto-tenue" aria-hidden="true">
          {#each MARCAS as marca (marca.posicion)}
            <span class="absolute -translate-x-1/2" style:left={ubicacion(marca.posicion)}>
              {marca.etiqueta}
            </span>
          {/each}
        </div>
        {#if error}
          <Aviso id="calificacion-error" tipo="error" rol="alert" class="mt-2" texto={error} />
        {/if}
      </AlturaAnimada>
    </div>
  {/if}
</div>

<style>
  /* Los pseudo-elementos del input nativo no se pueden estilar con utilidades. */
  .calificacion-input {
    appearance: none;
    -webkit-tap-highlight-color: transparent;
    touch-action: pan-y;
  }

  .calificacion-input::-webkit-slider-runnable-track {
    height: 12px;
    background: transparent;
  }

  .calificacion-input::-moz-range-track {
    height: 12px;
    background: transparent;
  }

  .calificacion-input::-webkit-slider-thumb {
    width: var(--ancho-thumb);
    height: 32px;
    margin-top: -10px;
    appearance: none;
    border: 0;
    background: transparent;
    box-shadow: none;
  }

  .calificacion-input::-moz-range-thumb {
    width: var(--ancho-thumb);
    height: 32px;
    border: 0;
    background: transparent;
    box-shadow: none;
  }
</style>
