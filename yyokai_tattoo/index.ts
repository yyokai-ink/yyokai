// Supabase Edge Function "pay": створення платежу + вебхук. Один файл, провайдер вибирається в CRM (pay_mode).
// Підтримано: mono (Plata by Mono), liqpay, wayforpay. Деталі розгортання: pay-setup.md
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createHmac, createHash, createVerify } from "node:crypto";

const env = (k: string) => Deno.env.get(k) || "";
const URL_ = env("SUPABASE_URL");
const svc = createClient(URL_, env("SUPABASE_SERVICE_ROLE_KEY"));
let KEYS: Record<string, string> = {};
const kv = (k: string) => KEYS[k] || env(k);
async function loadKeys() { const { data } = await svc.from("pay_secrets").select("key,value"); KEYS = Object.fromEntries((data || []).map((r: any) => [r.key, r.value])); }
const SITE = (env("SITE_URL") || "https://yyokai-web.vercel.app").replace(/\/$/, "");
const HOOK = (p: string) => `${URL_}/functions/v1/pay?a=hook&p=${p}`;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s)));
const setting = async (k: string) => (await svc.from("settings").select("value").eq("key", k).maybeSingle()).data?.value;

async function paid(order: string, prov: string, ref: string, uah: number, raw: unknown) {
  const { data: p } = await svc.from("payments").select("amount_uah,status").eq("id", order).maybeSingle();
  if (!p) return "not_found";
  // захист: сума від банку не може бути меншою за очікувану (допуск 1 грн)
  if (p.amount_uah && uah + 1 < Number(p.amount_uah)) { await svc.rpc("mark_failed", { p_order: order, p_raw: { reason: "amount_mismatch", raw } }); return "amount_mismatch"; }
  const { data } = await svc.rpc("mark_paid", { p_order: order, p_provider: prov, p_ref: ref, p_uah: uah, p_raw: raw });
  return data;
}

// ---------- створення платежу ----------
async function create(req: Request) {
  const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await svc.auth.getUser(tok);
  if (!u?.user) return J({ error: "auth" }, 401);
  const mode = String((await setting("pay_mode")) || "manual");
  if (!["mono", "liqpay", "wayforpay"].includes(mode)) return J({ error: "manual_mode" }, 400);
  const body = await req.json().catch(() => ({}));
  const userSb = createClient(URL_, env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: `Bearer ${tok}` } } });
  const { data: o, error } = await userSb.rpc("create_order", { p_plan: String(body.plan || ""), p_promo: String(body.promo || "") });
  if (error || !o?.[0]) return J({ error: error?.message || "order" }, 400);
  const order = o[0].order_id as string, usd = Number(o[0].amount_usd);
  const fx = Number(await setting("fx_usd_uah"));
  if (!fx || fx < 1) return J({ error: "fx_not_set" }, 500);
  const uah = Math.round(usd * fx * 100) / 100;
  await svc.from("payments").update({ amount_uah: uah, fx, provider: mode, status: "pending" }).eq("id", order);
  const desc = `YYOKAI School: ${String(body.plan).toUpperCase()}`;
  const back = `${SITE}/academy.html?paid=1`;

  if (mode === "mono") {
    const r = await fetch("https://api.monobank.ua/api/merchant/invoice/create", {
      method: "POST", headers: { "X-Token": kv("MONO_TOKEN"), "Content-Type": "application/json" },
      body: JSON.stringify({ amount: Math.round(uah * 100), ccy: 980, merchantPaymInfo: { reference: order, destination: desc }, redirectUrl: back, webHookUrl: HOOK("mono"), validity: 3600 }) });
    const j = await r.json();
    if (!r.ok || !j.pageUrl) return J({ error: "mono", detail: j }, 502);
    await svc.from("payments").update({ provider_ref: j.invoiceId }).eq("id", order);
    return J({ url: j.pageUrl });
  }
  if (mode === "liqpay") {
    const data = b64(JSON.stringify({ public_key: kv("LIQPAY_PUBLIC"), version: 3, action: "pay", amount: uah, currency: "UAH", description: desc, order_id: order, result_url: back, server_url: HOOK("liqpay"), language: "uk" }));
    const sig = createHash("sha1").update(kv("LIQPAY_PRIVATE") + data + kv("LIQPAY_PRIVATE")).digest("base64");
    return J({ url: "https://www.liqpay.ua/api/3/checkout", fields: { data, signature: sig } });
  }
  // wayforpay
  const date = Math.floor(Date.now() / 1000), acc = kv("WFP_ACCOUNT"), dom = kv("WFP_DOMAIN");
  const str = [acc, dom, order, date, uah, "UAH", desc, 1, uah].join(";");
  const sig = createHmac("md5", kv("WFP_SECRET")).update(str).digest("hex");
  return J({ url: "https://secure.wayforpay.com/pay", fields: { merchantAccount: acc, merchantAuthType: "SimpleSignature", merchantDomainName: dom, merchantSignature: sig, orderReference: order, orderDate: date, amount: uah, currency: "UAH", "productName[]": desc, "productPrice[]": uah, "productCount[]": 1, returnUrl: back, serviceUrl: HOOK("wayforpay"), language: "UA" } });
}

