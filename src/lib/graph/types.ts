import type { Node } from "@xyflow/svelte";
import type { EstadoMateria } from "#lib/plan/progreso.js";

export type DatosAnio = {
  indice: number;
  descripcion: string;
  width: number;
  height: number;
};

export type DatosMateria = {
  codigo: string;
  nombre: string;
  estado: EstadoMateria;
  calificacion: number | null;
  width: number;
  height: number;
};

export type NodoAnio = Node<DatosAnio, "anio">;
export type NodoMateria = Node<DatosMateria, "materia">;
export type NodoPlan = NodoAnio | NodoMateria;
