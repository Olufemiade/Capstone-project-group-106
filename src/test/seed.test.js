import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createDatabase } from "../db/connection.js";
import { createSQLiteRepository } from "../repositories/sqlite.js";
import { createEventService } from "../services/eventService.js";
import { seedDemoData } from "../../scripts/seed.js";

test("seeds one published demo event idempotently", async (t) => {
    const temporaryDirectory = mkdtempSync(path.join(tmpdir(), "ticketing-seed-"));
    t.after(() => rmSync(temporaryDirectory, { recursive: true, force: true }));

    const db = createDatabase(path.join(temporaryDirectory, "test.db"));

    try {
        seedDemoData(db);
        seedDemoData(db);

        const events = await createEventService(
            createSQLiteRepository(db)
        ).listEvents();

        assert.equal(events.length, 1);
        assert.equal(events[0].id, "seed-event-1");
        assert.equal(events[0].published, true);
        assert.equal(events[0].tiers.length, 1);
    } finally {
        db.close();
    }
});
