import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Client } from 'pg';

const { dbPassword } = JSON.parse(readFileSync(join(__dirname, '../.local-secrets.json'), 'utf8')) as { dbPassword: string };

/** One connection inside a transaction that is always rolled back, so tests never affect each other. */
export class TestDb {
  private client = new Client({ host: '127.0.0.1', port: 54322, user: 'supabase_admin', password: dbPassword, database: 'postgres' });

  async open() {
    await this.client.connect();
  }
  async begin() {
    await this.client.query('begin');
  }
  async rollback() {
    await this.client.query('rollback');
  }
  async close() {
    await this.client.end();
  }

  /** Runs as the server itself, bypassing row-level security. For arranging and inspecting only. */
  async admin<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    await this.client.query('reset role');
    await this.client.query(`select set_config('request.jwt.claims', '', true)`);
    return (await this.client.query(sql, params)).rows as T[];
  }

  /** Runs exactly as the API would for this signed-in user (or for nobody, when userId is null). */
  async as<T = Record<string, unknown>>(userId: string | null, sql: string, params: unknown[] = [], claims: object = {}): Promise<T[]> {
    const role = userId ? 'authenticated' : 'anon';
    await this.client.query('reset role');
    await this.client.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: userId, role, ...claims })]);
    await this.client.query(`set local role ${role}`);
    await this.client.query('savepoint attempt');
    try {
      const { rows } = await this.client.query(sql, params);
      await this.client.query('release savepoint attempt');
      return rows as T[];
    } catch (error) {
      await this.client.query('rollback to savepoint attempt');
      throw error;
    }
  }

  async user(role?: 'admin' | 'content_editor' | 'support'): Promise<string> {
    const [row] = await this.admin<{ id: string }>(
      `insert into auth.users (id, email, aud, role, raw_user_meta_data)
       values (gen_random_uuid(), gen_random_uuid() || '@example.com', 'authenticated', 'authenticated', '{"display_name":"Test"}') returning id`,
    );
    if (role) await this.admin('insert into public.user_roles (user_id, role) values ($1, $2)', [row!.id, role]);
    return row!.id;
  }

  async lesson(slug: string): Promise<string> {
    const [row] = await this.admin<{ id: string }>('select id from public.lessons where slug = $1', [slug]);
    return row!.id;
  }

  async entitle(userId: string, status: string, periodEnds: string | null, extra: { provider?: string; graceEnds?: string } = {}) {
    await this.admin(
      `insert into public.subscription_entitlements (user_id, status, provider, current_period_ends_at, grace_period_ends_at)
       values ($1, $2, $3, now() + $4::interval, now() + $5::interval)
       on conflict (user_id, entitlement) do update set status = excluded.status, provider = excluded.provider,
         current_period_ends_at = excluded.current_period_ends_at, grace_period_ends_at = excluded.grace_period_ends_at`,
      [userId, status, extra.provider ?? 'revenuecat', periodEnds, extra.graceEnds ?? null],
    );
  }
}

export function setUpTestDb(): TestDb {
  const db = new TestDb();
  beforeAll(() => db.open());
  beforeEach(() => db.begin());
  afterEach(() => db.rollback());
  afterAll(() => db.close());
  return db;
}
