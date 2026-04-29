import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import nodemailer from "npm:nodemailer@6.9.14";

type OrderItem = {
  name: string;
  quantity: number;
  unitPrice: number;
};

type Payload = {
  toEmail: string;
  customerName: string;
  orderNumber: string;
  tenantName: string;
  totalAmount: number;
  etaMinutes: number;
  items: OrderItem[];
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const smtpHost = Deno.env.get("SMTP_HOST");
    const smtpPortRaw = Deno.env.get("SMTP_PORT") || "587";
    const smtpUser = Deno.env.get("SMTP_USER");
    const smtpPass = Deno.env.get("SMTP_PASS");
    const fromEmail = Deno.env.get("ORDER_FROM_EMAIL");
    const replyToEmail = Deno.env.get("ORDER_REPLY_TO") || "cravomy9@gmail.com";
    const smtpPort = Number(smtpPortRaw);
    const smtpSecure = (Deno.env.get("SMTP_SECURE") || "false").toLowerCase() === "true";
    if (!smtpHost || !smtpUser || !smtpPass || !fromEmail || Number.isNaN(smtpPort)) {
      return new Response(JSON.stringify({ error: "Email secrets are not configured." }), {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    const body = (await req.json()) as Payload;
    if (!body?.toEmail || !body?.orderNumber) {
      return new Response(JSON.stringify({ error: "Missing required fields." }), {
        status: 400,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    const safeCustomerName = escapeHtml(body.customerName || "Customer");
    const safeTenantName = escapeHtml(body.tenantName || "Restaurant");
    const rows = (body.items ?? [])
      .map((item) => {
        const itemName = escapeHtml(item.name || "Item");
        const qty = Number(item.quantity || 0);
        const amount = Number(item.unitPrice || 0) * qty;
        return `<tr><td style="padding:6px 0;">${itemName} x${qty}</td><td style="padding:6px 0;text-align:right;">PKR ${amount.toFixed(0)}</td></tr>`;
      })
      .join("");

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#0f172a;">
        <h2 style="margin:0 0 8px;">Order Receipt</h2>
        <p style="margin:0 0 12px;">Hi ${safeCustomerName}, here is your receipt from ${safeTenantName}.</p>
        <p style="margin:0 0 12px;"><strong>Order #:</strong> ${escapeHtml(body.orderNumber)}</p>
        <table style="width:100%;border-collapse:collapse;margin:8px 0 12px;">
          <tbody>
            ${rows}
            <tr>
              <td style="padding-top:8px;border-top:1px solid #cbd5e1;"><strong>Total</strong></td>
              <td style="padding-top:8px;border-top:1px solid #cbd5e1;text-align:right;"><strong>PKR ${Number(body.totalAmount || 0).toFixed(0)}</strong></td>
            </tr>
          </tbody>
        </table>
        <p style="margin:0 0 6px;">Estimated delivery: ${Number(body.etaMinutes || 35)} minutes</p>
        <p style="margin:0;">Thank you for ordering with us.</p>
      </div>
    `;

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 20000,
    });

    try {
      await transporter.verify();
      await transporter.sendMail({
        from: fromEmail,
        to: body.toEmail,
        replyTo: replyToEmail,
        subject: `Receipt: ${body.orderNumber}`,
        html,
      });
    } catch (smtpError) {
      const detail = smtpError instanceof Error ? smtpError.message : "SMTP delivery failed.";
      return new Response(JSON.stringify({ error: "Unable to send email.", detail }), {
        status: 502,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error while sending email." }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      },
    );
  }
});
