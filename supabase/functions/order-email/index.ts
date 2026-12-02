// Odešle potvrzovací e-mail k objednávce přes Gmail.
// Volá ji cart.html hned po odeslání objednávky s { orderId }.
// Každá objednávka dostane mail nejvýš jednou a jen do 15 minut od vytvoření,
// takže funkci nejde zneužít k opakovanému posílání.
// Výjimka: admin po úpravě objednávky pošle { orderId, resend: true, changes, prevTotal } — to projde jen
// s přihlášeným adminem (kontroluje se databázovou funkcí is_admin()).
// changes = [{ name, variant, qty }] — kladné qty = přidáno (zeleně +), záporné = odebráno (červeně −).
//
// Potřebné secrets (Supabase → Edge Functions → Secrets):
//   GMAIL_USER          – Gmail adresa obchodu
//   GMAIL_APP_PASSWORD  – heslo pro aplikace z účtu Google
//   SITE_URL            – adresa webu, např. https://slanda200.github.io/salaty

import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

const DELIVERY_PER_ITEM = 10;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function esc(v: unknown) {
  return String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

type Item = { name: string; variant?: string; qty: number; price: number };
type Change = { name: string; variant: string; qty: number };

// Přehled změn od admina — jen očištěná data (texty se navíc escapují při vkládání do HTML)
function cleanChanges(raw: unknown): Change[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 100).flatMap((c: any) => {
    const qty = Number(c?.qty);
    if (!Number.isInteger(qty) || qty === 0 || Math.abs(qty) > 9999) return [];
    return [{ name: String(c?.name ?? "").slice(0, 200), variant: String(c?.variant ?? "").slice(0, 100), qty }];
  });
}

