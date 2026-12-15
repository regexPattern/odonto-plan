import type { NodeTypes } from "@xyflow/svelte";
import AnioNode from "./components/AnioNode.svelte";
import MateriaNode from "./components/MateriaNode.svelte";

export type * from "./types.js";

export const nodeTypes: NodeTypes = {
  anio: AnioNode,
  materia: MateriaNode,
};
