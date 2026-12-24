import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, FlaskConical, Plus, Trash2 } from "lucide-react";
import { apiPost, apiPut } from "@/lib/api";
import type { Brand, BrandInput, DecodeResponse, EncodeResponse, Encoding, LookupTable, Token, TokenType } from "@/lib/types";
import { ENCODING_LABEL, TYPE_LABEL, TYPE_STYLE, errorMessage, formatTanggal } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FormulaPills, SegmentBreakdown } from "@/components/TokenPills";
import { cn } from "@/lib/utils";

interface TableDraft {
  id: string;
  name: string;
  text: string;
}

const DEFAULT_LEN: Record<TokenType, number> = { literal: 1, year: 2, month: 2, day: 2, day_of_year: 3 };

export const EMPTY_BRAND: BrandInput = {
  name: "",
  description: "",
  sample_code: "",
  sample_date: "",
  tokens: [
    { type: "year", value: "", length: 2, position: null, encoding: "plain", table_id: null },
    { type: "month", value: "", length: 2, position: null, encoding: "plain", table_id: null },
    { type: "day", value: "", length: 2, position: null, encoding: "plain", table_id: null },
  ],
  tables: [],
};

function tableToText(t: LookupTable): string {
  return t.entries.map((e) => `${e.value}=${e.code}`).join(", ");
}

function textToEntries(text: string) {
  return text
    .split(/[,\n;]+/)
    .map((p) => p.split("="))
    .filter((p) => p.length === 2 && p[0].trim() && p[1].trim())
    .map(([value, code]) => ({ value: value.trim(), code: code.trim().toUpperCase() }));
}

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: BrandInput;
  brandId: string | null;
}

