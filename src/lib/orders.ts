import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { todayToronto, type Tier } from "./members";
import { sendWelcome } from "./welcome";

const RANK: Record<Tier, number> = { silver: 1, gold: 2, premium: 3 };

/** Which tier a store product gives, from its name. Unknown products give none. */
export function tierFromProduct(name: string): Tier | null {
  const n = name.toLowerCase();
  if (!n.includes("comeback queen") && !n.includes("premium intensive") && !/silver|gold|premium/.test(n)) return null;
  if (n.includes("premium")) return "premium";
  if (n.includes("gold")) return "gold";
  if (n.includes("silver")) return "silver";
  return null;
}

export type Purchase = { orderId: string; orderNumber?: string; email: string; firstName: string; lastName: string; products: string[] };

/** Adds (or upgrades) the buyer as a member and sends the welcome email. Safe to call twice for the same order. */
export async function applyPurchase(p: Purchase): Promise<string> {
  const db = supabaseAdmin();
  const { data: seen } = await db.from("store_orders").select("result").eq("order_id", p.orderId).maybeSingle();
  if (seen) return `already handled: ${seen.result}`;
  const email = p.email.trim().toLowerCase();
  const tier = p.products.map(tierFromProduct).filter((t): t is Tier => !!t).sort((a, b) => RANK[b] - RANK[a])[0] ?? null;
  let result = "not a coach product";
  if (tier && email.includes("@")) {
    const { data: existing } = await db.from("members").select("id, tier, active, first_name, last_name").eq("email", email).maybeSingle();
    if (!existing) {
      const { error } = await db.from("members").insert({
        email, first_name: p.firstName.trim(), last_name: p.lastName.trim(), tier, program_start: todayToronto(), active: true, notes: "",
      });
      if (error) throw new Error(error.message);
      result = (await sendWelcome(email, p.firstName.trim(), tier)) ? `added ${tier}, welcomed` : `added ${tier}, welcome email failed`;
    } else {
      const upgrade = RANK[tier] > RANK[existing.tier as Tier];
      await db.from("members").update({
        active: true,
        ...(upgrade ? { tier } : {}),
        ...(!existing.first_name && p.firstName ? { first_name: p.firstName.trim() } : {}),
        ...(!existing.last_name && p.lastName ? { last_name: p.lastName.trim() } : {}),
      }).eq("id", existing.id);
      result = upgrade ? `upgraded to ${tier}` : existing.active ? "already a member" : "reactivated";
    }
  }
  await db.from("store_orders").insert({ order_id: p.orderId, order_number: p.orderNumber ?? "", email, tier, result });
  return result;
}

type SqOrder = {
  id: string; orderNumber: string; customerEmail: string; testmode: boolean; fulfillmentStatus: string;
  billingAddress?: { firstName?: string; lastName?: string };
  lineItems?: { productName?: string }[];
};

/** Reads recent Squarespace orders (needs SQUARESPACE_API_KEY, Commerce Advanced plan) and applies each one. */
export async function syncSquarespaceOrders(hoursBack = 48): Promise<string[]> {
  const key = process.env.SQUARESPACE_API_KEY;
  if (!key) return [];
  const before = new Date();
  const after = new Date(before.getTime() - hoursBack * 3_600_000);
  let url: string | null = `https://api.squarespace.com/1.0/commerce/orders?modifiedAfter=${after.toISOString()}&modifiedBefore=${before.toISOString()}`;
  const out: string[] = [];
  for (let page = 0; url && page < 20; page++) {
    const res: Response = await fetch(url, { headers: { Authorization: `Bearer ${key}`, "User-Agent": "ComebackQueenCoach/1.0" } });
    if (!res.ok) {
      console.error("squarespace orders error", res.status, await res.text());
      break;
    }
    const body = (await res.json()) as { result: SqOrder[]; pagination?: { hasNextPage?: boolean; nextPageCursor?: string } };
    for (const o of body.result ?? []) {
      if (o.testmode && process.env.SQUARESPACE_ALLOW_TEST !== "true") continue;
      if (o.fulfillmentStatus === "CANCELED") continue;
      const r = await applyPurchase({
        orderId: `sq_${o.id}`, orderNumber: o.orderNumber, email: o.customerEmail,
        firstName: o.billingAddress?.firstName ?? "", lastName: o.billingAddress?.lastName ?? "",
        products: (o.lineItems ?? []).map((l) => l.productName ?? ""),
      });
      out.push(`#${o.orderNumber}: ${r}`);
    }
    url = body.pagination?.hasNextPage && body.pagination.nextPageCursor
      ? `https://api.squarespace.com/1.0/commerce/orders?cursor=${encodeURIComponent(body.pagination.nextPageCursor)}` : null;
  }
  return out;
}
