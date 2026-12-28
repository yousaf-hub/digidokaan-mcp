// Small client for the DigiDokaan courier API (v1).
// Handles login, token caching and automatic re-login on 401.

const BASE_URL = (process.env.DD_BASE_URL || "https://dev.digidokaan.pk/api/v1/digidokaan").replace(/\/+$/, "");
const PHONE = process.env.DD_PHONE; // 92xxxxxxxxxx
const PASSWORD = process.env.DD_PASSWORD;

let token = null;

function normalizeSellerPhone(p) {
  // DigiDokaan wants 92xxxxxxxxxx for the seller/account number
  let d = String(p || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "92" + d.slice(1);
  return d;
}

export function normalizeBuyerPhone(p) {
  // Booking API expects +92xxxxxxxxxx for the buyer
  let d = String(p || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "92" + d.slice(1);
  if (!d.startsWith("92")) d = "92" + d;
  return "+" + d;
}

export const sellerPhone = () => normalizeSellerPhone(PHONE);

async function raw(path, { method = "POST", body, auth = true } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}/${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { code: res.status, raw: text.slice(0, 2000) };
  }
  return { status: res.status, json };
}

async function login() {
  if (!PHONE || !PASSWORD) throw new Error("DD_PHONE and DD_PASSWORD env vars are not set");
  const { json } = await raw("auth/login", {
    body: { phone: sellerPhone(), password: PASSWORD },
    auth: false,
  });
  if (!json.token) throw new Error(`DigiDokaan login failed: ${JSON.stringify(json)}`);
  token = json.token;
}

async function refresh() {
  try {
    const { json } = await raw("auth/refresh_token");
    if (json.token) {
      token = json.token;
      return;
    }
  } catch {}
  await login();
}

const isUnauth = (r) =>
  r.status === 401 || r.json?.code === 401 || /unauthenticated/i.test(r.json?.message || "");

// Call an endpoint with a valid token; on 401 refresh/re-login once and retry.
export async function call(path, opts = {}) {
  if (!token) await login();
  let r = await raw(path, opts);
  if (isUnauth(r)) {
    await refresh();
    r = await raw(path, opts);
  }
  return r.json;
}
