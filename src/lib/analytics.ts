import { browser } from "$app/env";
import { POSTHOG_HOST, POSTHOG_KEY } from "$app/env/public";
import type { PostHog } from "posthog-js";
import type { ResultadoPrimeraConexion } from "#lib/sincronizacion/accion.js";

type Evento =
  | { nombre: "$pageview" }
  | { nombre: "paleta-elegida"; paleta: string }
  | { nombre: "modo-elegido"; modo: string }
  | { nombre: "ayuda-opcion-clic"; opcion: string }
  | { nombre: "sync-copiado"; tipo: "enlace" | "codigo" }
  | { nombre: "sync-previsualizado"; origen: "pegado" | "enlace"; materias: number }
  | { nombre: "sync-aplicado"; materias: number }
  | { nombre: "sync-revertido" }
  | { nombre: "sync-error"; etapa: "previsualizar" | "guardar" | "copiar"; mensaje: string }
  | { nombre: "drive-conectar-clic" }
  | { nombre: "drive-conectado"; resultado: ResultadoPrimeraConexion }
  | { nombre: "drive-combinado"; materias: number }
  | { nombre: "drive-conflicto"; materias: number }
  | { nombre: "drive-conflicto-resuelto"; dispositivo: number; drive: number }
  | { nombre: "drive-conflicto-revertido" }
  | { nombre: "drive-desconectado" }
  | { nombre: "enlace-social-clic"; red: "github" | "linkedin" };

let cliente: Promise<PostHog | null> | null = null;
/** El cliente ya iniciado, para usarlo sin esperar (por ejemplo, justo antes de navegar). */
let instancia: PostHog | null = null;

function obtenerCliente(): Promise<PostHog | null> {
  if (!browser || import.meta.env.DEV || !POSTHOG_KEY) return Promise.resolve(null);
  if (!cliente) {
    cliente = import("posthog-js")
      .then(({ default: posthog }) => {
        posthog.init(POSTHOG_KEY, {
          api_host: POSTHOG_HOST,
          capture_pageview: false,
          autocapture: false,
          disable_session_recording: true,
          ui_host: "https://us.posthog.com",
          defaults: "2025-05-24",
          person_profiles: "identified_only",
        });
        posthog.register_once({ drive: false });
        instancia = posthog;
        return posthog;
      })
      .catch(() => null);
  }
  return cliente;
}

export function iniciarAnalitica() {
  void obtenerCliente();
}

function conCliente(usar: (posthog: PostHog) => void) {
  if (instancia) {
    usar(instancia);
    return;
  }
  void obtenerCliente().then((posthog) => posthog && usar(posthog));
}

export function registrarPreferencias(props: { paleta?: string; modo?: string; drive?: boolean }) {
  conCliente((posthog) => posthog.register(props));
}

export function registrarEvento({ nombre, ...props }: Evento) {
  const url = browser ? window.location.origin + window.location.pathname : "";
  const payload = { ...props, $current_url: url };
  conCliente((posthog) => posthog.capture(nombre, payload));
}