// ---------- вебхуки ----------
async function hook(req: Request, p: string) {
  const raw = await req.text();
  if (p === "mono") {
    const sign = req.headers.get("x-sign") || "";
    const k = await (await fetch("https://api.monobank.ua/api/merchant/pubkey", { headers: { "X-Token": kv("MONO_TOKEN") } })).json();
    const pem = atob(k.key || k);
    const ok = createVerify("SHA256").update(raw).verify(pem, Buffer.from(sign, "base64"));
    if (!ok) return new Response("bad sign", { status: 400 });
    const d = JSON.parse(raw), order = d?.reference;
    if (order) {
      if (d.status === "success") await paid(order, "mono", d.invoiceId, Number(d.amount) / 100, d);
      else if (d.status === "failure" || d.status === "expired") await svc.rpc("mark_failed", { p_order: order, p_raw: d });
      else if (d.status === "reversed") await svc.rpc("mark_refunded", { p_order: order, p_raw: d });
    }
    return new Response("ok");
  }
  if (p === "liqpay") {
    const f = new URLSearchParams(raw), data = f.get("data") || "", sig = f.get("signature") || "";
    const exp = createHash("sha1").update(kv("LIQPAY_PRIVATE") + data + kv("LIQPAY_PRIVATE")).digest("base64");
    if (sig !== exp) return new Response("bad sign", { status: 400 });
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(data), (c) => c.charCodeAt(0))));
    if (d.status === "success" || d.status === "sandbox") await paid(d.order_id, "liqpay", String(d.payment_id || ""), Number(d.amount), d);
    else if (d.status === "reversed") await svc.rpc("mark_refunded", { p_order: d.order_id, p_raw: d });
    else if (d.status === "failure" || d.status === "error") await svc.rpc("mark_failed", { p_order: d.order_id, p_raw: d });
    return new Response("ok");
  }
  if (p === "wayforpay") {
    let d: any; try { d = JSON.parse(raw); } catch { d = JSON.parse(Object.keys(Object.fromEntries(new URLSearchParams(raw)))[0]); }
    const str = [d.merchantAccount, d.orderReference, d.amount, d.currency, d.authCode, d.cardPan, d.transactionStatus, d.reasonCode].join(";");
    const exp = createHmac("md5", kv("WFP_SECRET")).update(str).digest("hex");
    if (exp !== d.merchantSignature) return new Response("bad sign", { status: 400 });
    if (d.transactionStatus === "Approved") await paid(d.orderReference, "wayforpay", String(d.authCode || ""), Number(d.amount), d);
    else if (d.transactionStatus === "Refunded") await svc.rpc("mark_refunded", { p_order: d.orderReference, p_raw: d });
    else if (["Declined", "Expired"].includes(d.transactionStatus)) await svc.rpc("mark_failed", { p_order: d.orderReference, p_raw: d });
    const time = Math.floor(Date.now() / 1000);
    const signature = createHmac("md5", kv("WFP_SECRET")).update(`${d.orderReference};accept;${time}`).digest("hex");
    return J({ orderReference: d.orderReference, status: "accept", time, signature });
  }
  return new Response("unknown provider", { status: 400 });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const u = new URL(req.url), a = u.searchParams.get("a");
  try {
    await loadKeys();
    if (a === "create") return await create(req);
    if (a === "hook") return await hook(req, u.searchParams.get("p") || "");
    return J({ error: "bad_request" }, 400);
  } catch (e) { console.error(e); return J({ error: "server", detail: String(e) }, 500); }
});
