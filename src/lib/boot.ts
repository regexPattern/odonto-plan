import { MAX_ZOOM, MIN_ZOOM } from "./graph/layout.js";
import { CLAVES } from "./storage.js";

const clave = (valor: string) => JSON.stringify(valor);

/**
 * Corre en el `<head>` antes del primer paint, para que el HTML prerenderizado no parpadee al hidratar.
 *
 * La etiqueta `<script>` se arma aquí y no en el `.svelte`: el escáner de dependencias de Vite extrae
 * con una regex los bloques `<script>` de los `.svelte`, y tomaría el de la plantilla como un módulo.
 */
export const ETIQUETA_ARRANQUE = `<script>
(() => {
  const html = document.documentElement;
  html.dataset.progresoPendiente = "";
  try {
    const paleta = localStorage.getItem(${clave(CLAVES.paleta)});
    if (paleta) html.dataset.palette = paleta;
    if (localStorage.getItem(${clave(CLAVES.introVista)}) !== null) html.dataset.introVista = "";
    const { x, y, zoom } = JSON.parse(localStorage.getItem(${clave(CLAVES.vista)}));
    if ([x, y, zoom].every(Number.isFinite) && zoom >= ${MIN_ZOOM} && zoom <= ${MAX_ZOOM}) {
      html.style.setProperty("--vista-inicial", \`translate(\${x}px, \${y}px) scale(\${zoom})\`);
      html.dataset.vistaPendiente = "";
    }
  } catch {}
})();
</script>`;
