<script lang="ts">
  import AlertTriangle from "@withicons/svelte/kawaii/icons/alert-triangle";
  import Loader from "@withicons/svelte/kawaii/icons/loader";
  import LogIn from "@withicons/svelte/kawaii/icons/log-in";
  import LogOut from "@withicons/svelte/kawaii/icons/log-out";
  import RotateCw from "@withicons/svelte/kawaii/icons/rotate-cw";
  import UserCircle from "@withicons/svelte/kawaii/icons/user-circle";
  import { registrarEvento } from "#lib/analytics.js";
  import type { ConexionDrive } from "#lib/sincronizacion/drive.svelte.js";
  import { type AvisoDrive, RUTAS_API } from "#lib/sincronizacion/sesion.js";
  import { ICONO } from "#lib/ui/icons.js";

  type Props = {
    drive: ConexionDrive;
  };

  let { drive }: Props = $props();

  /** Cancelar en Google no es un error: se avisa sin alarma. */
  const AVISOS: Record<AvisoDrive, { texto: string; alerta: boolean }> = {
    error: { texto: "No se pudo conectar con Google Drive. Probá de nuevo.", alerta: true },
    "sin-permiso": {
      texto:
        "Para conectar hace falta permitir el acceso a Google Drive. Probá de nuevo y dejá marcada esa casilla.",
      alerta: true,
    },
    cancelado: {
      texto: "No se conectó tu cuenta. Podés conectarla cuando quieras.",
      alerta: false,
    },
  };

  const boton =
    "mt-4 flex w-full cursor-pointer items-center justify-center gap-1.5 border px-3 py-2 text-sm font-medium transition-[filter] hover:brightness-110 disabled:cursor-default disabled:opacity-60";

  const aviso = $derived(drive.avisoVisible ? AVISOS[drive.avisoVisible] : null);
</script>

{#snippet conectar(texto: string)}
  <!-- Navegación en la misma pestaña: sin popups, que Safari de iOS bloquea. -->
  <a
    href={RUTAS_API.login}
    onclick={() => registrarEvento({ nombre: "drive-conectar-clic" })}
    class="{boton} border-border-aprobada bg-bg-aprobada text-fg-aprobada"
  >
    <LogIn {...ICONO.texto} aria-hidden="true" class="shrink-0" />
    {texto}
  </a>
{/snippet}

<div class="pt-4">
  {#if drive.estado === "cargando"}
    <p role="status" class="flex items-center gap-1.5 text-sm text-texto-suave">
      <Loader {...ICONO.texto} aria-hidden="true" class="shrink-0 motion-safe:animate-spin" />
      Revisando la conexión con Google Drive…
    </p>
  {:else if drive.estado === "conectado" && drive.cuenta}
    {@const { nombre, email, foto } = drive.cuenta}
    <div class="flex items-center gap-3 border border-borde p-3">
      {#if foto}
        <img
          src={foto}
          alt=""
          referrerpolicy="no-referrer"
          class="size-10 shrink-0 rounded-full bg-campo"
        />
      {:else}
        <UserCircle
          {...ICONO.control}
          aria-hidden="true"
          class="size-10 shrink-0 text-texto-suave"
        />
      {/if}
      <div class="min-w-0">
        {#if nombre}<p class="truncate text-sm font-medium">{nombre}</p>{/if}
        <p class="truncate text-sm text-texto-suave">{email}</p>
      </div>
    </div>
    <button
      type="button"
      class="{boton} border-borde-fuerte hover:bg-hover"
      disabled={drive.desconectando}
      onclick={() => drive.desconectar()}
    >
      <LogOut {...ICONO.texto} aria-hidden="true" class="shrink-0" />
      Desconectar
    </button>
  {:else if drive.estado === "sesion-cerrada"}
    <p class="text-sm text-texto-suave">Tu conexión con Google Drive se cerró.</p>
    {@render conectar("Reconectar")}
  {:else if drive.estado === "error-pasajero"}
    <p role="status" class="text-sm text-texto-suave">
      No se pudo comprobar tu conexión con Google Drive. Revisá tu conexión a internet y probá de
      nuevo.
    </p>
    <button
      type="button"
      class="{boton} border-borde-fuerte hover:bg-hover"
      onclick={() => drive.cargar()}
    >
      <RotateCw {...ICONO.texto} aria-hidden="true" class="shrink-0" />
      Reintentar
    </button>
  {:else}
    <p class="text-sm text-texto-suave">
      Conectá tu cuenta para mantener tu progreso al día en todos tus dispositivos.
    </p>
    {@render conectar("Conectar con Google Drive")}
  {/if}

  {#if drive.error || aviso?.alerta}
    <p role="alert" class="mt-3 flex gap-1.5 text-sm texto-aviso">
      <AlertTriangle {...ICONO.texto} aria-hidden="true" class="mt-0.5 shrink-0" />
      {drive.error ?? aviso?.texto}
    </p>
  {:else if aviso}
    <p role="status" class="mt-3 text-sm text-texto-suave">{aviso.texto}</p>
  {/if}
</div>
