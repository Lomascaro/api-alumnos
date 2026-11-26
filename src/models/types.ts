import { ObjectId } from "mongodb";

export interface Alumno {
  _id?: ObjectId;
  nombre: string;
  edad: number;
  email: string;
  asignaturas?: ObjectId[];
}

export interface Asignatura {
  _id?: ObjectId;
  nombre: string;
  creditos: number;
  curso: number;
  alumnos?: ObjectId[];
}
