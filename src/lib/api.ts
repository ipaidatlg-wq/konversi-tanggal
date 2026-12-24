import type {
  Brand,
  BrandInput,
  DecodeMatch,
  DecodeResponse,
  EncodeAllItem,
  EncodeAllResponse,
  EncodeResponse,
  Formula,
  Me,
  Segment,
  Token,
  UsersResponse,
} from "./types";

// =========================================================================
// 1. NAIKKAN ANGKA VERSI INI (misal: v1 -> v2 -> v3) SETIAP UPDATE RUMUS
// =========================================================================
export const STORAGE_KEY = "kodafilter_brands_v1";

const MAX_SOLUTIONS = 20;

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, body: unknown) {
    super(`request failed with ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export type TokenGetter = () => Promise<string | null | undefined>;
export function setAuthTokenGetter(_getter: TokenGetter | null): void {}

const LETTERS_NDL = ["C", "D", "E", "F", "G", "H", "J", "K", "M", "N", "P", "R", "T"];
const MONTHS_WEICHAI = ["AA", "BB", "CC", "DD", "EE", "FF", "GG", "HH", "II", "JJ", "KK", "LL"];

// =========================================================================
// 2. MULAI TEMPEL HASIL "SALIN KODE RUMUS" DI BAWAH GARIS INI
// =========================================================================
const DEFAULT_BRANDS: Brand[] = [
  {
    id: "preset-ndl",
    name: "NDL",
    description:
      "Format M.DD.YY (rumus terkonfirmasi). Bulan = 1 huruf tabel (0..12 = C,D,E,F,G,H,J,K,M,N,P,R,T). Tanggal & tahun: digit pertama angka biasa, digit kedua huruf tabel. Contoh: tanggal 03 = 0F, tanggal 25 = 2H; M.1M.2F = 18 Agustus 2023.",
    sample_code: "M.1M.2F",
    sample_date: "2023-08-18",
    tables: [
      {
        id: "ndl",
        name: "Huruf NDL (0-12)",
        entries: LETTERS_NDL.map((c, i) => ({ value: String(i), code: c })),
      },
    ],
    tokens: [
      { type: "month", value: "", length: 2, position: null, encoding: "table", table_id: "ndl" },
      { type: "literal", value: ".", length: 1, position: null, encoding: "plain", table_id: null },
      { type: "day", value: "", length: 2, position: 1, encoding: "plain", table_id: null },
      { type: "day", value: "", length: 2, position: 2, encoding: "per_digit", table_id: "ndl" },
      { type: "literal", value: ".", length: 1, position: null, encoding: "plain", table_id: null },
      { type: "year", value: "", length: 2, position: 1, encoding: "plain", table_id: null },
      { type: "year", value: "", length: 2, position: 2, encoding: "per_digit", table_id: "ndl" },
    ],
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2025-01-01T00:00:00Z",
  },
  {
    id: "preset-weichai",
    name: "Weichai",
    description:
      "Format YYMMDD — digit tahun & tanggal pakai tabel 0-9 = A-J, bulan pakai tabel AA=Jan, BB=Feb, ... LL=Des.",
    sample_code: "CDBBAE",
    sample_date: "2023-02-04",
    tables: [
      {
        id: "digit_aj",
        name: "Digit A-J",
        entries: Array.from({ length: 10 }, (_, i) => ({
          value: String(i),
          code: String.fromCharCode(65 + i),
        })),
      },
      {
        id: "bulan_weichai",
        name: "Bulan AA-LL",
        entries: MONTHS_WEICHAI.map((c, i) => ({ value: String(i + 1), code: c })),
      },
    ],
    tokens: [
      { type: "year", value: "", length: 2, position: null, encoding: "per_digit", table_id: "digit_aj" },
      { type: "month", value: "", length: 2, position: null, encoding: "table", table_id: "bulan_weichai" },
      { type: "day", value: "", length: 2, position: null, encoding: "per_digit", table_id: "digit_aj" },
    ],
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2025-01-01T00:00:00Z",
  },
];
// =========================================================================
// BATAS AKHIR TEMPEL (JANGAN HAPUS KODE DI BAWAH GARIS INI)
// =========================================================================

function loadBrands(): Brand[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  saveBrands(DEFAULT_BRANDS);
  return [...DEFAULT_BRANDS];
}

function saveBrands(brands: Brand[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(brands));
  } catch {}
}

function normValue(v: string): string {
  const s = v.trim();
  return /^\d+$/.test(s) ? String(parseInt(s, 10)) : s;
}

function buildTables(formula: Formula): Record<string, Array<[string, string]>> {
  const out: Record<string, Array<[string, string]>> = {};
  for (const t of formula.tables || []) {
    const rows: Array<[string, string]> = [];
    for (const e of t.entries || []) {
      if (e.code?.trim() && e.value?.trim()) {
        rows.push([normValue(e.value), e.code.trim().toUpperCase()]);
      }
    }
    rows.sort((a, b) => b[1].length - a[1].length);
    out[t.id] = rows;
  }
  return out;
}

function fieldLen(tok: Token): number {
  return Math.max(1, tok.length || 1);
}

function getOptions(
  tok: Token,
  code: string,
  i: number,
  tables: Record<string, Array<[string, string]>>
): Array<[number, Record<number, string>, string]> {
  const L = fieldLen(tok);
  const positions = tok.position ? [tok.position] : Array.from({ length: L }, (_, idx) => idx + 1);
  const res: Array<[number, Record<number, string>, string]> = [];

  if (tok.encoding === "plain") {
    const n = positions.length;
    const chunk = code.slice(i, i + n);
    if (chunk.length === n && /^\d+$/.test(chunk)) {
      const assign: Record<number, string> = {};
      positions.forEach((p, idx) => {
        assign[p] = chunk[idx];
      });
      res.push([i + n, assign, chunk]);
    }
    return res;
  }

  const rows = tables[tok.table_id || ""] || [];
  if (rows.length === 0) return res;

  if (tok.encoding === "table" && !tok.position) {
    for (const [value, c] of rows) {
      if (code.startsWith(c, i) && /^\d+$/.test(value)) {
        let s: string | null = value.padStart(L, "0");
        if (s.length > L) {
          s = tok.type === "year" ? s.slice(-L) : null;
          if (s === null) {
            res.push([i + c.length, { 0: value }, c]);
            continue;
          }
        }
        const assign: Record<number, string> = {};
        positions.forEach((p, idx) => {
          assign[p] = s![idx];
        });
        res.push([i + c.length, assign, c]);
      }
    }
    return res;
  }

  let partial: Array<[number, Record<number, string>, string]> = [[i, {}, ""]];
  for (const p of positions) {
    const nxt: Array<[number, Record<number, string>, string]> = [];
    for (const [idx, assign, text] of partial) {
      for (const [value, c] of rows) {
        if (value.length === 1 && /^\d$/.test(value) && code.startsWith(c, idx)) {
          nxt.push([idx + c.length, { ...assign, [p]: value }, text + c]);
        }
      }
    }
    partial = nxt;
  }
  return partial;
}

function resolveYear(digits: string, length: number, todayYear: number): number {
  const num = parseInt(digits, 10);
  if (length >= 4) return num;
  const base = Math.pow(10, length);
  let y = Math.floor(todayYear / base) * base + num;
  if (y > todayYear + 1) y -= base;
  return y;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

function buildDateIso(
  fields: Record<string, Record<number, string>>,
  lengths: Record<string, number>,
  todayYear: number
): string | null {
  const vals: Record<string, string> = {};
  for (const [f, assign] of Object.entries(fields)) {
    if (0 in assign) {
      vals[f] = assign[0];
      continue;
    }
    const L = lengths[f];
    let str = "";
    for (let p = 1; p <= L; p++) {
      if (!(p in assign)) return null;
      str += assign[p];
    }
    vals[f] = str;
  }

  if (!("year" in vals)) return null;
  const yearLen = 0 in fields["year"] ? 4 : lengths["year"];
  const year = resolveYear(vals["year"], yearLen, todayYear);

  if ("day_of_year" in vals) {
    const doy = parseInt(vals["day_of_year"], 10);
    if (doy < 1 || doy > 366) return null;
    const d = new Date(Date.UTC(year, 0, 1));
    d.setUTCDate(d.getUTCDate() + (doy - 1));
    if (d.getUTCFullYear() !== year) return null;
    return d.toISOString().slice(0, 10);
  }

  if (!("month" in vals)) return null;
  const month = parseInt(vals["month"], 10);
  const day = "day" in vals ? parseInt(vals["day"], 10) : 1;
  if (!isValidCalendarDate(year, month, day)) return null;

  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function decodeFormula(formula: Formula, rawCode: string): [string[], Segment[]] {
  const code = rawCode.trim().toUpperCase();
  const tables = buildTables(formula);
  const todayYear = new Date().getFullYear();
  const lengths: Record<string, number> = {};

  for (const t of formula.tokens) {
    if (t.type !== "literal") {
      lengths[t.type] = fieldLen(t);
    }
  }

  const results: string[] = [];
  const firstSegments: Segment[] = [];

  function walk(
    ti: number,
    i: number,
    fields: Record<string, Record<number, string>>,
    segs: Segment[]
  ) {
    if (results.length >= MAX_SOLUTIONS) return;
    if (ti === formula.tokens.length) {
      if (i !== code.length) return;
      const iso = buildDateIso(fields, lengths, todayYear);
      if (iso && !results.includes(iso)) {
        results.push(iso);
        if (firstSegments.length === 0) {
          firstSegments.push(...segs);
        }
      }
      return;
    }

    const tok = formula.tokens[ti];
    if (tok.type === "literal") {
      const lit = (tok.value || "").toUpperCase();
      if (code.startsWith(lit, i)) {


        walk(ti + 1, i + lit.length, fields, [
...segs,
{ text: code.slice(i, i + lit.length), type: "literal", token_index: ti },
]);
}
return;
}
for (const [ni, assign, text] of getOptions(tok, code, i, tables)) {
const cur = { ...(fields[tok.type] || {}) };
let conflict = false;
for (const [pStr, v] of Object.entries(assign)) {
const p = Number(pStr);
if (p in cur && cur[p] !== v) {
conflict = true;
break;
}
}
if (conflict) continue;
Object.assign(cur, assign);
walk(
ti + 1,
ni,
{ ...fields, [tok.type]: cur },
[...segs, { text, type: tok.type, token_index: ti }]
);
}
}
walk(0, 0, {}, []);
return [results, firstSegments];
}
function encodeFormula(formula: Formula, isoDate: string): [string, Segment[]] {
const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
if (!match) {
throw new Error("Format tanggal tidak valid (YYYY-MM-DD)");
}
const year = Number(match[1]);
const month = Number(match[2]);
const day = Number(match[3]);
if (!isValidCalendarDate(year, month, day)) {
throw new Error("Format tanggal tidak valid (YYYY-MM-DD)");
}
const startOfYear = Date.UTC(year, 0, 1);
const currentUtc = Date.UTC(year, month - 1, day);
const dayOfYear = Math.floor((currentUtc - startOfYear) / 86400000) + 1;
const rawTables = buildTables(formula);
const tables: Record<string, Record<string, string>> = {};
for (const [k, rows] of Object.entries(rawTables)) {
const map: Record<string, string> = {};
for (const [v, c] of rows) {
map[v] = c;
}
tables[k] = map;
}
const full: Record<string, number> = {
year,
month,
day,
day_of_year: dayOfYear,
};
const segs: Segment[] = [];
formula.tokens.forEach((tok, ti) => {
if (tok.type === "literal") {
segs.push({ text: tok.value || "", type: "literal", token_index: ti });
return;
}
const L = fieldLen(tok);
const num = tok.type === "year" ? full[tok.type] % Math.pow(10, L) : full[tok.type];
const s = String(num).padStart(L, "0");
const digits = tok.position ? s[tok.position - 1] : s;
let text = "";
if (tok.encoding === "plain") {
text = digits;
} else {
const table = tables[tok.table_id || ""];
if (!table) {
throw new Error("Tabel tidak ditemukan");
}
if (tok.encoding === "table" && !tok.position) {
const key = String(parseInt(s, 10));
if (!(key in table)) {
throw new Error("Nilai " + key + " tidak ada di tabel");
}
text = table[key];
} else {
const parts: string[] = [];
for (const ch of digits) {
if (!(ch in table)) {
throw new Error("Digit " + ch + " tidak ada di tabel");
}
parts.push(table[ch]);
}
text = parts.join("");
}
}
segs.push({ text, type: tok.type, token_index: ti });
});
return [segs.map((s) => s.text).join(""), segs];
}
function fail(status: number, detail: string): never {
throw new ApiError(status, { detail });
}
async function localRequest(method: string, path: string, body?: unknown): Promise {
const b = (body || {}) as Record<string, any>;
if (method === "GET" && path === "/brands") {
return loadBrands().sort((a, z) => a.name.localeCompare(z.name)) as T;
}
if (method === "POST" && path === "/brands") {
const input = b as BrandInput;
if (!input.name?.trim()) fail(400, "Nama merk wajib diisi");
const now = new Date().toISOString();
const created: Brand = {
...input,
id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "brand-" + Date.now(),
created_at: now,
updated_at: now,
};
const all = loadBrands();
all.push(created);
saveBrands(all);
return created as T;
}
if (method === "PUT" && path.startsWith("/brands/")) {
const id = path.replace("/brands/", "");
const all = loadBrands();
const idx = all.findIndex((item) => item.id === id);
if (idx === -1) fail(404, "Merk tidak ditemukan");
const updated: Brand = {
...(b as BrandInput),
id,
created_at: all[idx].created_at,
updated_at: new Date().toISOString(),
};
all[idx] = updated;
saveBrands(all);
return updated as T;
}
if (method === "DELETE" && path.startsWith("/brands/")) {
const id = path.replace("/brands/", "");
const all = loadBrands();
const next = all.filter((item) => item.id !== id);
if (next.length === all.length) fail(404, "Merk tidak ditemukan");
saveBrands(next);
return { ok: true } as T;
}
if (method === "POST" && path === "/convert/decode") {
const rawCode = String(b.code || "");
if (!rawCode.trim()) fail(400, "Kode wajib diisi");
let targets: Array<[string | null, string, Formula]> = [];
if (b.formula) {
targets = [[null, "Rumus uji", b.formula as Formula]];
} else if (b.brand_id) {
const found = loadBrands().find((item) => item.id === b.brand_id);
if (!found) fail(404, "Merk tidak ditemukan");
targets = [[found.id, found.name, { tokens: found.tokens, tables: found.tables }]];
} else {
targets = loadBrands().map((item) => [
item.id,
item.name,
{ tokens: item.tokens, tables: item.tables },
]);
}
const matches: DecodeMatch[] = [];
for (const [bid, name, f] of targets) {
const [dates, segments] = decodeFormula(f, rawCode);
if (dates.length > 0) {
matches.push({ brand_id: bid, brand_name: name, dates, segments });
}
}
const res: DecodeResponse = { code: rawCode.trim().toUpperCase(), matches };
return res as T;
}
if (method === "POST" && path === "/convert/encode") {
let formula: Formula | null = null;
if (b.formula) {
formula = b.formula as Formula;
} else if (b.brand_id) {
const found = loadBrands().find((item) => item.id === b.brand_id);
if (!found) fail(404, "Merk tidak ditemukan");
formula = { tokens: found.tokens, tables: found.tables };
} else {
fail(400, "Pilih merk terlebih dahulu");
}
try {
const [code, segments] = encodeFormula(formula, String(b.date || ""));
const res: EncodeResponse = { date: String(b.date), code, segments };
return res as T;
} catch (e: any) {
fail(400, e?.message || "Gagal mengonversi tanggal");
}
}
if (method === "POST" && path === "/convert/encode-all") {
const dateStr = String(b.date || "");
const results: EncodeAllItem[] = [];
for (const brand of loadBrands()) {
try {
const [code, segments] = encodeFormula(
{ tokens: brand.tokens, tables: brand.tables },
dateStr
);
results.push({ brand_id: brand.id, brand_name: brand.name, code, segments, error: "" });
} catch (e: any) {
const msg = e?.message || "Error";
if (msg.startsWith("Format tanggal")) fail(400, msg);
results.push({ brand_id: brand.id, brand_name: brand.name, code: "", segments: [], error: msg });
}
}
const res: EncodeAllResponse = { date: dateStr, results };
return res as T;
}
if (method === "GET" && path === "/me") {
const me: Me = { user_id: "local-admin", email: "admin@kodafilter.local", name: "Admin Lokal", role: "admin" };
return me as T;
}
if (method === "GET" && path === "/users") {
const res: UsersResponse = {
roles: ["admin"],
users: [{ user_id: "local-admin", email: "admin@kodafilter.local", name: "Admin Lokal", role: "admin" }],
};
return res as T;
}
if (path.startsWith("/ai/")) {
fail(503, "Fitur Asisten AI membutuhkan server backend aktif. Anda tetap bisa membuat rumus secara manual di tab Kelola Rumus Merk.");
}
fail(404, "Endpoint " + path + " tidak tersedia di mode mandiri.");
}
export const apiGet = (path: string): Promise => localRequest("GET", path);
export const apiPost = (path: string, body?: unknown): Promise => localRequest("POST", path, body);
export const apiPut = (path: string, body?: unknown): Promise => localRequest("PUT", path, body);
export const apiPatch = (path: string, body?: unknown): Promise => localRequest("PATCH", path, body);
export const apiDelete = (path: string): Promise => localRequest("DELETE", path);
export const apiUpload = (path: string, form: FormData): Promise => localRequest("POST", path, form);
