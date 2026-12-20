<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import CloudUpload from "@withicons/svelte/kawaii/icons/cloud-upload";
  import FileDown from "@withicons/svelte/kawaii/icons/file-down";
  import FileUp from "@withicons/svelte/kawaii/icons/file-up";
  import QrCode from "@withicons/svelte/kawaii/icons/qr-code";
  import InfoCircle from "@withicons/svelte/line/icons/info-circle";
  import { Tabs } from "bits-ui";
  import { onMount } from "svelte";
  import { PREFIJO_FRAGMENTO } from "#lib/sincronizacion/codigo.js";
  import { ConexionDrive } from "#lib/sincronizacion/drive.svelte.js";
  import type { PuntoDeEstado } from "#lib/sincronizacion/estado.js";
  import { SincronizacionManual, type Seccion } from "#lib/sincronizacion/manual.svelte.js";
  import { MARCA_DRIVE } from "#lib/sincronizacion/sesion.js";
  import { seguirTeclado } from "#lib/ui/attachments/seguir-teclado.js";
  import { tabulable } from "#lib/ui/attachments/tabulable.js";
  import { ICONO } from "#lib/ui/icons.js";
  import ui from "#lib/ui/state.svelte.js";
  import PanelPopover from "../toolbar/PanelPopover.svelte";
  import AlturaAnimada from "./AlturaAnimada.svelte";
  import Enviar from "./Enviar.svelte";
  import GoogleDrive from "./GoogleDrive.svelte";
  import GoogleDriveLogo from "./GoogleDriveLogo.svelte";
  import Recibir from "./Recibir.svelte";

  const drive = new ConexionDrive();
  const sincronizacion = new SincronizacionManual();
  let pestana = $state<"drive" | "manual">("drive");

  const PESTANIAS_MANUAL: { valor: Seccion; nombre: string; icono: typeof FileUp }[] = [
    { valor: "enviar", nombre: "Enviar", icono: FileUp },
    { valor: "recibir", nombre: "Recibir", icono: FileDown },
  ];

  // Diseño provisorio: el definitivo se prototipa aparte.
  const PUNTOS: Record<PuntoDeEstado, { clase: string; etiqueta: string }> = {
    "sin-conexion": { clase: "bg-zinc-400 dark:bg-zinc-500", etiqueta: "sin conexión" },
    atencion: { clase: "bg-amber-500 dark:bg-amber-400", etiqueta: "requiere atención" },
  };

  const punto = $derived(drive.punto && PUNTOS[drive.punto]);

  const LISTA = "grid grid-cols-2 gap-1.5 border border-borde p-1.5";
  const PESTANIA =
    "flex items-center justify-center gap-1.5 px-2 py-2 text-sm font-medium hover:bg-hover data-[state=active]:bg-seleccion";

  function alCambiarAbierto(abierto: boolean) {
    if (abierto) {
      ui.deseleccionarEnMobile();
      return;
    }
    drive.limpiarMensajes();
    sincronizacion.alCerrar();
  }

  onMount(() => {
    const leerFragmento = () => {
      const { hash, pathname, search } = window.location;
      if (!hash.startsWith(PREFIJO_FRAGMENTO)) return;
      void goto(pathname + search, { state: page.state, shallow: true, replace: true });
      pestana = "manual";
      sincronizacion.abrirEnlace(hash);
    };
    leerFragmento();
    window.addEventListener("hashchange", leerFragmento);

    const url = new URL(window.location.href);
    const marca = url.searchParams.get(MARCA_DRIVE);
    if (marca !== null) {
      url.searchParams.delete(MARCA_DRIVE);
      void goto(url.pathname + url.search + url.hash, {
        state: page.state,
        shallow: true,
        replace: true,
      });
      drive.alVolverDeGoogle(marca);
      pestana = "drive";
      ui.sincronizarAbierto = true;
    }

    const detenerDrive = drive.iniciar();

    return () => {
      window.removeEventListener("hashchange", leerFragmento);
      detenerDrive();
    };
  });
</script>

{#snippet indicador()}
  {#if punto}
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-1.5 right-1.5 size-2.5 rounded-full ring-2 ring-(--superficie-base) {punto.clase}"
    ></span>
  {/if}
{/snippet}

<PanelPopover
  etiqueta={punto ? `Sincronizar progreso: ${punto.etiqueta}` : "Sincronizar progreso"}
  titulo="Sincronizar progreso"
  icono={CloudUpload}
  animacion={{ nombre: "cloud-upload", preset: "rise" }}
  bind:open={ui.sincronizarAbierto}
  onOpenChange={alCambiarAbierto}
  adjunto={seguirTeclado}
  {indicador}
  class="max-h-(--bits-popover-content-available-height) w-[calc(100vw-1rem)] max-w-md [scrollbar-width:none] overflow-y-auto overscroll-contain p-4 text-base [&::-webkit-scrollbar]:hidden"
>
  <Tabs.Root
    bind:value={pestana}
    activationMode="manual"
    onValueChange={() => sincronizacion.limpiarMensajes()}
    class="mt-3"
  >
    <Tabs.List class={LISTA}>
      <Tabs.Trigger {@attach tabulable} value="drive" class={PESTANIA}>
        <GoogleDriveLogo />
        Google Drive
      </Tabs.Trigger>
      <Tabs.Trigger {@attach tabulable} value="manual" class={PESTANIA}>
        <QrCode {...ICONO.texto} aria-hidden="true" class="shrink-0 text-link-fuerte" />
        Manual
      </Tabs.Trigger>
    </Tabs.List>

    <Tabs.Content value="drive" class="outline-none">
      <AlturaAnimada>
        <GoogleDrive {drive} />
      </AlturaAnimada>
    </Tabs.Content>

    <Tabs.Content value="manual" class="outline-none">
      <div class="mt-4 flex gap-2 text-sm text-texto-suave" role="note">
        <InfoCircle {...ICONO.texto} aria-hidden="true" class="mt-0.5 shrink-0 text-link-fuerte" />
        <p>
          <strong class="font-medium text-texto">La sincronización es manual.</strong> Los cambios posteriores
          no se actualizan solos, sino que tenés que irlos cargando a medida los vas registrando al final
          de cada cuatrimestre.
        </p>
      </div>

      <Tabs.Root
        bind:value={sincronizacion.seccion}
        activationMode="manual"
        onValueChange={() => sincronizacion.limpiarMensajes()}
        class="mt-4"
      >
        <Tabs.List class={LISTA}>
          {#each PESTANIAS_MANUAL as { valor, nombre, icono: Icono } (valor)}
            <Tabs.Trigger {@attach tabulable} value={valor} class={PESTANIA}>
              <Icono {...ICONO.texto} aria-hidden="true" class="shrink-0 text-link-fuerte" />
              {nombre}
            </Tabs.Trigger>
          {/each}
        </Tabs.List>
        <AlturaAnimada>
          <Tabs.Content value="enviar" class="pt-4 outline-none">
            <Enviar {sincronizacion} />
          </Tabs.Content>
          <Tabs.Content value="recibir" class="pt-4 outline-none">
            <Recibir {sincronizacion} sincronizacionAutomaticaActiva={drive.activa} />
          </Tabs.Content>
        </AlturaAnimada>
      </Tabs.Root>

      {#if sincronizacion.error}
        <p role="alert" class="mt-3 text-sm texto-aviso">
          {sincronizacion.error}
        </p>
      {/if}
    </Tabs.Content>
  </Tabs.Root>
</PanelPopover>
