// JoeGetta MoBetta — estimate request endpoint for /request (Cloudflare Pages Function).
// Route: POST /api/lead
//
// 1. Saves every valid lead in Supabase (public.jm_leads via the jm_submit_lead RPC).
// 2. Uploads one optional photo to the private Supabase bucket jm-lead-photos.
// 3. Emails Joseph through Cloudflare Email Service when CF_EMAIL_TOKEN is set.
//
// The Supabase key below is the public anon key that is already shipped in
// /assets/js/admin-config.js. Row Level Security and the RPC checks enforce
// every rule; no secret key lives in this file.
//
// Optional Cloudflare Pages environment variables (Settings -> Variables and Secrets):
//   CF_EMAIL_TOKEN   secret API token with "Email Sending: Edit" (turns on email alerts)
//   CF_ACCOUNT_ID    Cloudflare account id (defaults to the joemobetta.com account)
//   LEAD_FROM_EMAIL  sender on the onboarded Email Service domain (default leads@joemobetta.com)
//   LEAD_TO_EMAIL    verified destination address (default joseph@joemobetta.com)

const SUPABASE_URL = "https://snkmrmjqdkwkqkexhuvf.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNua21ybWpxZGt3a3FrZXhodXZmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxODk4NzcsImV4cCI6MjExMjc2NTg3N30.lR54gQ4I_2SDfJDsnvucVqtd9SQ9ICzPEbxybUmnj40";

const LEADS_BUCKET = "jm-lead-photos";
const DEFAULT_ACCOUNT_ID = "7f1a9995c01f690e0a9b6cc285ee0418";
const DEFAULT_FROM_EMAIL = "leads@joemobetta.com";
const DEFAULT_TO_EMAIL = "joseph@joemobetta.com";
const ADMIN_URL = "https://joemobetta.com/admin";

const SERVICES = [
  "Lawn care",
  "Leaf removal",
  "Overgrowth removal",
  "Gutter cleaning",
  "Gutter guard installation",
  "Pressure washing",
  "House washing",
  "Roof washing",
  "Window cleaning",
  "Hedge and shrub trimming",
  "Moving",
  "Junking",
  "Painting",
  "Mobetta Digital",
  "Not sure yet"
];

const TIMINGS = ["As soon as possible", "This week", "Just getting a price"];
const CONTACT_PREFS = ["Call", "Text"];

const PHOTO_TYPES = {
  "image/jpeg": { mime: "image/jpeg", ext: "jpg" },
  "image/jpg": { mime: "image/jpeg", ext: "jpg" },
  "image/png": { mime: "image/png", ext: "png" },
  "image/webp": { mime: "image/webp", ext: "webp" },
  "image/heic": { mime: "image/heic", ext: "heic" },
  "image/heif": { mime: "image/heif", ext: "heif" }
};

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MAX_BODY_BYTES = 22 * 1024 * 1024;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const SAFE_MESSAGES = new Set([
  "Invalid request.",
  "Enter your name.",
  "Enter a valid phone number.",
  "Enter a valid email address or leave it blank.",
  "Enter your address or neighborhood.",
  "Address or neighborhood is too long.",
  "Choose call or text.",
  "Details are too long (4000 characters max).",
  "Choose a valid timing.",
  "Choose services from the list.",
  "Too many requests. Please call or text 816-955-1803."
]);

const GENERIC_ERROR = "We could not send your request. Please call or text 816-955-1803.";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function badRequest(error, field) {
  const body = { ok: false, error };
  if (field) body.field = field;
  return json(body, 400);
}

// Trim, normalize newlines, strip control characters. Returns "" for non-strings.
// Values longer than maxLength are returned at maxLength + 1 so callers can
// tell that the input was too long.
function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  const text = value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
  return text.length > maxLength ? text.slice(0, maxLength + 1) : text;
}

