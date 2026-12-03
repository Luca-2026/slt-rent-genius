/** Server-owned invoice routing; do not infer customer identity by email/name. */
export interface InvoiceRecipientSource {
  customer_email?: string | null;
  crm_customer_id?: string | null;
  b2b_profile_id?: string | null;
  rental_inquiry_id?: string | null;
  sales_inquiry_id?: string | null;
}
interface Reader { from: (table: string) => any }

export async function resolveInvoiceRecipient(service: Reader, source: InvoiceRecipientSource): Promise<string> {
  let crmId = source.crm_customer_id;
  let profileId = source.b2b_profile_id;
  const read = async (table: string, id: string, columns: string) => {
    const { data, error } = await service.from(table).select(columns).eq('id', id).maybeSingle();
    if (error || !data) throw new Error('Rechnungsadresse konnte nicht geprüft werden. Bitte erneut versuchen.');
    return data;
  };
  // Resends use current customer routing, not the historical contact snapshot.
  if (source.rental_inquiry_id || source.sales_inquiry_id) {
    const rentalId = source.rental_inquiry_id;
    const inquiryId = rentalId || source.sales_inquiry_id;
    if (inquiryId) {
      const inquiry = await read(rentalId ? 'rental_inquiries' : 'sales_inquiries', inquiryId,
        rentalId ? 'crm_customer_id,b2b_profile_id' : 'crm_customer_id');
      crmId = crmId || inquiry.crm_customer_id;
      profileId = profileId || inquiry.b2b_profile_id;
    }
  }
  if (crmId) {
    const customer = await read('crm_customers', crmId, 'b2b_profile_id');
    if (profileId && customer.b2b_profile_id && profileId !== customer.b2b_profile_id) {
      throw new Error('Widersprüchliche Kundenzuordnung. Bitte Kundenakte prüfen.');
    }
    profileId = profileId || customer.b2b_profile_id;
  }
  if (profileId) {
    const profile = await read('b2b_profiles', profileId, 'billing_email,contact_email');
    const billing = profile.billing_email?.trim();
    if (billing) return billing;
    const contact = source.customer_email?.trim() || profile.contact_email?.trim();
    if (contact) return contact;
  }
  const fallback = source.customer_email?.trim();
  if (!fallback) throw new Error('Keine E-Mail-Adresse für den Rechnungsversand hinterlegt.');
  return fallback;
}
