import type { NodeTypes } from "@xyflow/svelte";
import Anio from "./nodes/Anio.svelte";
import Materia from "./nodes/Materia.svelte";

export const TIPOS_DE_NODO: NodeTypes = {
  anio: Anio,
  materia: Materia,
};
