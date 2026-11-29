// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';

const functions = [
  ['adjust_product_stock', 'text,text,integer', "'test','bonn',1"],
  ['adjust_product_stock_delta', 'text,text,integer', "'test','bonn',1"],
  ['get_user_email', 'uuid', "'00000000-0000-0000-0000-000000000001'::uuid"],
  ['enqueue_email', 'text,jsonb', "'test','{}'::jsonb"],
  ['read_email_batch', 'text,integer,integer', "'test',1,1"],
  ['move_to_dlq', 'text,text,bigint,jsonb', "'test','dlq',1::bigint,'{}'::jsonb"],
  ['delete_email', 'text,bigint', "'test',1::bigint"],
];
const db = new PGlite();
beforeAll(async () => {
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
  for (const [name, args] of functions) {
    await db.exec(`CREATE FUNCTION public.${name}(${args}) RETURNS integer LANGUAGE sql SECURITY DEFINER AS 'SELECT 1'; GRANT EXECUTE ON FUNCTION public.${name}(${args}) TO anon, authenticated, service_role;`);
  }
  await db.exec(readFileSync('docs/paket2a-inventory/server-only-functions.sql', 'utf8'));
}, 30000);
afterAll(async () => { await db.close(); });
describe('approved server-only helper ACLs', () => {
  for (const [name, args, input] of functions) {
    for (const role of ['anon', 'authenticated']) {
      it(`${role} cannot execute ${name}`, async () => {
        const result = await db.query<{ allowed: boolean }>(`SELECT has_function_privilege('${role}', 'public.${name}(${args})', 'EXECUTE') AS allowed`);
        expect(result.rows[0]?.allowed).toBe(false);
        await db.exec(`SET ROLE ${role}`);
        try { await expect(db.query(`SELECT public.${name}(${input})`)).rejects.toMatchObject({ code: '42501' }); }
        finally { await db.exec('RESET ROLE'); }
      });
    }
    it(`service_role retains ${name}`, async () => {
      await db.exec('SET ROLE service_role');
      try {
        const result = await db.query<{ result: number }>(`SELECT public.${name}(${input}) AS result`);
        expect(result.rows[0]?.result).toBe(1);
      } finally { await db.exec('RESET ROLE'); }
    });
  }
});