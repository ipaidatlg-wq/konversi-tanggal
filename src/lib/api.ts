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
export const STORAGE_KEY = "kodafilter_brands_v2";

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
    "id": "preset-ndl",
    "name": "NDL",
    "description": "Format M.DD.YY (rumus terkonfirmasi). Bulan = 1 huruf tabel (0..12 = C,D,E,F,G,H,J,K,M,N,P,R,T). Tanggal & tahun: digit pertama angka biasa, digit kedua huruf tabel. Contoh: tanggal 03 = 0F, tanggal 25 = 2H; M.1M.2F = 18 Agustus 2023.",
    "sample_code": "M.1M.2F",
    "sample_date": "2023-08-18",
    "tables": [
      {
        "id": "ndl",
        "name": "Huruf NDL (0-12)",
        "entries": [
          {
            "value": "0",
            "code": "C"
          },
          {
            "value": "1",
            "code": "D"
          },
          {
            "value": "2",
            "code": "E"
          },
          {
            "value": "3",
            "code": "F"
          },
          {
            "value": "4",
            "code": "G"
          },
          {
            "value": "5",
            "code": "H"
          },
          {
            "value": "6",
            "code": "J"
          },
          {
            "value": "7",
            "code": "K"
          },
          {
            "value": "8",
            "code": "M"
          },
          {
            "value": "9",
            "code": "N"
          },
          {
            "value": "10",
            "code": "P"
          },
          {
            "value": "11",
            "code": "R"
          },
          {
            "value": "12",
            "code": "T"
          }
        ]
      }
    ],
    "tokens": [
      {
        "type": "month",
        "value": "",
        "length": 2,
        "position": null,
        "encoding": "table",
        "table_id": "ndl"
      },
      {
        "type": "literal",
        "value": ".",
        "length": 1,
        "position": null,
        "encoding": "plain",
        "table_id": null
      },
      {
        "type": "day",
        "value": "",
        "length": 2,
        "position": 1,
        "encoding": "plain",
        "table_id": null
      },
      {
        "type": "day",
        "value": "",
        "length": 2,
        "position": 2,
        "encoding": "per_digit",
        "table_id": "ndl"
      },
      {
        "type": "literal",
        "value": ".",
        "length": 1,
        "position": null,
        "encoding": "plain",
        "table_id": null
      },
      {
        "type": "year",
        "value": "",
        "length": 2,
        "position": 1,
        "encoding": "plain",
        "table_id": null
      },
      {
        "type": "year",
        "value": "",
        "length": 2,
        "position": 2,
        "encoding": "per_digit",
        "table_id": "ndl"
      }
    ],
    "created_at": "2025-01-01T00:00:00Z",
    "updated_at": "2025-01-01T00:00:00Z"
  },
  {
    "id": "preset-weichai",
    "name": "Weichai",
    "description": "Format YYMMDD — digit tahun & tanggal pakai tabel 0-9 = A-J, bulan pakai tabel AA=Jan, BB=Feb, ... LL=Des.",
    "sample_code": "CDBBAE",
    "sample_date": "2023-02-04",
    "tables": [
      {
        "id": "digit_aj",
        "name": "Digit A-J",
        "entries": [
          {
            "value": "0",
            "code": "A"
          },
          {
            "value": "1",
            "code": "B"
          },
          {
            "value": "2",
            "code": "C"
          },
          {
            "value": "3",
            "code": "D"
          },
          {
            "value": "4",
            "code": "E"
          },
          {
            "value": "5",
            "code": "F"
          },
          {
            "value": "6",
            "code": "G"
          },
          {
            "value": "7",
            "code": "H"
          },
          {
            "value": "8",
            "code": "I"
          },
          {
            "value": "9",
            "code": "J"
          }
        ]
      },
      {
        "id": "bulan_weichai",
        "name": "Bulan AA-LL",
        "entries": [
          {
            "value": "1",
            "code": "AA"
          },
          {
            "value": "2",
            "code": "BB"
          },
          {
            "value": "3",
            "code": "CC"
          },
          {
            "value": "4",
            "code": "DD"
          },
          {
            "value": "5",
            "code": "EE"
          },
          {
            "value": "6",
            "code": "FF"
          },
          {
            "value": "7",
            "code": "GG"
          },
          {
            "value": "8",
            "code": "HH"
          },
          {
            "value": "9",
            "code": "II"
          },
          {
            "value": "10",
            "code": "JJ"
          },
          {
            "value": "11",
            "code": "KK"
          },
          {
            "value": "12",
            "code": "LL"
          }
        ]
      }
    ],
    "tokens": [
      {
        "type": "year",
        "value": "",
        "length": 2,
        "position": null,
        "encoding": "per_digit",
        "table_id": "digit_aj"
      },
      {
        "type": "month",
        "value": "",
        "length": 2,
        "position": null,
        "encoding": "table",
        "table_id": "bulan_weichai"
      },
      {
        "type": "day",
        "value": "",
        "length": 2,
        "position": null,
        "encoding": "per_digit",
        "table_id": "digit_aj"
      }
    ],
    "created_at": "2025-01-01T00:00:00Z",
    "updated_at": "2025-01-01T00:00:00Z"
  },
  {
    "name": "Sakura",
    "description": "",
    "sample_code": "15 UOS",
    "sample_date": "2026-12-15",
    "tokens": [
      {
        "type": "day",
        "value": "",
        "length": 2,
        "position": null,
        "encoding": "plain",
        "table_id": null
      },
      {
        "type": "literal",
        "value": " ",
        "length": 1,
        "position": null,
        "encoding": "plain",
        "table_id": null
      },
      {
        "type": "month",
        "value": "",
        "length": 2,
        "position": null,
        "encoding": "table",
        "table_id": "sakura"
      },
      {
        "type": "year",
        "value": "",
        "length": 2,
        "position": null,
        "encoding": "per_digit",
        "table_id": "sakura"
      }
    ],
    "tables": [
      {
        "id": "sakura",
        "name": "mobilsedanku",
        "entries": [
          {
            "value": "1",
            "code": "M"
          },
          {
            "value": "2",
            "code": "O"
          },
          {
            "value": "3",
            "code": "B"
          },
          {
            "value": "4",
            "code": "I"
          },
          {
            "value": "5",
            "code": "L"
          },
          {
            "value": "6",
            "code": "S"
          },
          {
            "value": "7",
            "code": "E"
          },
          {
            "value": "8",
            "code": "D"
          },
          {
            "value": "9",
            "code": "A"
          },
          {
            "value": "10",
            "code": "N"
          },
          {
            "value": "11",
            "code": "K"
          },
          {
            "value": "12",
            "code": "U"
          }
        ]
      }
    ],
    "id": "e4416fb3-f4f7-4663-ad77-2eea011dcf8f",
    "created_at": "2026-12-24T10:01:30.697Z",
    "updated_at": "2026-12-24T10:01:30.697Z"
  }
];
// =========================================================================
// BATAS AKHIR TEMPEL (JANGAN HAPUS KODE DI BAWAH GARIS INI)
// =========================================================================
