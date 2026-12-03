// Run only against a temporary full function mirror: all data and mail are intercepted.
const handlers: Array<(request: Request) => Promise<Response>> = [];
Object.defineProperty(Deno, 'serve', { value: (handler: (request: Request) => Promise<Response>) => { handlers.push(handler); } });
const originalFetch = globalThis.fetch;
const emails: Array<{ to: string[] }> = [];
globalThis.fetch = async (input, init) => {
  if (String(input) !== 'https://api.resend.com/emails') throw new Error('Unexpected network access blocked');
  emails.push(JSON.parse(String(init?.body)));
  return new Response('{"id":"isolated-mail"}', { status: 200 });
};
Deno.env.set('SUPABASE_URL', 'https://isolated.invalid');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'isolated-not-a-key');
Deno.env.set('RESEND_API_KEY', 'isolated-not-a-key');
let kind = 'rental';
let failProfile = false;
let writes = 0;
const invoice = () => ({
  id: 'invoice', invoice_kind: 'credit_note', file_path: 'isolated.pdf', file_name: 'isolated.pdf',
  invoice_number: 'ISOLATED', customer_email: 'contact@example.test', customer_name: 'Testkunde',
  location: 'bonn', gross_amount: 100, paid_amount: 100, credited_amount: 0,
  [`${kind}_inquiry_id`]: 'order',
});
const service = {
  auth: { getUser: async () => ({ data: { user: { id: 'staff' } } }) },
  rpc: async (name: string) => {
    if (name !== 'is_staff_member') throw new Error('Unexpected RPC blocked');
    return { data: true };
  },
  storage: { from: () => ({ download: async () => ({ data: new Blob(['%PDF']) }) }) },
  from: (table: string) => {
    let updating = false;
    const query = {
      select: () => query, eq: () => query, limit: () => query,
      update: () => { updating = true; writes++; return query; },
      maybeSingle: async () => {
        if (table === 'inquiry_invoices') return { data: invoice() };
        if (table === 'rental_inquiries' || table === 'sales_inquiries') return { data: { crm_customer_id: 'crm', order_code: 'TEST' } };
        if (table === 'crm_customers') return { data: { b2b_profile_id: 'profile', address_form: 'du' } };
        if (table === 'b2b_profiles') return failProfile ? { error: new Error('offline') } : { data: { billing_email: 'billing@example.test' } };
        // No feedback invitation in this isolated fixture.
        return { data: null };
      },
      then: (resolve: (v: unknown) => unknown) => resolve(updating ? { error: null } : { data: null }),
    };
    return query;
  },
};
(globalThis as unknown as { invoiceTestService: unknown }).invoiceTestService = service;
await import('../functions/send-inquiry-invoice/index.ts');
await import('../functions/send-inquiry-credit-note/index.ts');
let passed = 0;
for (const business of ['rental', 'sales']) {
  kind = business;
  for (let index = 0; index < handlers.length; index++) {
    for (const failure of [false, true]) {
      failProfile = failure; emails.length = 0; writes = 0;
      const body = index === 0 ? { resend_invoice_id: 'invoice' } : { resend_credit_note_id: 'invoice' };
      const response = await handlers[index](new Request('https://isolated.invalid', {
        method: 'POST', headers: { Authorization: 'Bearer isolated', 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      }));
      if (failure) {
        if (response.ok || emails.length || writes) throw new Error('Failed lookup allowed a mail or write');
      } else {
        if (!response.ok || emails.length !== 1 || emails[0].to[0] !== 'billing@example.test' || writes !== 1) {
          throw new Error(`Wrong resend result: ${response.status}`);
        }
      }
      passed++;
      console.log(`PASS ${business} ${index === 0 ? 'invoice' : 'credit'} ${failure ? 'lookup failure: no send/write' : 'billing recipient'}`);
    }
  }
}
globalThis.fetch = originalFetch;
console.log(`${passed}/8 isolated handler checks passed; no real mail or database access`);
