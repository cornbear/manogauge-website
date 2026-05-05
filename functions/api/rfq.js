// POST /api/rfq — receive RFQ form, send email via Resend to sales@manogauge.com
//
// Required env (Pages → Settings → Environment variables / Secrets):
//   RESEND_API_KEY        — Resend API key
// Optional env (with sensible defaults):
//   RFQ_TO_EMAIL          — destination, default sales@manogauge.com
//   RFQ_FROM_EMAIL        — sender, default "Manogauge RFQ <quotes@manogauge.com>"

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function onRequestPost({ request, env }) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return json(400, { ok: false, error: 'invalid_json' });
  }

  // Spam honeypot: if the hidden "website" field is filled, accept silently and skip sending
  if (payload.website && String(payload.website).trim().length > 0) {
    return json(200, { ok: true, id: 'noop' });
  }

  // Cloudflare Turnstile verification (skipped if no secret configured, so dev/setup still works)
  const turnstileSecret = env.TURNSTILE_SECRET_KEY;
  if (turnstileSecret) {
    const token = payload['cf-turnstile-response'] || payload.turnstileToken || '';
    if (!token) return json(400, { ok: false, error: 'turnstile_missing' });
    const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: turnstileSecret,
        response: token,
        remoteip: request.headers.get('cf-connecting-ip') || '',
      }),
    });
    const verifyData = await verifyRes.json().catch(() => ({}));
    if (!verifyData.success) {
      return json(400, { ok: false, error: 'turnstile_failed', codes: verifyData['error-codes'] || [] });
    }
  }

  const name = String(payload.name || '').trim().slice(0, 200);
  const email = String(payload.email || '').trim().slice(0, 200);
  const company = String(payload.company || '').trim().slice(0, 200);
  const country = String(payload.country || '').trim().slice(0, 200);
  const industry = String(payload.industry || '').trim().slice(0, 200);
  const message = String(payload.message || '').trim().slice(0, 5000);
  const lang = payload.lang === 'zh' ? 'zh' : 'en';
  const lines = Array.isArray(payload.lines) ? payload.lines.slice(0, 50) : [];
  const ref = String(payload.ref || '').trim().slice(0, 64) || `RFQ-${Date.now().toString().slice(-6)}`;

  if (!name) return json(400, { ok: false, error: 'name_required' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return json(400, { ok: false, error: 'email_invalid' });
  if (!company) return json(400, { ok: false, error: 'company_required' });

  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) return json(500, { ok: false, error: 'email_not_configured' });

  const to = env.RFQ_TO_EMAIL || 'sales@manogauge.com';
  const from = env.RFQ_FROM_EMAIL || 'Manogauge RFQ <quotes@manogauge.com>';

  const lineRows = lines
    .filter((l) => l && (l.sku || l.qty))
    .map((l) => ({ sku: String(l.sku || '').trim().slice(0, 200), qty: Math.max(0, Math.floor(Number(l.qty) || 0)) }));

  const subject = `[RFQ ${ref}] ${company || name}${country ? ` · ${country}` : ''}`;

  const textBody = [
    `New RFQ submission via stage.manogauge.com`,
    ``,
    `Reference   : ${ref}`,
    `Name        : ${name}`,
    `Email       : ${email}`,
    `Company     : ${company}`,
    country  ? `Country     : ${country}`  : null,
    industry ? `Industry    : ${industry}` : null,
    `Locale      : ${lang}`,
    ``,
    `Line items:`,
    ...(lineRows.length
      ? lineRows.map((l, i) => `  ${i + 1}. ${l.sku || '(no SKU)'} × ${l.qty}`)
      : ['  (none)']),
    ``,
    `Notes:`,
    message || '  (none)',
    ``,
    `— Reply directly to this email to respond to ${name}.`,
  ].filter(Boolean).join('\n');

  const htmlRows = lineRows.length
    ? `<table cellpadding="6" cellspacing="0" style="border-collapse:collapse;border:1px solid #ddd;margin-top:8px;font-family:ui-monospace,monospace;font-size:13px"><thead><tr style="background:#f7f5f0"><th align="left">SKU</th><th align="right">Qty</th></tr></thead><tbody>${lineRows
        .map((l) => `<tr><td style="border-top:1px solid #eee">${escapeHtml(l.sku) || '<i style=\"color:#888\">(no SKU)</i>'}</td><td align="right" style="border-top:1px solid #eee">${l.qty}</td></tr>`)
        .join('')}</tbody></table>`
    : '<p style="color:#888;margin:8px 0">(none)</p>';

  const htmlBody = `
<div style="font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;color:#222;max-width:640px">
  <div style="font-family:ui-monospace,monospace;font-size:11px;letter-spacing:0.08em;color:#888;text-transform:uppercase">— Manogauge RFQ Inbox</div>
  <h2 style="margin:8px 0 16px;font-size:20px">New quote request from ${escapeHtml(company)}</h2>
  <table cellpadding="4" cellspacing="0" style="font-size:14px;line-height:1.5">
    <tr><td style="color:#888;padding-right:12px">Reference</td><td style="font-family:ui-monospace,monospace">${escapeHtml(ref)}</td></tr>
    <tr><td style="color:#888;padding-right:12px">Name</td><td>${escapeHtml(name)}</td></tr>
    <tr><td style="color:#888;padding-right:12px">Email</td><td><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
    <tr><td style="color:#888;padding-right:12px">Company</td><td>${escapeHtml(company)}</td></tr>
    ${country ? `<tr><td style="color:#888;padding-right:12px">Country</td><td>${escapeHtml(country)}</td></tr>` : ''}
    ${industry ? `<tr><td style="color:#888;padding-right:12px">Industry</td><td>${escapeHtml(industry)}</td></tr>` : ''}
    <tr><td style="color:#888;padding-right:12px">Locale</td><td>${escapeHtml(lang)}</td></tr>
  </table>
  <h3 style="margin:24px 0 4px;font-size:14px;color:#888;text-transform:uppercase;letter-spacing:0.06em;font-weight:500">Line items</h3>
  ${htmlRows}
  <h3 style="margin:24px 0 4px;font-size:14px;color:#888;text-transform:uppercase;letter-spacing:0.06em;font-weight:500">Notes</h3>
  <div style="white-space:pre-wrap;border-left:3px solid #e08545;padding:8px 12px;background:#faf9f7;font-size:14px">${escapeHtml(message) || '<i style="color:#aaa">(none)</i>'}</div>
  <p style="margin-top:24px;font-size:12px;color:#888">Reply to this email to respond directly to ${escapeHtml(name)}.</p>
</div>`.trim();

  const resendRes = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: [email],
      subject,
      text: textBody,
      html: htmlBody,
    }),
  });

  if (!resendRes.ok) {
    const detail = await resendRes.text().catch(() => '');
    return json(502, { ok: false, error: 'email_send_failed', status: resendRes.status, detail: detail.slice(0, 400) });
  }

  const data = await resendRes.json().catch(() => ({}));
  return json(200, { ok: true, id: data.id || null, ref });
}
