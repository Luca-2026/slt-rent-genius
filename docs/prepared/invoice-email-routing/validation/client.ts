export function createClient() {
  const service = (globalThis as unknown as { invoiceTestService: unknown }).invoiceTestService;
  if (!service) throw new Error('Missing isolated service fixture');
  return service;
}
