import type { Node } from "@xyflow/svelte";
import type { Duracion } from "#lib/plan/index.js";

export type EstadoMateria = "aprobada" | "bloqueada" | "desbloqueada";

export type AnioNodeData = {
  indice: number;
  descripcion: string;
  width: number;
  height: number;
};

export type MateriaNodeData = {
  codigo: string;
  nombre: string;
  duracion: Duracion;
  horas: string;
  estado: EstadoMateria;
  calificacion: number | null;
  width: number;
  height: number;
};

export type AnioNodeType = Node<AnioNodeData, "anio">;
export type MateriaNodeType = Node<MateriaNodeData, "materia">;
export type PlanNodeType = AnioNodeType | MateriaNodeType;
