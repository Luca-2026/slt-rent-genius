// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';

const phase1 = readFileSync('drizzle/migrations/0215_paket2a_phase1_permission_foundation.sql', 'utf8').replace(/--> statement-breakpoint/g, '');
const hardening = readFileSync('drizzle/migrations/0216_paket2a_phase1_hardening.sql', 'utf8').replace(/--> statement-breakpoint/g, '');
const APPROVED = '8bce308b-f2c8-4c07-b903-16719a2aeffc';
const OTHER = '11111111-1111-1111-1111-111111111111';
const TEST_ADMIN = '22222222-2222-2222-2222-222222222222';

async function setup(extraNoLocation: boolean) {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
    CREATE TYPE public.app_role AS ENUM ('admin','user','standort_mitarbeiter','buchhaltung','readonly','niederlassungsleiter');
    CREATE TABLE public.user_roles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, role public.app_role NOT NULL);
    CREATE TABLE public.staff_profiles(user_id uuid, location text, is_active boolean);
    CREATE FUNCTION public.has_role(uuid, public.app_role) RETURNS boolean LANGUAGE sql AS 'SELECT false';
    CREATE FUNCTION public.is_staff_member(uuid) RETURNS boolean LANGUAGE sql AS 'SELECT false';
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
    INSERT INTO public.staff_profiles VALUES ('${APPROVED}', NULL, true), ('33333333-3333-3333-3333-333333333333','bonn',true);
    INSERT INTO public.user_roles(user_id, role) VALUES ('${APPROVED}','standort_mitarbeiter'), ('${TEST_ADMIN}','admin');
  `);
  if (extraNoLocation) {
    await db.exec(`INSERT INTO public.staff_profiles VALUES ('${OTHER}', NULL, true); INSERT INTO public.user_roles(user_id, role) VALUES ('${OTHER}','standort_mitarbeiter');`);
  }
  await db.exec(phase1);
  return db;
}

let db: PGlite | undefined;
afterEach(async () => { await db?.close(); db = undefined; });

const tables = ['permission_catalog','role_permission_grants','staff_location_assignments','permission_overrides','staff_account_flags','permission_audit_log'];

describe('Paket 2A phase 1 hardening', () => {
  it('removes anon/authenticated write and truncate privileges, keeps authenticated read', async () => {
    db = await setup(false); await db.exec(hardening);
    for (const t of tables) for (const role of ['anon','authenticated']) for (const p of ['INSERT','UPDATE','DELETE','TRUNCATE']) {
      const r = await db.query<{ ok: boolean }>(`SELECT has_table_privilege('${role}','public.${t}','${p}') ok`);
      expect(r.rows[0].ok, `${role} ${p} ${t}`).toBe(false);
    }
    const r = await db.query<{ ok: boolean }>(`SELECT has_table_privilege('authenticated','public.permission_overrides','SELECT') ok`);
    expect(r.rows[0].ok).toBe(true);
  });

  it('service_role cannot update, delete or truncate the audit log', async () => {
    db = await setup(false); await db.exec(hardening);
    await db.exec('SET ROLE service_role');
    try {
      await expect(db.exec('UPDATE public.permission_audit_log SET operation = operation')).rejects.toBeTruthy();
      await expect(db.exec('DELETE FROM public.permission_audit_log')).rejects.toBeTruthy();
      await expect(db.exec('TRUNCATE public.permission_audit_log')).rejects.toBeTruthy();
    } finally { await db.exec('RESET ROLE'); }
  });

  it('truncate is blocked on every permission table even for the owner', async () => {
    db = await setup(false); await db.exec(hardening);
    for (const t of tables) await expect(db.exec(`TRUNCATE public.${t} CASCADE`), t).rejects.toThrow(/protected/);
  });

  it('audits role revocation and catalog changes', async () => {
    db = await setup(false); await db.exec(hardening);
    await db.exec(`DELETE FROM public.user_roles WHERE user_id='${TEST_ADMIN}' AND role='admin'`);
    await db.exec(`UPDATE public.permission_catalog SET description = description || '.' WHERE key='cms.edit'`);
    const r = await db.query<{ table_name: string; operation: string }>(`SELECT table_name, operation FROM public.permission_audit_log WHERE table_name IN ('user_roles','permission_catalog') ORDER BY id`);
    expect(r.rows).toEqual([{ table_name: 'user_roles', operation: 'DELETE' }, { table_name: 'permission_catalog', operation: 'UPDATE' }]);
  });

  it('only the approved profile holds three locations without home', async () => {
    db = await setup(false); await db.exec(hardening);
    const r = await db.query<{ user_id: string; n: number }>(`SELECT user_id::text, count(*)::int n FROM public.staff_location_assignments GROUP BY 1 ORDER BY 1`);
    expect(r.rows).toEqual([{ user_id: '33333333-3333-3333-3333-333333333333', n: 1 }, { user_id: APPROVED, n: 3 }]);
  });

  it('forward fix fails closed and changes nothing when another profile got the multi-location backfill', async () => {
    db = await setup(true);
    await expect(db.exec(`BEGIN; ${hardening}; COMMIT;`)).rejects.toThrow(/Unapproved multi-location/);
    await db.exec('ROLLBACK');
    const r = await db.query<{ ok: boolean }>(`SELECT has_table_privilege('anon','public.permission_audit_log','TRUNCATE') ok`);
    expect(r.rows[0].ok).toBe(true);
  });

  it('rejects negative amount limits', async () => {
    db = await setup(false); await db.exec(hardening);
    await expect(db.exec(`INSERT INTO public.role_permission_grants VALUES ('buchhaltung','refund.goodwill',-1)`)).rejects.toBeTruthy();
  });
});
