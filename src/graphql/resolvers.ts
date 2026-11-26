import { GraphQLError } from "graphql";
import { Collection, ObjectId } from "mongodb";
import { getDb } from "../config/database.js";
import {
  AlumnoDoc,
  AlumnoInput,
  AlumnoUpdateInput,
  AsignaturaDoc,
  AsignaturaInput,
  AsignaturaUpdateInput,
} from "../models/types.js";

const toObjectId = (id: string, fieldName = "id"): ObjectId => {
  if (!ObjectId.isValid(id)) {
    throw new GraphQLError(`El ${fieldName} "${id}" no es un ObjectId válido`, {
      extensions: { code: "BAD_USER_INPUT" },
    });
  }
  return new ObjectId(id);
};

const toObjectIdArray = (ids?: string[], fieldName = "ids"): ObjectId[] => {
  if (!ids || ids.length === 0) return [];
  return ids.map((id) => toObjectId(id, fieldName));
};

const collections = async (): Promise<{
  alumnosCol: Collection<AlumnoDoc>;
  asignaturasCol: Collection<AsignaturaDoc>;
}> => {
  const db = await getDb();
  return {
    alumnosCol: db.collection<AlumnoDoc>("alumnos"),
    asignaturasCol: db.collection<AsignaturaDoc>("asignaturas"),
  };
};

