// Mirrors backend/models/brand.py — keep in sync by hand.
export type TokenType = "literal" | "year" | "month" | "day" | "day_of_year";
export type Encoding = "plain" | "table" | "per_digit";

export interface Token {
  type: TokenType;
  value: string;
  length: number;
  position: number | null;
  encoding: Encoding;
  table_id: string | null;
}

export interface TableEntry {
  value: string;
  code: string;
}

export interface LookupTable {
  id: string;
  name: string;
  entries: TableEntry[];
}

export interface Formula {
  tokens: Token[];
  tables: LookupTable[];
}

export interface BrandInput extends Formula {
  name: string;
  description: string;
  sample_code: string;
  sample_date: string;
}

export interface Brand extends BrandInput {
  id: string;
  created_at: string;
  updated_at: string;
}

export interface Segment {
  text: string;
  type: TokenType;
  token_index: number;
}

export interface DecodeMatch {
  brand_id: string | null;
  brand_name: string;
  dates: string[];
  segments: Segment[];
}

export interface DecodeResponse {
  code: string;
  matches: DecodeMatch[];
}

export interface EncodeResponse {
  date: string;
  code: string;
  segments: Segment[];
}

export interface Example {
  code: string;
  date: string;
}

export interface ExampleCheck {
  code: string;
  date: string;
  decoded_dates: string[];
  encoded_code: string;
  decode_ok: boolean;
  encode_ok: boolean;
}

export interface GuessResponse {
  brand: BrandInput;
  explanation: string;
  checks: ExampleCheck[];
  score: number;
}

export interface EncodeAllItem {
  brand_id: string;
  brand_name: string;
  code: string;
  segments: Segment[];
  error: string;
}

export interface EncodeAllResponse {
  date: string;
  results: EncodeAllItem[];
}

export interface Me {
  user_id: string;
  email: string;
  name: string;
  role: string;
}

export interface UserRow {
  user_id: string;
  email: string;
  name: string;
  role: string;
}

export interface UsersResponse {
  roles: string[];
  users: UserRow[];
}

export interface ReadCodeResponse {
  code: string;
  found: boolean;
  note: string;
}

export const TYPE_LABEL: Record<TokenType, string> = {
  literal: "Pemisah",
  year: "Tahun",
  month: "Bulan",
  day: "Tanggal",
  day_of_year: "Hari ke- (Julian)",
};

export const ENCODING_LABEL: Record<Encoding, string> = {
  plain: "Angka biasa",
  table: "Tabel (nilai utuh)",
  per_digit: "Tabel per digit",
};

export const TYPE_STYLE: Record<TokenType, string> = {
  year: "bg-blue-950 text-blue-300 border-blue-800",
  month: "bg-emerald-950 text-emerald-300 border-emerald-800",
  day: "bg-amber-950 text-amber-200 border-amber-800",
  day_of_year: "bg-violet-950 text-violet-300 border-violet-800",
  literal: "bg-slate-800 text-slate-300 border-slate-600",
};

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function formatTanggal(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${String(d).padStart(2, "0")} ${BULAN[m - 1]} ${y}`;
}

export function errorMessage(err: unknown): string {
  const body = (err as { body?: { detail?: unknown } })?.body;
  if (body && typeof body.detail === "string") return body.detail;
  return "Terjadi kesalahan. Coba lagi.";
}

export function tokenSummary(t: Token): string {
  if (t.type === "literal") return `"${t.value}"`;
  const letter = { year: "Y", month: "M", day: "D", day_of_year: "J" }[t.type];
  return t.position ? `${letter}${t.position}/${t.length}` : letter.repeat(t.length);
}