export default function BrandEditor({ open, onOpenChange, initial, brandId }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl" data-testid="brand-editor-sheet">
        {open && <EditorBody key={brandId ?? initial.name} initial={initial} brandId={brandId} onDone={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function EditorBody({ initial, brandId, onDone }: { initial: BrandInput; brandId: string | null; onDone: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [sampleCode, setSampleCode] = useState(initial.sample_code);
  const [sampleDate, setSampleDate] = useState(initial.sample_date);
  const [tokens, setTokens] = useState<Token[]>(initial.tokens);
  const [tables, setTables] = useState<TableDraft[]>(
    initial.tables.map((t) => ({ id: t.id, name: t.name, text: tableToText(t) })),
  );
  const [testCode, setTestCode] = useState(initial.sample_code);
  const [testDate, setTestDate] = useState(initial.sample_date);
  const [decodeRes, setDecodeRes] = useState<DecodeResponse | null>(null);
  const [encodeRes, setEncodeRes] = useState<EncodeResponse | null>(null);
  const [encodeErr, setEncodeErr] = useState<string>("");

  const formula = () => ({
    tokens,
    tables: tables.map((t) => ({ id: t.id.trim(), name: t.name, entries: textToEntries(t.text) })),
  });
  const payload = (): BrandInput => ({
    name: name.trim(),
    description,
    sample_code: sampleCode.trim().toUpperCase(),
    sample_date: sampleDate,
    ...formula(),
  });

  const save = useMutation({
    mutationFn: () => (brandId ? apiPut<Brand>(`/brands/${brandId}`, payload()) : apiPost<Brand>("/brands", payload())),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brands"] });
      toast.success("Rumus merk disimpan");
      onDone();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const test = useMutation({
    mutationFn: async () => {
      const f = formula();
      const d = testCode.trim() ? await apiPost<DecodeResponse>("/convert/decode", { code: testCode, formula: f }) : null;
      let enc: EncodeResponse | null = null;
      let err = "";
      if (testDate) {
        try {
          enc = await apiPost<EncodeResponse>("/convert/encode", { date: testDate, formula: f });
        } catch (e) {
          err = errorMessage(e);
        }
      }
      return { d, enc, err };
    },
    onSuccess: ({ d, enc, err }) => {
      setDecodeRes(d);
      setEncodeRes(enc);
      setEncodeErr(err);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const updateToken = (i: number, patch: Partial<Token>) =>
    setTokens((ts) => ts.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const move = (i: number, dir: -1 | 1) =>
    setTokens((ts) => {
      const j = i + dir;
      if (j < 0 || j >= ts.length) return ts;
      const c = [...ts];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  const tableIds = tables.map((t) => t.id.trim()).filter(Boolean);

  return (
    <div className="flex flex-col gap-6 p-5">
      <SheetHeader className="p-0">
        <SheetTitle className="font-heading text-2xl">{brandId ? "Edit Rumus Merk" : "Merk Baru"}</SheetTitle>
        <SheetDescription>Susun urutan segmen kode dari kiri ke kanan seperti yang tercetak di filter.</SheetDescription>
      </SheetHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Nama Merk</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Sakura" data-testid="brand-editor-name-input" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Keterangan Format</Label>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} data-testid="brand-editor-description-input" />
        </div>
        <div className="space-y-1.5">
          <Label>Contoh Kode</Label>
          <Input value={sampleCode} onChange={(e) => setSampleCode(e.target.value.toUpperCase())} className="font-mono" data-testid="brand-editor-sample-code-input" />
        </div>
        <div className="space-y-1.5">
          <Label>Tanggal Contoh</Label>
          <Input type="date" value={sampleDate} onChange={(e) => setSampleDate(e.target.value)} data-testid="brand-editor-sample-date-input" />
        </div>
      </div>

      {/* Tokens */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-lg font-semibold">Segmen Kode</h3>
          <FormulaPills tokens={tokens} />
        </div>
        <div className="space-y-2" data-testid="brand-editor-token-list">
          {tokens.map((t, i) => (
            <div key={i} className={cn("rounded-md border-l-4 bg-muted/40 p-3", TYPE_STYLE[t.type].split(" ").find((c) => c.startsWith("border-")))} data-testid={`brand-editor-token-${i}`}>
              <div className="flex flex-wrap items-end gap-2">
                <span className="w-5 pb-2 font-mono text-xs text-muted-foreground">{i + 1}</span>
                <Field label="Jenis">
                  <Select
                    value={t.type}
                    onValueChange={(v: string) => updateToken(i, { type: v as TokenType, length: DEFAULT_LEN[v as TokenType], position: null })}
                  >
                    <SelectTrigger className="w-36" data-testid={`brand-editor-token-type-${i}`}>
                      <SelectValue>{(v) => TYPE_LABEL[v as TokenType]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(TYPE_LABEL) as TokenType[]).map((k) => (
                        <SelectItem key={k} value={k}>{TYPE_LABEL[k]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                {t.type === "literal" ? (
                  <Field label="Teks">
                    <Input value={t.value} onChange={(e) => updateToken(i, { value: e.target.value })} className="w-20 font-mono" data-testid={`brand-editor-token-literal-${i}`} />
                  </Field>
                ) : (
                  <>
                    <Field label="Jml digit">
                      <Input
                        type="number"
                        min={1}
                        max={4}
                        value={t.length}
                        onChange={(e) => updateToken(i, { length: Math.max(1, Math.min(4, Number(e.target.value) || 1)) })}
                        className="w-16"
                        data-testid={`brand-editor-token-length-${i}`}
                      />
                    </Field>
                    <Field label="Bagian">
                      <Select value={String(t.position ?? 0)} onValueChange={(v: string) => updateToken(i, { position: Number(v) || null })}>
                        <SelectTrigger className="w-28" data-testid={`brand-editor-token-position-${i}`}>
                          <SelectValue>{(v) => (Number(v) ? `Digit ke-${v}` : "Semua")}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="0">Semua</SelectItem>
                          {Array.from({ length: t.length }, (_, k) => (
                            <SelectItem key={k} value={String(k + 1)}>Digit ke-{k + 1}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Kode">
                      <Select value={t.encoding} onValueChange={(v: string) => updateToken(i, { encoding: v as Encoding, table_id: v === "plain" ? null : t.table_id ?? tableIds[0] ?? null })}>
                        <SelectTrigger className="w-40" data-testid={`brand-editor-token-encoding-${i}`}>
                          <SelectValue>{(v) => ENCODING_LABEL[v as Encoding]}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(ENCODING_LABEL) as Encoding[]).map((k) => (
                            <SelectItem key={k} value={k}>{ENCODING_LABEL[k]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    {t.encoding !== "plain" && (
                      <Field label="Tabel">
                        <Select value={t.table_id ?? ""} onValueChange={(v: string) => updateToken(i, { table_id: v })}>
                          <SelectTrigger className="w-32" data-testid={`brand-editor-token-table-${i}`}>
                            <SelectValue placeholder="Pilih tabel" />
                          </SelectTrigger>
                          <SelectContent>
                            {tableIds.map((id) => (
                              <SelectItem key={id} value={id}>{id}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                  </>
                )}
                <div className="ml-auto flex gap-1">
                  <Button variant="ghost" size="icon-sm" onClick={() => move(i, -1)} data-testid={`brand-editor-token-up-${i}`}><ArrowUp className="size-4" /></Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => move(i, 1)} data-testid={`brand-editor-token-down-${i}`}><ArrowDown className="size-4" /></Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => setTokens((ts) => ts.filter((_, j) => j !== i))} data-testid={`brand-editor-token-delete-${i}`}><Trash2 className="size-4 text-destructive" /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setTokens((ts) => [...ts, { type: "literal", value: ".", length: 1, position: null, encoding: "plain", table_id: null }])}
          data-testid="brand-editor-add-token-button"
        >
          <Plus className="size-4" /> Tambah Segmen
        </Button>
      </section>

      {/* Tables */}
      <section className="space-y-3" data-testid="brand-editor-lookup-tables-section">
        <div>
          <h3 className="font-heading text-lg font-semibold">Tabel Konversi Karakter</h3>
          <p className="text-xs text-muted-foreground">Tulis pasangan <span className="font-mono">nilai=kode</span>, pisahkan dengan koma. Contoh: <span className="font-mono">1=AA, 2=BB, 3=CC</span></p>
        </div>
        {tables.map((t, i) => (
          <div key={i} className="space-y-2 rounded-md border bg-muted/30 p-3" data-testid={`brand-editor-table-${i}`}>
            <div className="flex gap-2">
              <Input value={t.id} onChange={(e) => setTables((ts) => ts.map((x, j) => (j === i ? { ...x, id: e.target.value } : x)))} placeholder="ID tabel" className="w-36 font-mono" data-testid={`brand-editor-table-id-${i}`} />
              <Input value={t.name} onChange={(e) => setTables((ts) => ts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Nama tabel" data-testid={`brand-editor-table-name-${i}`} />
              <Button variant="ghost" size="icon" onClick={() => setTables((ts) => ts.filter((_, j) => j !== i))} data-testid={`brand-editor-table-delete-${i}`}><Trash2 className="size-4 text-destructive" /></Button>
            </div>
            <Textarea value={t.text} onChange={(e) => setTables((ts) => ts.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} rows={2} className="font-mono text-sm" placeholder="0=A, 1=B, 2=C" data-testid={`brand-editor-table-entries-${i}`} />
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => setTables((ts) => [...ts, { id: `tabel${ts.length + 1}`, name: "", text: "" }])} data-testid="brand-editor-add-table-button">
          <Plus className="size-4" /> Tambah Tabel
        </Button>
      </section>

      {/* Sandbox */}
      <section className="space-y-3 rounded-md border border-primary/30 bg-primary/5 p-4">
        <h3 className="flex items-center gap-2 font-heading text-lg font-semibold"><FlaskConical className="size-4 text-primary" /> Uji Coba Langsung</h3>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Input value={testCode} onChange={(e) => setTestCode(e.target.value.toUpperCase())} placeholder="Kode uji" className="font-mono" data-testid="brand-editor-test-code-input" />
          <Input type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} data-testid="brand-editor-test-date-input" />
          <Button variant="secondary" onClick={() => test.mutate()} disabled={test.isPending} data-testid="brand-editor-test-button">Uji</Button>
        </div>
        <div className="space-y-3 text-sm" data-testid="brand-editor-test-result">
          {decodeRes && (
            decodeRes.matches.length ? (
              <div className="space-y-2">
                <p>Kode → <span className="font-semibold text-emerald-400">{decodeRes.matches[0].dates.map(formatTanggal).join(" / ")}</span></p>
                <SegmentBreakdown segments={decodeRes.matches[0].segments} />
              </div>
            ) : (
              <p className="text-destructive">Kode tidak cocok dengan rumus ini.</p>
            )
          )}
          {encodeRes && <p>Tanggal → <span className="font-mono font-bold text-primary">{encodeRes.code}</span></p>}
          {encodeErr && <p className="text-destructive">{encodeErr}</p>}
        </div>
      </section>

      <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-popover py-3">
        <Button variant="ghost" onClick={onDone} data-testid="brand-editor-cancel-button">Batal</Button>
        <Button onClick={() => (name.trim() ? save.mutate() : toast.error("Nama merk wajib diisi"))} disabled={save.isPending} data-testid="brand-editor-save-button">
          {save.isPending ? "Menyimpan..." : "Simpan Rumus"}
        </Button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}