function changesHTML(changes: Change[], prevTotal: number | null, total: number) {
  if (!changes.length && prevTotal === null) return "";
  const rows = changes.map((c) => {
    const add = c.qty > 0;
    const color = add ? "#1d7a43" : "#b3261e";
    const bg = add ? "#e8f6ee" : "#fdecea";
    return `<tr><td style="padding:6px 10px;background:${bg};color:${color};border-radius:6px">
      <strong>${add ? "+" : "−"} ${Math.abs(c.qty)}×</strong> ${esc(c.name)}${c.variant ? ` <span style="opacity:.8">(${esc(c.variant)})</span>` : ""}
      <span style="float:right;font-size:12px">${add ? "přidáno" : "odebráno"}</span></td></tr>`;
  }).join(`<tr><td style="height:4px"></td></tr>`);
  const diff = prevTotal === null ? 0 : total - prevTotal;
  return `
    <div style="border:1px solid #e6e5e0;border-radius:10px;padding:12px 14px;margin:16px 0">
      <div style="font-weight:bold;margin-bottom:8px">Co se změnilo</div>
      ${rows ? `<table style="width:100%;border-collapse:separate">${rows}</table>` : ""}
      ${prevTotal !== null && diff !== 0 ? `<p style="margin:10px 0 0;color:#555">Cena: <s>${esc(prevTotal)} Kč</s> → <strong>${esc(total)} Kč</strong>
        <span style="color:${diff > 0 ? "#b3261e" : "#1d7a43"}">(${diff > 0 ? "+" : "−"}${esc(Math.abs(diff))} Kč)</span></p>` : ""}
    </div>`;
}

function emailHTML(o: Record<string, any>, link: string, updated = false, changesBlock = "") {
  const items: Item[] = Array.isArray(o.items) ? o.items : [];
  const totalQty = items.reduce((s, i) => s + (i.qty || 0), 0);
  const delivery = totalQty * DELIVERY_PER_ITEM;

  const rows = items.map((i) => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px solid #eee">
        <strong>${esc(i.name)}</strong>${i.variant ? ` <span style="color:#777">(${esc(i.variant)})</span>` : ""}<br>
        <span style="color:#777;font-size:13px">${esc(i.qty)} × ${esc(i.price)} Kč</span>
      </td>
      <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">
        <strong>${esc(i.qty * i.price)} Kč</strong>
      </td>
    </tr>`).join("");

  // Datum a čas odeslání — každý e-mail je tak jiný a Gmail ve vlákně neschová jeho konec pod „•••“
  const stamp = new Date().toLocaleString("cs-CZ", {
    timeZone: "Europe/Prague", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
  const button = `
    <p style="margin:18px 0">
      <a href="${esc(link)}" style="background:#3f7856;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:bold;display:inline-block">
        Zobrazit objednávku
      </a>
    </p>`;

  return `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#222">
    ${updated
      ? `<h2 style="color:#3f7856;margin-bottom:4px">Vaše objednávka byla upravena</h2>
    <p style="margin-top:0;color:#555">Toto je aktuální podoba objednávky č. <strong>${esc(o.order_number)}</strong>.</p>`
      : `<h2 style="color:#3f7856;margin-bottom:4px">Děkujeme za objednávku!</h2>
    <p style="margin-top:0;color:#555">Objednávka č. <strong>${esc(o.order_number)}</strong> byla přijata.</p>`}
    ${changesBlock}
    ${button}

    <table style="width:100%;border-collapse:collapse;margin:16px 0">
      ${rows}
      <tr><td style="padding:8px 0;color:#555">Doprava</td><td style="padding:8px 0;text-align:right">${esc(delivery)} Kč</td></tr>
      <tr><td style="padding:8px 0;font-size:18px"><strong>Celkem</strong></td>
          <td style="padding:8px 0;text-align:right;font-size:18px;color:#3f7856"><strong>${esc(o.total_price)} Kč</strong></td></tr>
    </table>

    <p style="color:#555;line-height:1.6">
      <strong>${esc(o.first_name)} ${esc(o.last_name)}</strong><br>
      ${o.phone ? `${esc(o.phone)}<br>` : ""}
      ${o.note ? `Poznámka: ${esc(o.note)}` : ""}
    </p>

    <p style="color:#999;font-size:12px;text-align:center;margin-top:24px">Saláty od Kašši · ${updated ? "upraveno" : "odesláno"} ${esc(stamp)}</p>
  </div>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const { orderId, resend, changes, prevTotal } = await req.json().catch(() => ({}));
  if (typeof orderId !== "string" || !/^[0-9a-f-]{36}$/i.test(orderId)) {
    return json({ error: "Neplatné ID objednávky" }, 400);
  }

  const db = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  let order: Record<string, any> = {};
  const updated = resend === true;

  if (updated) {
    // Znovu poslat po úpravě — jen pro přihlášeného admina
    const userDb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
    });
    const { data: isAdmin } = await userDb.rpc("is_admin");
    if (isAdmin !== true) return json({ error: "Jen pro admina" }, 403);
    const { data, error } = await db
      .from("orders")
      .update({ email_sent_at: new Date().toISOString() })
      .eq("id", orderId)
      .not("email", "is", null)
      .select()
      .maybeSingle();
    if (error) return json({ error: error.message }, 500);
    if (!data) return json({ sent: false, error: "Objednávka nemá e-mail" });
    order = data;
  } else {
    // Zarezervuj odeslání (atomicky) — jen pokud mail ještě neodešel
    const { data, error } = await db
      .from("orders")
      .update({ email_sent_at: new Date().toISOString() })
      .eq("id", orderId)
      .is("email_sent_at", null)
      .not("email", "is", null)
      .gte("created_at", new Date(Date.now() - 15 * 60 * 1000).toISOString())
      .select()
      .maybeSingle();
    if (error) return json({ error: error.message }, 500);
    if (!data) return json({ sent: false });
    order = data;
  }

  const siteUrl = (Deno.env.get("SITE_URL") || "").replace(/\/$/, "");
  const link = `${siteUrl}/order.html?t=${order.view_token}`;
  const gmailUser = Deno.env.get("GMAIL_USER")!;

  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: gmailUser, pass: Deno.env.get("GMAIL_APP_PASSWORD")! },
    });
    await transporter.sendMail({
      from: `"Saláty od Kašši" <${gmailUser}>`,
      to: order.email,
      subject: updated
        ? `Upravená objednávka č. ${order.order_number}`
        : `Potvrzení objednávky č. ${order.order_number}`,
      html: emailHTML(order, link, updated, updated
        ? changesHTML(cleanChanges(changes), typeof prevTotal === "number" && Number.isFinite(prevTotal) ? prevTotal : null, Number(order.total_price) || 0)
        : ""),
    });
  } catch (e) {
    // Mail neodešel — uvolni rezervaci, ať jde zkusit znovu (u úpravy necháme původní čas)
    if (!updated) await db.from("orders").update({ email_sent_at: null }).eq("id", orderId);
    return json({ error: String(e) }, 500);
  }

  return json({ sent: true });
});
