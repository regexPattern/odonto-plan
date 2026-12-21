<script lang="ts">
  import CheckCircle from "@withicons/svelte/kawaii/icons/check-circle";
  import CloudOff from "@withicons/svelte/kawaii/icons/cloud-off";
  import Link from "@withicons/svelte/kawaii/icons/link";
  import Loader from "@withicons/svelte/kawaii/icons/loader";
  import Unlink from "@withicons/svelte/kawaii/icons/unlink";
  import UserCircle from "@withicons/svelte/kawaii/icons/user-circle";
  import { registrarEvento } from "#lib/analytics.js";
  import type { ConexionDrive } from "#lib/sincronizacion/drive.svelte.js";
  import { type AvisoDrive, RUTAS_API } from "#lib/sincronizacion/sesion.js";
  import { NOMBRE_SITIO } from "#lib/site.js";
  import { ICONO } from "#lib/ui/icons.js";
  import Aviso from "../Aviso.svelte";
  import Conflicto from "./Conflicto.svelte";
  import { CLASE_BOTON_PRINCIPAL } from "./styles.js";

  let { drive }: { drive: ConexionDrive } = $props();

  const AVISOS: Record<AvisoDrive, { texto: string; alerta: boolean }> = {
    error: { texto: "No se pudo conectar con Google Drive. Probá de nuevo.", alerta: true },
    "sin-permiso": {
      texto:
        "Para conectar hace falta permitir el acceso a Google Drive. Probá de nuevo y dejá marcada esa casilla.",
      alerta: true,
    },
    cancelado: {
      texto: "No se conectó tu cuenta. Podés conectarla cuando querás.",
      alerta: false,
    },
  };

  const boton =
    "mt-4 flex w-full cursor-pointer items-center justify-center gap-1.5 border px-3 py-2 text-sm font-medium transition-[filter] hover:brightness-110 disabled:cursor-default disabled:opacity-60";

  const aviso = $derived(drive.avisoVisible ? AVISOS[drive.avisoVisible] : null);

  let fotoRota = $state<string | null>(null);
  let estabaSinConexion = false;

  $effect(() => {
    const sinConexion = drive.estado.tipo === "sin-conexion";
    if (estabaSinConexion && !sinConexion) {
      fotoRota = null;
    }
    estabaSinConexion = sinConexion;
  });

  const formatoFecha = new Intl.DateTimeFormat(undefined, {
    dateStyle: "short",
    timeStyle: "short",
  });

  const FINAL_VISIBLE = 10;
  const corteEmail = (email: string) => Math.max(0, email.length - FINAL_VISIBLE);
</script>

