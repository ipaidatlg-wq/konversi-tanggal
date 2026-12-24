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
