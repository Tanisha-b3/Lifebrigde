import { neon } from "@neondatabase/serverless";

export type StateKind = "incident" | "plan" | "execution" | "audit" | "user";
export interface StateRow {
  kind: StateKind;
  id: string;
  data: unknown;
}

/**
 * Minimal Postgres (Neon) persistence. Uses Neon's HTTPS query endpoint (port 443),
 * so it also works on networks that block the Postgres port 5432.
 * All values are bound parameters; no SQL is built from user input.
 */
export class PostgresStore {
  private sql: ReturnType<typeof neon>;
  constructor(connectionString: string, private retentionDays: number) {
    this.sql = neon(connectionString);
  }

  async init(): Promise<void> {
    await this.sql.query(`
      CREATE TABLE IF NOT EXISTS lb_state (
        kind text NOT NULL,
        id text NOT NULL,
        data jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL,
        PRIMARY KEY (kind, id)
      )`);
    await this.sql.query(`CREATE INDEX IF NOT EXISTS lb_state_expires_idx ON lb_state (expires_at)`);
  }

  /** Retention control: medical data is deleted once its expiry passes. */
  async purgeExpired(): Promise<void> {
    await this.sql.query(`DELETE FROM lb_state WHERE expires_at < now()`);
  }

  async loadAll(): Promise<StateRow[]> {
    const rows = (await this.sql.query(
      `SELECT kind, id, data FROM lb_state WHERE expires_at >= now() ORDER BY updated_at`,
    )) as StateRow[];
    return rows;
  }

  async upsert(row: StateRow): Promise<void> {
    await this.sql.query(
      `INSERT INTO lb_state (kind, id, data, updated_at, expires_at)
       VALUES ($1, $2, $3::jsonb, now(), now() + ($4::int * interval '1 day'))
       ON CONFLICT (kind, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      [row.kind, row.id, JSON.stringify(row.data), this.retentionDays],
    );
  }

  async remove(kind: StateKind, id: string): Promise<void> {
    await this.sql.query(`DELETE FROM lb_state WHERE kind = $1 AND id = $2`, [kind, id]);
  }
}