function oneLine(value, maxLength) {
  return String(value || "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function supabaseUrl(env) {
  return String((env && env.SUPABASE_URL) || SUPABASE_URL).replace(/\/+$/, "");
}

async function supabaseRpc(env, fnName, body) {
  const res = await fetch(`${supabaseUrl(env)}/rest/v1/rpc/${fnName}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
  const raw = await res.text();
  let data = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch (_) {
      data = null;
    }
  }
  if (!res.ok) {
    const message = data && typeof data.message === "string" ? data.message : "";
    const err = new Error(message || `Supabase request failed (${res.status})`);
    err.status = res.status;
    err.safe = SAFE_MESSAGES.has(message);
    throw err;
  }
  return data;
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function toBase64(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function formatCentral(date) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      dateStyle: "medium",
      timeStyle: "short"
    }).format(date);
  } catch (_) {
    return date.toISOString();
  }
}

function buildSubject(lead) {
  let subject = "New estimate request: " + oneLine(lead.name, 80);
  if (lead.services.length) {
    const services = oneLine(lead.services.join(", "), 90);
    subject += " — " + services;
  }
  return subject.slice(0, 180);
}

function buildEmailText(lead, leadId, photoNote) {
  return [
    "New estimate request from joemobetta.com",
    "",
    "Name: " + lead.name,
    "Phone: " + lead.phone,
    "Email: " + (lead.email || "Not provided"),
    "Address or neighborhood: " + (lead.location || "Not provided"),
    "Services: " + (lead.services.length ? lead.services.join(", ") : "Not specified"),
    "Timing: " + (lead.timing || "Not specified"),
    "",
    "Details:",
    lead.details || "(No extra details)",
    "",
    "Photo: " + photoNote,
    "Submitted: " + formatCentral(new Date()),
    "",
    "All leads: " + ADMIN_URL + " (Leads tab)",
    "Lead ID: " + leadId
  ].join("\n");
}

function emailAccepted(data) {
  if (!data || data.success !== true) return false;
  const result = data.result || {};
  const accepted = [].concat(result.delivered || [], result.queued || []);
  return accepted.length > 0;
}

function describeEmailError(status, data) {
  const first = data && Array.isArray(data.errors) && data.errors.length ? data.errors[0] : null;
  if (first && first.message) return `Cloudflare Email Service ${status}: ${oneLine(first.message, 200)}`;
  return `Cloudflare Email Service responded with HTTP ${status}`;
}

async function markNotify(env, leadId, submitToken, status, errorText) {
  try {
    await supabaseRpc(env, "jm_set_lead_notify", {
      p_lead_id: leadId,
      p_token: submitToken,
      p_status: status,
      p_error: errorText ? String(errorText).slice(0, 500) : null
    });
  } catch (err) {
    console.error("lead notify state update failed", leadId, err && err.message);
  }
}

async function notifyJoseph(env, lead, leadId, submitToken, photo) {
  const cfToken = String((env && env.CF_EMAIL_TOKEN) || "").trim();
  if (!cfToken) {
    await markNotify(env, leadId, submitToken, "not_configured", "CF_EMAIL_TOKEN is not set");
    return;
  }

  const accountId = String((env && env.CF_ACCOUNT_ID) || DEFAULT_ACCOUNT_ID).trim();
  const to = String((env && env.LEAD_TO_EMAIL) || DEFAULT_TO_EMAIL).trim();
  const from = String((env && env.LEAD_FROM_EMAIL) || DEFAULT_FROM_EMAIL).trim();
  const photoNote = photo ? `Attached (${oneLine(photo.name, 120) || "photo"})` : "None";

  const basePayload = {
    from: { address: from, name: "JoeGetta MoBetta requests" },
    to,
    subject: buildSubject(lead),
    text: buildEmailText(lead, leadId, photoNote)
  };
  if (lead.email) basePayload.reply_to = lead.email;

  const send = async (payload) => {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/email/sending/send`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfToken}`
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000)
      }
    );
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }
    return { res, data };
  };

  let status = "failed";
  let errorText = "";
  try {
    let payload = basePayload;
    if (photo && photo.bytes && photo.bytes.byteLength > 0 && photo.bytes.byteLength <= MAX_ATTACHMENT_BYTES) {
      payload = Object.assign({}, basePayload, {
        attachments: [
          {
            content: toBase64(photo.bytes),
            filename: photo.name || `photo.${photo.ext}`,
            type: photo.mime,
            disposition: "attachment"
          }
        ]
      });
    }

    let out = await send(payload);
    if (payload.attachments && (!out.res.ok || !emailAccepted(out.data))) {
      // Retry once without the photo so the alert still goes out.
      out = await send(basePayload);
    }

    if (out.res.ok && emailAccepted(out.data)) {
      status = "sent";
    } else {
      errorText = describeEmailError(out.res.status, out.data);
    }
  } catch (err) {
    errorText = oneLine(err && err.message ? err.message : err, 300) || "Email request failed";
  }

  if (status !== "sent") {
    console.error("lead email notification failed", leadId, errorText);
  }
  await markNotify(env, leadId, submitToken, status, errorText);
}

async function uploadPhoto(env, leadId, submitToken, photoFile) {
  const fileType = String(photoFile.type || "").toLowerCase();
  const kind = PHOTO_TYPES[fileType];
  if (!kind) return { status: "invalid" };
  if (photoFile.size > MAX_PHOTO_BYTES) return { status: "too_large" };
  if (photoFile.size === 0) return { status: "none" };

  const bytes = await photoFile.arrayBuffer();
  const random = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const objectPath = `leads/${leadId}/${random}.${kind.ext}`;

  let uploaded = false;
  try {
    const up = await fetch(`${supabaseUrl(env)}/storage/v1/object/${LEADS_BUCKET}/${objectPath}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": kind.mime,
        "cache-control": "3600",
        "x-upsert": "false"
      },
      body: bytes
    });
    uploaded = up.ok;
    if (!uploaded) {
      console.error("lead photo upload failed", leadId, up.status);
    }
  } catch (err) {
    console.error("lead photo upload error", leadId, err && err.message);
  }

  if (!uploaded) return { status: "failed" };

  const baseName = oneLine(String(photoFile.name || "").split(/[\\/]/).pop(), 120) || `photo.${kind.ext}`;
  try {
    await supabaseRpc(env, "jm_attach_lead_photo", {
      p_lead_id: leadId,
      p_token: submitToken,
      p_path: objectPath,
      p_file_name: baseName,
      p_mime_type: kind.mime,
      p_size_bytes: photoFile.size
    });
  } catch (err) {
    console.error("lead photo attach failed", leadId, err && err.message);
    return { status: "failed" };
  }

  return { status: "attached", bytes, name: baseName, mime: kind.mime, ext: kind.ext };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const waitUntil = typeof context.waitUntil === "function" ? context.waitUntil.bind(context) : null;

  try {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return json({ ok: false, error: "That photo is too large. Please choose a photo up to 10 MB." }, 413);
    }

    const contentType = request.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("multipart/form-data")) {
      return badRequest("Invalid request.");
    }

    let form;
    try {
      form = await request.formData();
    } catch (_) {
      return badRequest("Invalid request.");
    }

    // Honeypot and speed trap: bots that fill the hidden field or post within a
    // second get a normal "sent" reply and nothing is stored or emailed.
    const startedAt = Number(form.get("_ts") || 0);
    const honeypot = String(form.get("website") || "").trim();
    if (honeypot !== "" || !Number.isFinite(startedAt) || startedAt <= 0 || Date.now() - startedAt < 1200) {
      return json({ ok: true, id: null, photo: "none", duplicate: false });
    }

    const name = cleanText(form.get("name"), 120);
    const phone = cleanText(form.get("phone"), 30);
    const email = cleanText(form.get("email"), 254).toLowerCase();
    const location = cleanText(form.get("location"), 200);
    const details = cleanText(form.get("details"), 4000);
    const timing = cleanText(form.get("timing"), 40);
    const contactPref = cleanText(form.get("contact_pref"), 20) || "Call";

    if (!name || name.length > 120) return badRequest("Enter your name.", "name");
    const phoneDigits = phone.replace(/\D/g, "");
    if (!/^[0-9+(). \-xX]+$/.test(phone) || phone.length > 30 || phoneDigits.length < 7) {
      return badRequest("Enter a valid phone number.", "phone");
    }
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return badRequest("Enter a valid email address or leave it blank.", "email");
    }
    if (!location) return badRequest("Enter your address or neighborhood.", "location");
    if (location.length > 200) return badRequest("Address or neighborhood is too long.", "location");
    if (details.length > 4000) return badRequest("Details are too long (4000 characters max).", "details");
    if (!CONTACT_PREFS.includes(contactPref)) return badRequest("Choose call or text.", "contact");
    if (timing && !TIMINGS.includes(timing)) return badRequest("Choose a valid timing.", "timing");

    const rawServices = form
      .getAll("services")
      .map((value) => cleanText(value, 60))
      .filter(Boolean);
    if (rawServices.some((value) => !SERVICES.includes(value))) {
      return badRequest("Choose services from the list.", "services");
    }
    const services = Array.from(new Set(rawServices));

    let ipHash = null;
    const ip = request.headers.get("CF-Connecting-IP") || "";
    if (ip) {
      try {
        ipHash = (await sha256Hex("jm-lead:" + ip)).slice(0, 32);
      } catch (_) {
        ipHash = null;
      }
    }

    const lead = {
      name,
      phone,
      email: email || null,
      location: location || null,
      services,
      timing: timing || null,
      details: ("Preferred contact: " + contactPref + (details ? "\n\n" + details : "")).slice(0, 4000),
      source: "request",
      page_url: "https://joemobetta.com/request",
      ip_hash: ipHash,
      user_agent: oneLine(request.headers.get("user-agent") || "", 300) || null
    };

    let saved;
    try {
      saved = await supabaseRpc(env, "jm_submit_lead", { p_lead: lead });
    } catch (err) {
      if (err && err.safe) {
        if (String(err.message).indexOf("Too many requests") === 0) {
          return json({ ok: false, error: err.message }, 429);
        }
        return badRequest(err.message);
      }
      console.error("lead save failed", err && err.message);
      return json({ ok: false, error: GENERIC_ERROR }, 502);
    }

    if (!saved || !saved.id || !saved.token) {
      console.error("lead save returned no id");
      return json({ ok: false, error: GENERIC_ERROR }, 502);
    }

    const leadId = saved.id;
    const submitToken = saved.token;

    if (saved.duplicate) {
      return json({ ok: true, id: leadId, photo: "none", duplicate: true });
    }

    let photo = { status: "none" };
    const photoField = form.get("photo");
    if (photoField && typeof photoField === "object" && typeof photoField.arrayBuffer === "function" && photoField.size > 0) {
      try {
        photo = await uploadPhoto(env, leadId, submitToken, photoField);
      } catch (err) {
        console.error("lead photo error", leadId, err && err.message);
        photo = { status: "failed" };
      }
    }

    // The lead is already saved. Email runs after the visitor gets the reply so
    // the form stays fast; notification failures never lose the lead.
    const notify = notifyJoseph(
      env,
      lead,
      leadId,
      submitToken,
      photo.status === "attached" ? photo : null
    ).catch((err) => console.error("lead notify error", leadId, err && err.message));

    if (waitUntil) {
      waitUntil(notify);
    } else {
      await notify;
    }

    return json({
      ok: true,
      id: leadId,
      photo: photo.status,
      duplicate: false
    });
  } catch (err) {
    console.error("lead endpoint error", err && err.stack ? err.stack : err);
    return json({ ok: false, error: GENERIC_ERROR }, 500);
  }
}

export async function onRequestGet() {
  return new Response(JSON.stringify({ ok: false, error: "Method not allowed." }), {
    status: 405,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      Allow: "POST",
      "Cache-Control": "no-store"
    }
  });
}
