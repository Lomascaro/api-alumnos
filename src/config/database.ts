import { Db, MongoClient } from "mongodb";

const DEFAULT_URI =
  "mongodb+srv://javieralvarezportilla_db_user:tebeos2026@lomascaro.xulkxdh.mongodb.net/?retryWrites=true&w=majority";

const MONGO_URI =
  process.env.MONGO_URI || process.env.MONGODB_URI || DEFAULT_URI;

const DB_NAME = process.env.MONGO_DB_NAME || "instituto_graphql_db";

let client: MongoClient | null = null;
let dbInstance: Db | null = null;

export const connectMongo = async (): Promise<Db> => {
  if (dbInstance) return dbInstance;

  if (!client) {
    client = new MongoClient(MONGO_URI);
  }

  await client.connect();
  dbInstance = client.db(DB_NAME);
  console.log(`Conectado a MongoDB (${DB_NAME})`);
  return dbInstance;
};

export const getDb = async (): Promise<Db> => {
  if (!dbInstance) {
    return connectMongo();
  }
  return dbInstance;
};