{#snippet desconectar(clase: string, soloIcono: boolean)}
  <button
    type="button"
    class={clase}
    disabled={drive.desconectando}
    aria-label={soloIcono ? "Desconectar" : undefined}
    title={soloIcono ? "Desconectar" : undefined}
    onclick={() => drive.desconectar()}
  >
    <Unlink {...ICONO.texto} aria-hidden="true" class="shrink-0" />
    {#if !soloIcono}Desconectar{/if}
  </button>
{/snippet}

{#snippet conectar(texto: string)}
  <a
    href={RUTAS_API.login}
    onclick={() => registrarEvento({ nombre: "drive-conectar-clic" })}
    class="{boton} {CLASE_BOTON_PRINCIPAL}"
  >
    <Link {...ICONO.texto} aria-hidden="true" class="shrink-0" />
    {texto}
  </a>
{/snippet}

<div class="pt-4">
  {#if drive.estado.tipo === "iniciando"}
    <p role="status" class="flex items-center gap-1.5 text-sm text-texto-suave">
      <Loader {...ICONO.texto} aria-hidden="true" class="shrink-0 motion-safe:animate-spin" />
      Revisando la conexión con Google Drive…
    </p>
  {:else if drive.estado.tipo === "no-conectado"}
    <Aviso
      tipo="informacion"
      rol="note"
      class=""
      texto="Conectá tu cuenta para mantener tu progreso al día en todos tus dispositivos."
    />
    {@render conectar("Conectar con Google Drive")}
  {:else if drive.estado.tipo === "sesion-cerrada"}
    <p class="text-sm text-texto-suave">Tu conexión con Google Drive se cerró.</p>
    {@render conectar("Reconectar")}
  {:else}
    {#if drive.cuenta}
      {@const { nombre, email } = drive.cuenta}
      {@const foto = drive.foto}
      <div class="flex items-center gap-3 border border-borde p-3">
        {#if foto && foto !== fotoRota}
          <img
            src={foto}
            alt=""
            referrerpolicy="no-referrer"
            onerror={() => (fotoRota = foto)}
            class="size-10 shrink-0 rounded-full bg-campo"
          />
        {:else}
          <UserCircle
            {...ICONO.control}
            aria-hidden="true"
            class="size-10 shrink-0 text-texto-suave"
          />
        {/if}
        <div class="min-w-0 flex-1">
          {#if nombre}<p class="truncate text-sm font-medium">{nombre}</p>{/if}
          <p class="flex text-sm text-texto-suave" title={email}>
            <span class="truncate">{email.slice(0, corteEmail(email))}</span>
            <span class="shrink-0 whitespace-pre">{email.slice(corteEmail(email))}</span>
          </p>
        </div>
        {@render desconectar(
          "flex size-9 shrink-0 cursor-pointer items-center justify-center border border-borde-fuerte transition-[filter] hover:bg-hover hover:brightness-110 disabled:cursor-default disabled:opacity-60",
          true,
        )}
      </div>
    {/if}

    {#if drive.estado.tipo === "sincronizado"}
      <p role="status" class="mt-3 flex gap-1.5 text-sm text-texto-suave">
        <CheckCircle {...ICONO.texto} aria-hidden="true" class="mt-0.5 shrink-0 text-link-fuerte" />
        <span>
          Tu progreso está al día en Google Drive.
          {#if drive.actualizado}
            <span class="block">
              Actualizado por última vez:
              <time datetime={drive.actualizado.toISOString()}
                >{formatoFecha.format(drive.actualizado)}</time
              >
            </span>
          {/if}
        </span>
      </p>
    {:else if drive.estado.tipo === "sincronizando"}
      <p role="status" class="mt-3 flex items-center gap-1.5 text-sm text-texto-suave">
        <Loader {...ICONO.texto} aria-hidden="true" class="shrink-0 motion-safe:animate-spin" />
        Sincronizando tu progreso con Google Drive…
      </p>
    {:else if drive.estado.tipo === "conflicto"}
      {@const cantidad = drive.estado.conflictos.length}
      {@const materias = cantidad === 1 ? "1 materia cambió" : `${cantidad} materias cambiaron`}
      <Aviso
        tipo="advertencia"
        rol="alert"
        texto="Hay un conflicto de sincronización. {materias} de forma distinta en este dispositivo y en Google Drive. Elegí qué conservar: hasta entonces, la sincronización queda en pausa para no perder ningún cambio."
      />
      <Conflicto {drive} claseBoton={boton} />
    {:else if drive.estado.tipo === "sin-conexion"}
      <p role="status" class="mt-3 flex gap-1.5 text-sm text-texto-suave">
        <CloudOff {...ICONO.texto} aria-hidden="true" class="mt-0.5 shrink-0" />
        <span>
          <strong class="font-medium text-texto">Sin conexión.</strong> Tus cambios están guardados en
          este dispositivo y se van a subir cuando volvás a tener internet.
        </span>
      </p>
    {:else if drive.estado.tipo === "formato-nuevo"}
      <Aviso
        tipo="advertencia"
        rol="alert"
        texto="Hay una versión nueva de {NOMBRE_SITIO}. Recargá la página para seguir sincronizando."
      />
    {:else if drive.estado.tipo === "archivo-ilegible"}
      <Aviso
        tipo="error"
        rol="alert"
        texto="No se pudo leer el archivo de progreso en Google Drive. La sincronización quedó pausada para no pisarlo."
      />
    {/if}

    {#if !drive.cuenta}
      {@render desconectar(`${boton} border-borde-fuerte hover:bg-hover`, false)}
    {/if}
  {/if}

  {#if drive.error || aviso?.alerta}
    <Aviso tipo="error" rol="alert" texto={drive.error ?? aviso?.texto ?? ""} />
  {:else if aviso}
    <Aviso tipo="informacion" rol="status" texto={aviso.texto} />
  {/if}
</div>
