import { Db, MongoClient } from "mongodb";

const uri =
  process.env.MONGO_URI ||
  "mongodb+srv://javieralvarezportilla_db_user:tebeos2026@lomascaro.xulkxdh.mongodb.net/?retryWrites=true&w=majority";

const client = new MongoClient(uri);
let db: Db;

export const connectDB = async (): Promise<Db> => {
  if (!db) {
    await client.connect();
    db = client.db("alumnos_db");
    console.log("Conectado a MongoDB");
  }
  return db;
};