export const resolvers = {
  Query: {
    alumnos: async (): Promise<AlumnoDoc[]> => {
      const { alumnosCol } = await collections();
      return alumnosCol.find().toArray();
    },

    alumno: async (
      _: unknown,
      { id }: { id: string }
    ): Promise<AlumnoDoc | null> => {
      const { alumnosCol } = await collections();
      return alumnosCol.findOne({ _id: toObjectId(id, "id") });
    },

    alumnosPorEdad: async (
      _: unknown,
      { edad }: { edad: number }
    ): Promise<AlumnoDoc[]> => {
      const { alumnosCol } = await collections();
      return alumnosCol.find({ edad }).toArray();
    },

    asignaturas: async (): Promise<AsignaturaDoc[]> => {
      const { asignaturasCol } = await collections();
      return asignaturasCol.find().toArray();
    },

    asignatura: async (
      _: unknown,
      { id }: { id: string }
    ): Promise<AsignaturaDoc | null> => {
      const { asignaturasCol } = await collections();
      return asignaturasCol.findOne({ _id: toObjectId(id, "id") });
    },

    asignaturasPorCurso: async (
      _: unknown,
      { curso }: { curso: number }
    ): Promise<AsignaturaDoc[]> => {
      const { asignaturasCol } = await collections();
      return asignaturasCol.find({ curso }).toArray();
    },

    alumnosPorAsignatura: async (
      _: unknown,
      { asignaturaId }: { asignaturaId: string }
    ): Promise<AlumnoDoc[]> => {
      const { alumnosCol, asignaturasCol } = await collections();
      const oid = toObjectId(asignaturaId, "asignaturaId");
      const asig = await asignaturasCol.findOne({ _id: oid });
      if (!asig) return [];

      const idsFromAsig = asig.alumnos ?? [];
      return alumnosCol
        .find({
          $or: [{ _id: { $in: idsFromAsig } }, { asignaturas: oid }],
        })
        .toArray();
    },

    asignaturasPorAlumno: async (
      _: unknown,
      { alumnoId }: { alumnoId: string }
    ): Promise<AsignaturaDoc[]> => {
      const { alumnosCol, asignaturasCol } = await collections();
      const oid = toObjectId(alumnoId, "alumnoId");
      const alum = await alumnosCol.findOne({ _id: oid });
      if (!alum) return [];

      const idsFromAlum = alum.asignaturas ?? [];
      return asignaturasCol
        .find({
          $or: [{ _id: { $in: idsFromAlum } }, { alumnos: oid }],
        })
        .toArray();
    },
  },

  Mutation: {
    crearAlumno: async (
      _: unknown,
      { input }: { input: AlumnoInput }
    ): Promise<AlumnoDoc> => {
      const { alumnosCol, asignaturasCol } = await collections();
      const asignaturaOids = toObjectIdArray(input.asignaturas, "asignaturas");

      const nuevoDoc: AlumnoDoc = {
        nombre: input.nombre,
        edad: input.edad,
        email: input.email,
        asignaturas: asignaturaOids,
      };

      const result = await alumnosCol.insertOne(nuevoDoc);
      const alumnoId = result.insertedId;

      if (asignaturaOids.length > 0) {
        await asignaturasCol.updateMany(
          { _id: { $in: asignaturaOids } },
          { $addToSet: { alumnos: alumnoId } }
        );
      }

      return { _id: alumnoId, ...nuevoDoc };
    },

    actualizarAlumno: async (
      _: unknown,
      { id, input }: { id: string; input: AlumnoUpdateInput }
    ): Promise<AlumnoDoc | null> => {
      const { alumnosCol, asignaturasCol } = await collections();
      const alumnoOid = toObjectId(id, "id");

      const actual = await alumnosCol.findOne({ _id: alumnoOid });
      if (!actual) return null;

      const patch: Partial<AlumnoDoc> = {};
      if (input.nombre !== undefined) patch.nombre = input.nombre;
      if (input.edad !== undefined) patch.edad = input.edad;
      if (input.email !== undefined) patch.email = input.email;

      if (input.asignaturas !== undefined) {
        const nuevasOids = toObjectIdArray(input.asignaturas, "asignaturas");
        patch.asignaturas = nuevasOids;

        const anteriores = actual.asignaturas ?? [];
        const eliminadas = anteriores.filter(
          (a) => !nuevasOids.some((n) => n.equals(a))
        );
        const anadidas = nuevasOids.filter(
          (n) => !anteriores.some((a) => a.equals(n))
        );

        if (eliminadas.length > 0) {
          await asignaturasCol.updateMany(
            { _id: { $in: eliminadas } },
            { $pull: { alumnos: alumnoOid } }
          );
        }
        if (anadidas.length > 0) {
          await asignaturasCol.updateMany(
            { _id: { $in: anadidas } },
            { $addToSet: { alumnos: alumnoOid } }
          );
        }
      }

      await alumnosCol.updateOne({ _id: alumnoOid }, { $set: patch });
      return alumnosCol.findOne({ _id: alumnoOid });
    },

    eliminarAlumno: async (
      _: unknown,
      { id }: { id: string }
    ): Promise<AlumnoDoc | null> => {
      const { alumnosCol, asignaturasCol } = await collections();
      const alumnoOid = toObjectId(id, "id");

      const eliminado = await alumnosCol.findOneAndDelete({ _id: alumnoOid });
      if (!eliminado) return null;

      await asignaturasCol.updateMany(
        { alumnos: alumnoOid },
        { $pull: { alumnos: alumnoOid } }
      );

      return eliminado;
    },

    crearAsignatura: async (
      _: unknown,
      { input }: { input: AsignaturaInput }
    ): Promise<AsignaturaDoc> => {
      const { alumnosCol, asignaturasCol } = await collections();
      const alumnoOids = toObjectIdArray(input.alumnos, "alumnos");

      const nuevaDoc: AsignaturaDoc = {
        nombre: input.nombre,
        creditos: input.creditos,
        curso: input.curso,
        alumnos: alumnoOids,
      };

      const result = await asignaturasCol.insertOne(nuevaDoc);
      const asignaturaId = result.insertedId;

      if (alumnoOids.length > 0) {
        await alumnosCol.updateMany(
          { _id: { $in: alumnoOids } },
          { $addToSet: { asignaturas: asignaturaId } }
        );
      }

      return { _id: asignaturaId, ...nuevaDoc };
    },

    actualizarAsignatura: async (
      _: unknown,
      { id, input }: { id: string; input: AsignaturaUpdateInput }
    ): Promise<AsignaturaDoc | null> => {
      const { alumnosCol, asignaturasCol } = await collections();
      const asignaturaOid = toObjectId(id, "id");

      const actual = await asignaturasCol.findOne({ _id: asignaturaOid });
      if (!actual) return null;

      const patch: Partial<AsignaturaDoc> = {};
      if (input.nombre !== undefined) patch.nombre = input.nombre;
      if (input.creditos !== undefined) patch.creditos = input.creditos;
      if (input.curso !== undefined) patch.curso = input.curso;

      if (input.alumnos !== undefined) {
        const nuevosOids = toObjectIdArray(input.alumnos, "alumnos");
        patch.alumnos = nuevosOids;

        const anteriores = actual.alumnos ?? [];
        const eliminados = anteriores.filter(
          (a) => !nuevosOids.some((n) => n.equals(a))
        );
        const anadidos = nuevosOids.filter(
          (n) => !anteriores.some((a) => a.equals(n))
        );

        if (eliminados.length > 0) {
          await alumnosCol.updateMany(
            { _id: { $in: eliminados } },
            { $pull: { asignaturas: asignaturaOid } }
          );
        }
        if (anadidos.length > 0) {
          await alumnosCol.updateMany(
            { _id: { $in: anadidos } },
            { $addToSet: { asignaturas: asignaturaOid } }
          );
        }
      }

      await asignaturasCol.updateOne({ _id: asignaturaOid }, { $set: patch });
      return asignaturasCol.findOne({ _id: asignaturaOid });
    },

    eliminarAsignatura: async (
      _: unknown,
      { id }: { id: string }
    ): Promise<AsignaturaDoc | null> => {
      const { alumnosCol, asignaturasCol } = await collections();
      const asignaturaOid = toObjectId(id, "id");

      const eliminada = await asignaturasCol.findOneAndDelete({
        _id: asignaturaOid,
      });
      if (!eliminada) return null;

      await alumnosCol.updateMany(
        { asignaturas: asignaturaOid },
        { $pull: { asignaturas: asignaturaOid } }
      );

      return eliminada;
    },

    matricularAlumno: async (
      _: unknown,
      {
        alumnoId,
        asignaturaId,
      }: { alumnoId: string; asignaturaId: string }
    ): Promise<AlumnoDoc | null> => {
      const { alumnosCol, asignaturasCol } = await collections();
      const alumnoOid = toObjectId(alumnoId, "alumnoId");
      const asignaturaOid = toObjectId(asignaturaId, "asignaturaId");

      const [alumnoExiste, asignaturaExiste] = await Promise.all([
        alumnosCol.findOne({ _id: alumnoOid }),
        asignaturasCol.findOne({ _id: asignaturaOid }),
      ]);

      if (!alumnoExiste) {
        throw new GraphQLError(`No existe el alumno con id ${alumnoId}`);
      }
      if (!asignaturaExiste) {
        throw new GraphQLError(`No existe la asignatura con id ${asignaturaId}`);
      }

      await Promise.all([
        alumnosCol.updateOne(
          { _id: alumnoOid },
          { $addToSet: { asignaturas: asignaturaOid } }
        ),
        asignaturasCol.updateOne(
          { _id: asignaturaOid },
          { $addToSet: { alumnos: alumnoOid } }
        ),
      ]);

      return alumnosCol.findOne({ _id: alumnoOid });
    },

    desmatricularAlumno: async (
      _: unknown,
      {
        alumnoId,
        asignaturaId,
      }: { alumnoId: string; asignaturaId: string }
    ): Promise<AlumnoDoc | null> => {
      const { alumnosCol, asignaturasCol } = await collections();
      const alumnoOid = toObjectId(alumnoId, "alumnoId");
      const asignaturaOid = toObjectId(asignaturaId, "asignaturaId");

      await Promise.all([
        alumnosCol.updateOne(
          { _id: alumnoOid },
          { $pull: { asignaturas: asignaturaOid } }
        ),
        asignaturasCol.updateOne(
          { _id: asignaturaOid },
          { $pull: { alumnos: alumnoOid } }
        ),
      ]);

      return alumnosCol.findOne({ _id: alumnoOid });
    },
  },

  AlumnoT: {
    asignaturas: async (parent: AlumnoDoc): Promise<AsignaturaDoc[]> => {
      const { asignaturasCol } = await collections();
      const ids = parent.asignaturas ?? [];
      if (ids.length === 0) return [];
      return asignaturasCol.find({ _id: { $in: ids } }).toArray();
    },
  },

  AsignaturaT: {
    alumnos: async (parent: AsignaturaDoc): Promise<AlumnoDoc[]> => {
      const { alumnosCol } = await collections();
      const ids = parent.alumnos ?? [];
      if (ids.length === 0) return [];
      return alumnosCol.find({ _id: { $in: ids } }).toArray();
    },
  },
};
