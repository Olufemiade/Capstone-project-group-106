import { DatabaseSync } from "node:sqlite";
import path from "node:path";

const databasePath = path.resolve(
    process.env.DATABASE_PATH ?? "data/event-ticketing.db"
);
const backupPath = path.join(path.dirname(databasePath), "event-ticketing-backup.db");
const db = new DatabaseSync(databasePath);

db.exec(`VACUUM INTO '${backupPath.replaceAll("'", "''")}'`);

db.close();

console.log("Database backup created successfully.");