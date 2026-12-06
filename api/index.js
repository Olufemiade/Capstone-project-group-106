import { createApp } from "../src/http/app.js";
import { createSQLiteRepository } from "../src/repositories/sqlite.js";
import { fileURLToPath } from "node:url";
import { seedDemoData } from "../scripts/seed.js";

process.env.DATABASE_PATH ??= "/tmp/event-ticketing.db";

seedDemoData().close();

const repository = createSQLiteRepository();
const app = createApp({
  publicDir: fileURLToPath(new URL("../event-ui/dist/", import.meta.url)),
  repository
});

export default function handler(request, response) {
  app.emit("request", request, response);
}
