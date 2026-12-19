import { browser } from "$app/env";
import { registrarEvento, registrarPreferencias } from "#lib/analytics.js";
import { CLAVES, guardar, leer } from "#lib/storage.js";

export const PALETAS = ["default", "blue-amber", "emerald-lime", "orange-violet"] as const;

export type PaletaId = (typeof PALETAS)[number];

export const PALETA_POR_DEFECTO: PaletaId = "default";

const esPaletaId = (valor: unknown): valor is PaletaId => PALETAS.includes(valor as PaletaId);

function inicial(): PaletaId {
  if (!browser) return PALETA_POR_DEFECTO;
  const guardada = leer(CLAVES.paleta);
  return esPaletaId(guardada) ? guardada : PALETA_POR_DEFECTO;
}

class Paleta {
  actual = $state<PaletaId>(inicial());

  elegir(id: PaletaId) {
    this.actual = id;
    document.documentElement.dataset.palette = id;
    guardar(CLAVES.paleta, id);
    registrarPreferencias({ paleta: id });
    registrarEvento({ nombre: "paleta-elegida", paleta: id });
  }
}

export default new Paleta();
