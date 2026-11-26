import { ObjectId } from "mongodb";
import { connectDB } from "../config/database.js";
import { Alumno, Asignatura } from "../models/types.js";

const parseId = (id: string) => new ObjectId(id);

export const resolvers = {
  Query: {
    alumnos: async () => {
      const db = await connectDB();
      return db.collection<Alumno>("alumnos").find().toArray();
    },

    alumno: async (_: unknown, { id }: { id: string }) => {
      const db = await connectDB();
      return db.collection<Alumno>("alumnos").findOne({ _id: parseId(id) });
    },

    alumnosPorEdad: async (_: unknown, { edad }: { edad: number }) => {
      const db = await connectDB();
      return db.collection<Alumno>("alumnos").find({ edad }).toArray();
    },

    asignaturas: async () => {
      const db = await connectDB();
      return db.collection<Asignatura>("asignaturas").find().toArray();
    },

    asignatura: async (_: unknown, { id }: { id: string }) => {
      const db = await connectDB();
      return db.collection<Asignatura>("asignaturas").findOne({ _id: parseId(id) });
    },

    asignaturasPorCurso: async (_: unknown, { curso }: { curso: number }) => {
      const db = await connectDB();
      return db.collection<Asignatura>("asignaturas").find({ curso }).toArray();
    },

    alumnosPorAsignatura: async (_: unknown, { asignaturaId }: { asignaturaId: string }) => {
      const db = await connectDB();
      const oid = parseId(asignaturaId);
      return db.collection<Alumno>("alumnos").find({ asignaturas: oid }).toArray();
    },

    asignaturasPorAlumno: async (_: unknown, { alumnoId }: { alumnoId: string }) => {
      const db = await connectDB();
      const oid = parseId(alumnoId);
      return db.collection<Asignatura>("asignaturas").find({ alumnos: oid }).toArray();
    },
  },

  Mutation: {
    crearAlumno: async (_: unknown, { input }: { input: any }) => {
      const db = await connectDB();
      const asignaturas = (input.asignaturas || []).map((id: string) => parseId(id));
      const nuevo: Alumno = {
        nombre: input.nombre,
        edad: input.edad,
        email: input.email,
        asignaturas,
      };
      const res = await db.collection<Alumno>("alumnos").insertOne(nuevo);
      return { _id: res.insertedId, ...nuevo };
    },

    actualizarAlumno: async (_: unknown, { id, input }: { id: string; input: any }) => {
      const db = await connectDB();
      const oid = parseId(id);
      const cambios: any = { ...input };
      if (input.asignaturas) {
        cambios.asignaturas = input.asignaturas.map((a: string) => parseId(a));
      }
      await db.collection<Alumno>("alumnos").updateOne({ _id: oid }, { $set: cambios });
      return db.collection<Alumno>("alumnos").findOne({ _id: oid });
    },

    eliminarAlumno: async (_: unknown, { id }: { id: string }) => {
      const db = await connectDB();
      const oid = parseId(id);
      const doc = await db.collection<Alumno>("alumnos").findOne({ _id: oid });
      if (!doc) return null;
      await db.collection<Alumno>("alumnos").deleteOne({ _id: oid });
      await db.collection<Asignatura>("asignaturas").updateMany({}, { $pull: { alumnos: oid } } as any);
      return doc;
    },

    crearAsignatura: async (_: unknown, { input }: { input: any }) => {
      const db = await connectDB();
      const alumnos = (input.alumnos || []).map((id: string) => parseId(id));
      const nueva: Asignatura = {
        nombre: input.nombre,
        creditos: input.creditos,
        curso: input.curso,
        alumnos,
      };
      const res = await db.collection<Asignatura>("asignaturas").insertOne(nueva);
      return { _id: res.insertedId, ...nueva };
    },

    actualizarAsignatura: async (_: unknown, { id, input }: { id: string; input: any }) => {
      const db = await connectDB();
      const oid = parseId(id);
      const cambios: any = { ...input };
      if (input.alumnos) {
        cambios.alumnos = input.alumnos.map((a: string) => parseId(a));
      }
      await db.collection<Asignatura>("asignaturas").updateOne({ _id: oid }, { $set: cambios });
      return db.collection<Asignatura>("asignaturas").findOne({ _id: oid });
    },

    eliminarAsignatura: async (_: unknown, { id }: { id: string }) => {
      const db = await connectDB();
      const oid = parseId(id);
      const doc = await db.collection<Asignatura>("asignaturas").findOne({ _id: oid });
      if (!doc) return null;
      await db.collection<Asignatura>("asignaturas").deleteOne({ _id: oid });
      await db.collection<Alumno>("alumnos").updateMany({}, { $pull: { asignaturas: oid } } as any);
      return doc;
    },

    matricularAlumno: async (
      _: unknown,
      { alumnoId, asignaturaId }: { alumnoId: string; asignaturaId: string }
    ) => {
      const db = await connectDB();
      const aId = parseId(alumnoId);
      const sId = parseId(asignaturaId);

      await db.collection<Alumno>("alumnos").updateOne(
        { _id: aId },
        { $addToSet: { asignaturas: sId } } as any
      );
      await db.collection<Asignatura>("asignaturas").updateOne(
        { _id: sId },
        { $addToSet: { alumnos: aId } } as any
      );

      return db.collection<Alumno>("alumnos").findOne({ _id: aId });
    },

    desmatricularAlumno: async (
      _: unknown,
      { alumnoId, asignaturaId }: { alumnoId: string; asignaturaId: string }
    ) => {
      const db = await connectDB();
      const aId = parseId(alumnoId);
      const sId = parseId(asignaturaId);

      await db.collection<Alumno>("alumnos").updateOne(
        { _id: aId },
        { $pull: { asignaturas: sId } } as any
      );
      await db.collection<Asignatura>("asignaturas").updateOne(
        { _id: sId },
        { $pull: { alumnos: aId } } as any
      );

      return db.collection<Alumno>("alumnos").findOne({ _id: aId });
    },
  },

  AlumnoT: {
    asignaturas: async (parent: Alumno) => {
      const db = await connectDB();
      const ids = parent.asignaturas || [];
      if (ids.length === 0) return [];
      return db.collection<Asignatura>("asignaturas").find({ _id: { $in: ids } }).toArray();
    },
  },

  AsignaturaT: {
    alumnos: async (parent: Asignatura) => {
      const db = await connectDB();
      const ids = parent.alumnos || [];
      if (ids.length === 0) return [];
      return db.collection<Alumno>("alumnos").find({ _id: { $in: ids } }).toArray();
    },
  },
};
