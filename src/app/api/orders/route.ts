import { applyPurchase, syncSquarespaceOrders } from "@/lib/orders";

export const runtime = "nodejs";
export const maxDuration = 300;

const allowed = (req: Request) => {
  const secret = process.env.ORDERS_SECRET || process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (secret) return auth === `Bearer ${secret}` || new URL(req.url).searchParams.get("key") === secret;
  return (req.headers.get("user-agent") ?? "").startsWith("vercel-cron/");
};

/** Vercel Cron: every 15 minutes, turn new Squarespace orders into members. */
export async function GET(req: Request) {
  if (!allowed(req)) return new Response("Not allowed", { status: 401 });
  const done = await syncSquarespaceOrders();
  return Response.json({ handled: done.length });
}

/** For a connector (e.g. Zapier or Make) that posts each new order: { orderId, email, firstName, lastName, products: [names] }. */
export async function POST(req: Request) {
  if (!(process.env.ORDERS_SECRET || process.env.CRON_SECRET) || !allowed(req)) return new Response("Not allowed", { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const products = Array.isArray(b.products) ? b.products.map(String) : [String(b.product ?? "")];
  if (!b.orderId || !b.email) return new Response("orderId and email are required", { status: 400 });
  const result = await applyPurchase({
    orderId: `ext_${b.orderId}`, orderNumber: String(b.orderNumber ?? ""), email: String(b.email),
    firstName: String(b.firstName ?? ""), lastName: String(b.lastName ?? ""), products,
  });
  return Response.json({ result });
}
