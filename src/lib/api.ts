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

const STORAGE_KEY = "kodafilter_brands_v1";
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
export function setAuthTokenGetter(_getter: TokenGetter | null): void {
  // Tidak diperlukan di mode mandiri browser
}

// ---------------- Data Bawaan (NDL & Weichai) ----------------

const LETTERS_NDL = ["C", "D", "E", "F", "G", "H", "J", "K", "M", "N", "P", "R", "T"];
const MONTHS_WEICHAI = ["AA", "BB", "CC", "DD", "EE", "FF", "GG", "HH", "II", "JJ", "KK", "LL"];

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

function loadBrands(): Brand[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // abaikan error storage
  }
  saveBrands(DEFAULT_BRANDS);
  return [...DEFAULT_BRANDS];
}

function saveBrands(brands: Brand[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(brands));
  } catch {
    // abaikan error storage
  }
}

// ---------------- Mesin Konversi Kode <-> Tanggal ----------------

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
