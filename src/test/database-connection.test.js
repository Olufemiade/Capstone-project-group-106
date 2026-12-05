import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createDatabase } from "../db/connection.js";

test("creates the database directory when it does not exist", (t) => {
    const temporaryDirectory = mkdtempSync(path.join(tmpdir(), "ticketing-db-"));
    t.after(() => rmSync(temporaryDirectory, { recursive: true, force: true }));

    const databasePath = path.join(temporaryDirectory, "data", "test.db");
    const db = createDatabase(databasePath);

    try {
        const table = db.prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'events'"
        ).get();
        assert.equal(table.name, "events");
    } finally {
        db.close();
    }
});
