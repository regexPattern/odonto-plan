<script lang="ts">
  import CloudUpload from "@withicons/svelte/kawaii/icons/cloud-upload";
  import "@xyflow/svelte/dist/style.css";
  import { Background, Panel, SvelteFlow } from "@xyflow/svelte";
  import { mode } from "mode-watcher";
  import { onMount, tick } from "svelte";
  import logo from "#lib/assets/favicon.svg";
  import FichaMateria from "#lib/components/FichaMateria.svelte";
  import Intro from "#lib/components/Intro.svelte";
  import Metadata from "#lib/components/Metadata.svelte";
  import ProgresoCarrera from "#lib/components/ProgresoCarrera.svelte";
  import Sincronizar from "#lib/components/sincronizar/Sincronizar.svelte";
  import Contact from "#lib/components/toolbar/Contact.svelte";
  import Controls from "#lib/components/toolbar/Controls.svelte";
  import Help from "#lib/components/toolbar/Help.svelte";
  import Theme from "#lib/components/toolbar/Theme.svelte";
  import { TIPOS_DE_NODO } from "#lib/graph/index.js";
  import { MAX_ZOOM, MIN_ZOOM } from "#lib/graph/layout.js";
  import graph from "#lib/graph/state.svelte.js";
  import { guardarVista, VISTA_PRERENDER } from "#lib/graph/viewport.js";
  import ViewportControl from "#lib/graph/ViewportControl.svelte";
  import progreso from "#lib/progreso/state.svelte.js";
  import { NOMBRE_SITIO } from "#lib/site.js";
  import { ICONO } from "#lib/ui/icons.js";
  import { siguienteFrame } from "#lib/ui/screen.js";
  import ui from "#lib/ui/state.svelte.js";

  let introduccionLista = $state(false);

  onMount(async () => {
    progreso.cargar();
    // Dos frames: el navegador tiene que haber pintado el progreso real.
    await tick();
    await siguienteFrame();
    await siguienteFrame();
    delete document.documentElement.dataset.progresoPendiente;
  });
</script>

<Metadata />

<main>
  <div id="grafo" class="h-dvh w-full" aria-label="Grafo interactivo de materias">
    <SvelteFlow
      bind:nodes={graph.nodes}
      bind:edges={graph.edges}
      nodeTypes={TIPOS_DE_NODO}
      nodesFocusable={false}
      nodesDraggable={false}
      edgesFocusable={false}
      defaultEdgeOptions={{ selectable: false }}
      onnodeclick={({ node }) => {
        ui.alTocarGrafo();
        if (node.type === "materia") ui.seleccionar(node.id);
        else ui.deseleccionar();
      }}
      onpaneclick={() => {
        ui.alTocarGrafo();
        ui.deseleccionar();
      }}
      onmovestart={(evento) => evento && ui.alTocarGrafo()}
      onmoveend={(_, vista) => guardarVista(vista)}
      colorMode={mode.current ?? "light"}
      initialViewport={VISTA_PRERENDER}
      zoomOnDoubleClick={false}
      minZoom={MIN_ZOOM}
      maxZoom={MAX_ZOOM}
    >
      <ViewportControl />
      <Panel position="top-left" class="pointer-events-none! inset-0! m-0!">
        <div
          class="pointer-events-auto absolute top-2 left-2 flex h-10 items-center gap-2 bg-panel/60 px-2 backdrop-blur-sm sm:h-11 lg:top-4 lg:left-4"
        >
          <img src={logo} alt="" class="h-6 w-6 shrink-0 sm:h-7 sm:w-7" />
          <span class="text-lg font-medium tracking-tight max-[390px]:sr-only sm:text-xl"
            >{NOMBRE_SITIO}</span
          >
        </div>

        <div class="pointer-events-auto absolute top-2 right-2 lg:top-4 lg:right-4">
          {#if introduccionLista}
            <Help />
          {/if}
        </div>

        <div
          class="pointer-events-auto absolute top-2 right-14 flex items-center gap-1.5 sm:right-16 sm:gap-2 lg:top-4 lg:right-auto lg:left-1/2 lg:-translate-x-1/2"
          role="group"
          aria-label="Herramientas"
        >
          <Controls />
          <div class="mx-1 hidden h-8 w-px bg-borde sm:block" aria-hidden="true"></div>
          {#if progreso.cargado}
            <Sincronizar />
          {:else}
            <button class="boton-herramienta" disabled aria-hidden="true" tabindex="-1">
              <span class="flex shrink-0"><CloudUpload {...ICONO.control} /></span>
            </button>
          {/if}
          <Theme />
          <div class="mx-1 hidden h-8 w-px bg-borde sm:block" aria-hidden="true"></div>
          <Contact />
        </div>

        <div
          class="pointer-events-none absolute inset-x-2 bottom-2 flex flex-col items-start gap-2 lg:contents"
        >
          <div
            class="pointer-events-auto w-full sm:w-72 lg:absolute lg:inset-x-auto lg:top-20 lg:right-4 lg:w-auto"
          >
            <FichaMateria />
          </div>

          <div class="pointer-events-auto w-full sm:w-auto lg:absolute lg:bottom-4 lg:left-4">
            <ProgresoCarrera />
          </div>
        </div>
      </Panel>

      <Background />
    </SvelteFlow>
  </div>
  <Intro onlista={() => (introduccionLista = true)} />
</main>
