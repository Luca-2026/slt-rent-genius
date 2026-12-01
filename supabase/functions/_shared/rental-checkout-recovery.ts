/** Link amounts must satisfy amount = rent + deposit; take all three from the attempt (e.g. 30 % Anzahlung). */
export function checkoutAmounts(request: any) {
  const m = request?.metadata ?? {};
  const rent = Number(m.rent_cents), deposit = Number(m.deposit_cents), amount = Number(m.amount_cents);
  if (![rent, deposit, amount].every(Number.isInteger) || rent + deposit !== amount || amount <= 0) throw new Error("Zahlungsversuch hat ungültige Beträge.");
  return { amount_cents: amount, rent_cents: rent, deposit_cents: deposit };
}

/** Exact match on link id and claim among sessions created within 24 h of the claim; ambiguity stays manual. */
async function findClaimSession(stripe: any, link: any, claimedAt: number): Promise<any | null> {
  const gte = Math.floor(claimedAt / 1000) - 60, lte = Math.floor(claimedAt / 1000) + 24 * 3600;
  const matches: any[] = [];
  let starting_after: string | undefined;
  for (let page = 0; page < 20; page++) {
    const res = await stripe.checkout.sessions.list({ created: { gte, lte }, limit: 100, ...(starting_after ? { starting_after } : {}) });
    for (const s of res.data) if (s.client_reference_id === link.id && s.metadata?.checkout_claim === link.checkout_claim) matches.push(s);
    if (!res.has_more || !res.data.length) return matches.length === 1 ? matches[0] : null;
    starting_after = res.data[res.data.length - 1].id;
  }
  return null;
}

/** Reconcile only this link's persisted provider attempt; unknown outcomes never release a claim. */
export async function reconcileRentalCheckout(service: any, stripe: any, link: any): Promise<void> {
  let sessionId = link.stripe_session_id;
  if (!sessionId && link.checkout_claim) {
    if (!link.checkout_request) throw new Error("Zahlungsversuch benötigt manuelle Prüfung.");
    const claimedAt = link.checkout_claimed_at ? Date.parse(link.checkout_claimed_at) : NaN;
    if (!Number.isFinite(claimedAt)) throw new Error("Alter Zahlungsversuch benötigt manuelle Prüfung.");
    let replay: any;
    if (claimedAt < Date.now() - 23 * 3600000) {
      // Idempotency key has lapsed: never replay; find the exact session Stripe created for this claim.
      replay = await findClaimSession(stripe, link, claimedAt);
      if (!replay) throw new Error("Alter Zahlungsversuch benötigt manuelle Prüfung.");
    } else {
      replay = await stripe.checkout.sessions.create(link.checkout_request, { idempotencyKey: `rental-checkout-${link.id}-${link.checkout_claim}` });
    }
    const { data, error } = await service.from("offer_payment_links").update({ stripe_session_id: replay.id, ...checkoutAmounts(link.checkout_request) }).eq("id", link.id).eq("checkout_claim", link.checkout_claim).select("id");
    if (error || !data?.length) throw new Error("Zahlungsversuch wurde inzwischen geändert.");
    sessionId = replay.id;
    link.stripe_session_id = sessionId;
  }
  if (!sessionId) return;
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  let terminal: "expired" | "booked";
  if (session.status === "complete" || session.payment_status === "paid") terminal = "booked";
  else {
    if (session.status === "open") {
      const expired = await stripe.checkout.sessions.expire(sessionId);
      if (expired.status !== "expired") throw new Error("Online-Zahlung konnte nicht sicher beendet werden.");
    } else if (session.status !== "expired") throw new Error("Online-Zahlung benötigt weitere Prüfung.");
    terminal = "expired";
  }
  const { data, error } = await service.rpc("release_terminal_rental_checkout", { _link: link.id, _session: sessionId, _claim: link.checkout_claim ?? null, _terminal: terminal });
  if (error || data !== true) throw new Error(error?.message ?? "Zahlungsversuch wurde inzwischen geändert.");
  link.stripe_session_id = null; link.checkout_claim = null; link.checkout_request = null; link.checkout_claimed_at = null;
}

/** Edge functions register their statically bundled Stripe client; runtime imports are not bundled. */
let stripeFactory: (() => any) | null = null;
export function setRentalCheckoutStripe(factory: () => any) { stripeFactory = factory; }

/** Before staff change the payable price, end unpaid online checkouts; a paid one must be booked first. */
export async function endUnpaidRentalCheckouts(service: any, inquiryId: string): Promise<void> {
  const { data: links, error } = await service.from("offer_payment_links").select("*")
    .eq("inquiry_table", "rental_inquiries").eq("inquiry_id", inquiryId).eq("status", "active")
    .or("stripe_session_id.not.is.null,checkout_claim.not.is.null");
  if (error) throw new Error("Online-Zahlungsstatus konnte nicht geprüft werden.");
  if (!links?.length) return;
  if (!stripeFactory) throw new Error("Online-Zahlungsstatus konnte nicht geprüft werden.");
  const stripe = stripeFactory();
  for (const link of links) {
    if (link.stripe_session_id) {
      const session = await stripe.checkout.sessions.retrieve(link.stripe_session_id);
      if (session.status === "complete" || session.payment_status === "paid") throw new Error("Für diesen Auftrag ist eine Online-Zahlung eingegangen. Bitte zuerst deren Verbuchung abwarten.");
    }
    await reconcileRentalCheckout(service, stripe, link);
  }
}
