<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import type { WithIconComponent } from "@withicons/svelte";
  import AlertCircle from "@withicons/svelte/kawaii/icons/alert-circle";
  import CloudOff from "@withicons/svelte/kawaii/icons/cloud-off";
  import CloudUpload from "@withicons/svelte/kawaii/icons/cloud-upload";
  import FileDown from "@withicons/svelte/kawaii/icons/file-down";
  import FileUp from "@withicons/svelte/kawaii/icons/file-up";
  import QrCode from "@withicons/svelte/kawaii/icons/qr-code";
  import { Tabs } from "bits-ui";
  import { onMount } from "svelte";
  import { PREFIJO_FRAGMENTO } from "#lib/sincronizacion/codigo.js";
  import { ConexionDrive } from "#lib/sincronizacion/drive.svelte.js";
  import type { IndicadorDeEstado } from "#lib/sincronizacion/estado.js";
  import { SincronizacionManual, type Seccion } from "#lib/sincronizacion/manual.svelte.js";
  import { MARCA_DRIVE } from "#lib/sincronizacion/sesion.js";
  import { seguirTeclado } from "#lib/ui/attachments/seguir-teclado.js";
  import { tabulable } from "#lib/ui/attachments/tabulable.js";
  import { ICONO } from "#lib/ui/icons.js";
  import ui from "#lib/ui/state.svelte.js";
  import AlturaAnimada from "../AlturaAnimada.svelte";
  import Aviso from "../Aviso.svelte";
  import PanelPopover from "../toolbar/PanelPopover.svelte";
  import Conflicto from "./Conflicto.svelte";
  import Enviar from "./Enviar.svelte";
  import GoogleDrive from "./GoogleDrive.svelte";
  import GoogleDriveLogo from "./GoogleDriveLogo.svelte";
  import Recibir from "./Recibir.svelte";

  const drive = new ConexionDrive();
  let conflictoAbierto = $state(false);
  let avisado = false;
  function abrirConflicto() {
    ui.sincronizarAbierto = false;
    conflictoAbierto = true;
  }

  $effect(() => {
    if (drive.estado.tipo === "conflicto" && !avisado) {
      avisado = true;
      abrirConflicto();
    }
  });

  const sincronizacion = new SincronizacionManual();
  let pestana = $state<"drive" | "manual">("drive");

  const PESTANIAS_MANUAL: { valor: Seccion; nombre: string; icono: typeof FileUp }[] = [
    { valor: "enviar", nombre: "Enviar", icono: FileUp },
    { valor: "recibir", nombre: "Recibir", icono: FileDown },
  ];

  type Boton = {
    icono: WithIconComponent;
    animacion: { nombre: string; preset?: string };
    etiqueta: string;
    clase?: string;
  };

  const BOTONES: Record<IndicadorDeEstado | "normal", Boton> = {
    normal: {
      icono: CloudUpload,
      animacion: { nombre: "cloud-upload", preset: "rise" },
      etiqueta: "Sincronizar progreso",
    },
    "sin-conexion": {
      icono: CloudOff,
      animacion: { nombre: "cloud-off" },
      etiqueta: "Sincronizar progreso: sin conexión",
    },
    atencion: {
      icono: AlertCircle,
      animacion: { nombre: "alert-circle" },
      etiqueta: "Sincronizar progreso: requiere atención",
      // Los mismos colores que el aviso de advertencia del panel.
      clase: "fill-yellow-300 text-yellow-950",
    },
  };

  const boton = $derived(BOTONES[drive.indicador ?? "normal"]);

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

<PanelPopover
  etiqueta={boton.etiqueta}
  titulo="Sincronizar progreso"
  icono={boton.icono}
  iconoTitulo={CloudUpload}
  claseIcono={boton.clase}
  animacion={boton.animacion}
  bind:open={ui.sincronizarAbierto}
  onOpenChange={alCambiarAbierto}
  adjunto={seguirTeclado}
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
        <GoogleDrive {drive} {abrirConflicto} />
      </AlturaAnimada>
    </Tabs.Content>

    <Tabs.Content value="manual" class="outline-none">
      <Aviso
        tipo="informacion"
        rol="note"
        class="mt-4"
        texto="La sincronización es manual. Al final de cada cuatrimestre, volvé a enviar tu progreso para actualizar el otro dispositivo."
      />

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
        <Aviso tipo="error" rol="alert" texto={sincronizacion.error} />
      {/if}
    </Tabs.Content>
  </Tabs.Root>
</PanelPopover>

{#if conflictoAbierto}
  <Conflicto {drive} cerrar={() => (conflictoAbierto = false)} />
{/if}
