import { ObjectId } from "mongodb";

export interface AlumnoDoc {
  _id?: ObjectId;
  nombre: string;
  edad: number;
  email: string;
  asignaturas: ObjectId[];
}

export interface AsignaturaDoc {
  _id?: ObjectId;
  nombre: string;
  creditos: number;
  curso: number;
  alumnos: ObjectId[];
}

export interface AlumnoInput {
  nombre: string;
  edad: number;
  email: string;
  asignaturas?: string[];
}

export interface AlumnoUpdateInput {
  nombre?: string;
  edad?: number;
  email?: string;
  asignaturas?: string[];
}

export interface AsignaturaInput {
  nombre: string;
  creditos: number;
  curso: number;
  alumnos?: string[];
}

export interface AsignaturaUpdateInput {
  nombre?: string;
  creditos?: number;
  curso?: number;
  alumnos?: string[];
}
