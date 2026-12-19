<script lang="ts">
  import { replaceState } from "$app/navigation";
  import { page } from "$app/state";
  import AlertTriangle from "@withicons/svelte/kawaii/icons/alert-triangle";
  import CloudUpload from "@withicons/svelte/kawaii/icons/cloud-upload";
  import FileDown from "@withicons/svelte/kawaii/icons/file-down";
  import FileUp from "@withicons/svelte/kawaii/icons/file-up";
  import { Tabs } from "bits-ui";
  import { onMount } from "svelte";
  import { PREFIJO_FRAGMENTO } from "#lib/sincronizacion/codigo.js";
  import { SincronizacionManual, type Seccion } from "#lib/sincronizacion/manual.svelte.js";
  import { seguirTeclado } from "#lib/ui/attachments/seguir-teclado.js";
  import { tabulable } from "#lib/ui/attachments/tabulable.js";
  import { ICONO } from "#lib/ui/icons.js";
  import ui from "#lib/ui/state.svelte.js";
  import PanelPopover from "../toolbar/PanelPopover.svelte";
  import Enviar from "./Enviar.svelte";
  import Recibir from "./Recibir.svelte";

  const sincronizacion = new SincronizacionManual();
  let alto = $state<number>();

  const PESTANIAS: { valor: Seccion; nombre: string; icono: typeof FileUp }[] = [
    { valor: "enviar", nombre: "Enviar", icono: FileUp },
    { valor: "recibir", nombre: "Recibir", icono: FileDown },
  ];

  function alCambiarAbierto(abierto: boolean) {
    if (abierto) ui.deseleccionarEnMobile();
    else sincronizacion.alCerrar();
  }

  onMount(() => {
    const leerFragmento = () => {
      const { hash, pathname, search } = window.location;
      if (!hash.startsWith(PREFIJO_FRAGMENTO)) return;
      replaceState(pathname + search, page.state);
      sincronizacion.abrirEnlace(hash);
    };
    leerFragmento();
    window.addEventListener("hashchange", leerFragmento);
    return () => window.removeEventListener("hashchange", leerFragmento);
  });
</script>

<PanelPopover
  etiqueta="Sincronizar progreso"
  titulo="Sincronizar progreso"
  icono={CloudUpload}
  animacion={{ nombre: "cloud-upload", preset: "rise" }}
  bind:open={ui.sincronizarAbierto}
  onOpenChange={alCambiarAbierto}
  adjunto={seguirTeclado}
  class="max-h-(--bits-popover-content-available-height) w-[calc(100vw-1rem)] max-w-md [scrollbar-width:none] overflow-y-auto overscroll-contain p-4 text-base [&::-webkit-scrollbar]:hidden"
>
  <div
    class="mt-3 flex gap-2 border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200"
    role="note"
  >
    <AlertTriangle {...ICONO.texto} aria-hidden="true" class="mt-0.5 shrink-0 texto-aviso" />
    <p>
      <strong class="font-medium">La sincronización es manual.</strong> Los cambios posteriores no se
      actualizan solos, sino que tenés que irlos cargando a medida los vas registrando al final de cada
      cuatrimestre.
    </p>
  </div>

  <Tabs.Root
    bind:value={sincronizacion.seccion}
    activationMode="manual"
    onValueChange={() => sincronizacion.limpiarMensajes()}
    class="mt-4"
  >
    <Tabs.List class="grid grid-cols-2 gap-1.5 border border-borde p-1.5">
      {#each PESTANIAS as { valor, nombre, icono: Icono } (valor)}
        <Tabs.Trigger
          {@attach tabulable}
          value={valor}
          class="flex items-center justify-center gap-1.5 px-2 py-2 text-sm font-medium hover:bg-hover data-[state=active]:bg-seleccion"
        >
          <Icono {...ICONO.texto} aria-hidden="true" class="shrink-0 text-link-fuerte" />
          {nombre}
        </Tabs.Trigger>
      {/each}
    </Tabs.List>
    <div
      class="-m-1 overflow-hidden p-1 transition-[height] duration-200 ease-out motion-reduce:transition-none"
      style:height={alto === undefined ? undefined : `${alto + 8}px`}
    >
      <div bind:clientHeight={alto}>
        <Tabs.Content value="enviar" class="pt-4 outline-none">
          <Enviar {sincronizacion} />
        </Tabs.Content>
        <Tabs.Content value="recibir" class="pt-4 outline-none">
          <Recibir {sincronizacion} />
        </Tabs.Content>
      </div>
    </div>
  </Tabs.Root>

  {#if sincronizacion.error}
    <p role="alert" class="mt-3 text-sm texto-aviso">
      {sincronizacion.error}
    </p>
  {/if}
</PanelPopover>
