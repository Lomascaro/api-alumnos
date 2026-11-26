import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { connectMongo } from "./config/database.js";
import { typeDefs } from "./graphql/schema.js";
import { resolvers } from "./graphql/resolvers.js";

const PORT = Number(process.env.PORT) || 4000;

const start = async (): Promise<void> => {
  await connectMongo();

  const server = new ApolloServer({
    typeDefs,
    resolvers,
  });

  const { url } = await startStandaloneServer(server, {
    listen: { port: PORT },
  });

  console.log(`Servidor GraphQL listo en ${url}`);
};

start().catch((err) => {
  console.error("Error al iniciar el servidor:", err);
  process.exit(1);
});
