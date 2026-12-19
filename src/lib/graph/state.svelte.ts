import type { Edge } from "@xyflow/svelte";
import progreso from "#lib/progreso/state.svelte.js";
import ui from "#lib/ui/state.svelte.js";
import { ARISTAS, NODOS } from "./layout.js";
import type { NodoPlan } from "./types.js";

function conProgreso(nodo: NodoPlan): NodoPlan {
  if (nodo.type !== "materia") return nodo;
  const estado = progreso.estadoDe(nodo.id);
  const calificacion = progreso.calificacionDe(nodo.id);
  if (nodo.data.estado === estado && nodo.data.calificacion === calificacion) return nodo;
  return { ...nodo, data: { ...nodo.data, estado, calificacion } };
}

function conSeleccion(arista: Edge, seleccion: string | null): Edge {
  const activa = seleccion !== null && (arista.source === seleccion || arista.target === seleccion);
  const clase = activa ? "edge-activo" : undefined;
  return arista.class === clase ? arista : { ...arista, class: clase };
}

/** xyflow escribe sus cambios, como las medidas, por `bind:nodes` y `bind:edges`. */
class Graph {
  #nodes = $state.raw<NodoPlan[]>([...NODOS]);
  #edges = $state.raw<Edge[]>([...ARISTAS]);
  #nodesConProgreso = $derived(this.#nodes.map(conProgreso));
  #edgesConSeleccion = $derived(this.#edges.map((a) => conSeleccion(a, ui.materiaSeleccionada)));

  get nodes() {
    return this.#nodesConProgreso;
  }

  set nodes(nodes: NodoPlan[]) {
    this.#nodes = nodes;
  }

  get edges() {
    return this.#edgesConSeleccion;
  }

  set edges(edges: Edge[]) {
    this.#edges = edges;
  }
}

export default new Graph();
