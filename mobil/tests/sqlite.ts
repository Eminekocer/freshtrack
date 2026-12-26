import { DatabaseSync } from "node:sqlite";
import type { Sql } from "../src/data/store.ts";

/** Uygulamanın veritabanı katmanını telefonsuz sınamak için Node'un kendi SQLite'ı. */
export function memoryDb(): Sql & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  return {
    raw,
    execSync: (sql) => raw.exec(sql),
    getAllSync: <T>(sql: string, params: (string | number | null)[] = []) => raw.prepare(sql).all(...params) as T[],
    runSync: (sql, params = []) => ({ lastInsertRowId: Number(raw.prepare(sql).run(...params).lastInsertRowid) }),
    withTransactionSync: (task) => {
      raw.exec("BEGIN");
      try {
        task();
        raw.exec("COMMIT");
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
