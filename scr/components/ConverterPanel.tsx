import { useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera, Copy, ScanLine, Search, X } from "lucide-react";
import { apiGet, apiPost, apiUpload } from "@/lib/api";
import type { Brand, DecodeResponse, EncodeAllResponse, ReadCodeResponse } from "@/lib/types";
import { errorMessage, formatTanggal } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SegmentBreakdown } from "@/components/TokenPills";

type Mode = "decode" | "encode";

const copyText = (text: string) => {
  navigator.clipboard?.writeText(text).then(
    () => toast.success("Disalin ke clipboard"),
    () => toast.error("Gagal menyalin"),
  );
};

export default function ConverterPanel() {
  const { data: brands = [] } = useQuery({ queryKey: ["brands"], queryFn: () => apiGet<Brand[]>("/brands") });
  const [mode, setMode] = useState<Mode>("decode");
  const [code, setCode] = useState("");
  const [date, setDate] = useState("");
  const [decoded, setDecoded] = useState<DecodeResponse | null>(null);
  const [encoded, setEncoded] = useState<EncodeAllResponse | null>(null);
  const [photo, setPhoto] = useState<{ url: string; read: ReadCodeResponse | null } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Code -> date always checks every brand: the brand is recognised from the code pattern.
  const decodeMut = useMutation({
    mutationFn: (c: string) => apiPost<DecodeResponse>("/convert/decode", { code: c, brand_id: null }),
    onSuccess: setDecoded,
    onError: (e) => toast.error(errorMessage(e)),
  });
  const encodeMut = useMutation({
    mutationFn: () => apiPost<EncodeAllResponse>("/convert/encode-all", { date }),
    onSuccess: setEncoded,
    onError: (e) => {
      setEncoded(null);
      toast.error(errorMessage(e));
    },
  });
  const readMut = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("image", file);
      return apiUpload<ReadCodeResponse>("/ai/read-code", form);
    },
    onSuccess: (res) => {
      setPhoto((p) => (p ? { ...p, read: res } : p));
      if (!res.found || !res.code) {
        toast.error("Kode tidak terbaca. Ambil foto lebih dekat, tajam, dan dengan cahaya cukup.");
        return;
      }
      setCode(res.code);
      decodeMut.mutate(res.code);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  function run() {
    if (mode === "decode") {
      if (!code.trim()) return toast.error("Isi kode produksi terlebih dahulu");
      decodeMut.mutate(code);
    } else {
      if (!date) return toast.error("Pilih tanggal terlebih dahulu");
      encodeMut.mutate();
    }
  }

  function trySample(b: Brand) {
    setMode("decode");
    setCode(b.sample_code);
    decodeMut.mutate(b.sample_code);
  }

  function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (photo) URL.revokeObjectURL(photo.url);
    setMode("decode");
    setDecoded(null);
    setPhoto({ url: URL.createObjectURL(file), read: null });
    readMut.mutate(file);
  }

  const pending = decodeMut.isPending || encodeMut.isPending || readMut.isPending;
  const okResults = encoded?.results.filter((r) => r.code) ?? [];
  const failResults = encoded?.results.filter((r) => !r.code) ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Input panel */}
      <section className="rounded-lg border bg-card p-5 sm:p-6">
        <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
          <TabsList className="mb-6 w-full">
            <TabsTrigger value="decode" data-testid="converter-mode-code-to-date" className="flex-1">
              Kode → Tanggal
            </TabsTrigger>
            <TabsTrigger value="encode" data-testid="converter-mode-date-to-code" className="flex-1">
              Tanggal → Kode
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="space-y-5">
          {mode === "decode" ? (
            <>
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Kode Produksi</Label>
                <div className="flex gap-2">
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === "Enter" && run()}
                    placeholder="mis. CDBBAE"
                    className="h-14 font-mono text-2xl font-bold tracking-[0.2em]"
                    data-testid="converter-input-code"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileRef.current?.click()}
                    disabled={readMut.isPending}
                    className="h-14 shrink-0 px-4 transition-colors hover:border-primary hover:text-primary"
                    data-testid="converter-photo-button"
                  >
                    <Camera className="size-5" />
                    <span className="hidden sm:inline">Foto Kode</span>
                  </Button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={onPhoto}
                    data-testid="converter-photo-input"
                  />
                </div>
                <p className="text-xs text-muted-foreground">Merk dikenali otomatis dari pola kode.</p>
              </div>
              {photo && (
                <div className="animate-rise flex items-center gap-3 rounded-md border bg-background/60 p-2" data-testid="converter-photo-preview">
                  <img src={photo.url} alt="Foto kode filter" className="size-16 rounded object-cover" />
                  <div className="min-w-0 flex-1 text-sm">
                    {readMut.isPending ? (
                      <p className="text-muted-foreground" data-testid="converter-photo-loading">AI sedang membaca kode...</p>
                    ) : photo.read?.found ? (
                      <>
                        <p className="text-xs uppercase tracking-widest text-muted-foreground">Kode terbaca</p>
                        <p className="font-mono text-lg font-bold text-primary" data-testid="converter-photo-detected-code">{photo.read.code}</p>
                        <p className="text-xs text-muted-foreground">Salah baca? Ubah kode di atas lalu tekan Konversi.</p>
                      </>
                    ) : photo.read ? (
                      <p className="text-destructive" data-testid="converter-photo-error">
                        Kode tidak terbaca. Ambil foto lebih dekat, tajam, dan dengan cahaya cukup.
                      </p>
                    ) : (
                      <p className="text-destructive">Gagal membaca foto. Coba lagi.</p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      URL.revokeObjectURL(photo.url);
                      setPhoto(null);
                    }}
                    data-testid="converter-photo-clear-button"
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Tanggal Produksi</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-14 font-mono text-xl"
                data-testid="converter-input-date"
              />
              <p className="text-xs text-muted-foreground">Kode untuk semua merk akan ditampilkan.</p>
            </div>
          )}

          <Button
            onClick={run}
            disabled={pending}
            className="h-12 w-full text-base font-semibold transition-transform active:scale-[0.98]"
            data-testid="converter-convert-button"
          >
            <Search className="size-4" />
            {pending ? "Memproses..." : "Konversi"}
          </Button>

          {mode === "decode" && brands.some((b) => b.sample_code) && (
            <div className="border-t pt-4">
              <p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">Coba contoh</p>
              <div className="flex flex-wrap gap-2">
                {brands
                  .filter((b) => b.sample_code)
                  .map((b) => (
                    <button
                      key={b.id}
                      onClick={() => trySample(b)}
                      className="rounded border border-dashed px-2.5 py-1 font-mono text-xs transition-colors hover:border-primary hover:text-primary"
                      data-testid={`converter-sample-${b.name}`}
                    >
                      {b.name}: {b.sample_code}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Result panel */}
      <section
        className="relative min-h-[320px] overflow-hidden rounded-lg border bg-card/60 p-5 backdrop-blur sm:p-6"
        data-testid="converter-result-display"
      >
        {pending && (
          <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-primary/20">
            <div className="h-full w-1/2 animate-scan bg-primary" />
          </div>
        )}
        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Hasil Konversi</p>

        {mode === "decode" && decoded && (
          <div className="space-y-4">
            <p className="font-mono text-sm text-muted-foreground">
              Kode <span className="font-bold text-foreground">{decoded.code}</span>
              {decoded.matches.length > 1 && <span className="ml-2 font-sans text-amber-400">cocok dengan {decoded.matches.length} merk</span>}
            </p>
            {decoded.matches.length === 0 ? (
              <div className="rounded border border-destructive/40 bg-destructive/10 p-4 text-sm" data-testid="converter-no-match">
                Kode tidak cocok dengan rumus merk manapun. Periksa kembali kodenya.
              </div>
            ) : (
              <div className="space-y-3" data-testid="converter-all-brands-results-table">
                {decoded.matches.map((m, mi) => (
                  <div key={mi} className="animate-rise rounded-md border bg-background/60 p-4" style={{ animationDelay: `${mi * 60}ms` }}>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="rounded bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground" data-testid="converter-match-brand">
                        {m.brand_name}
                      </span>
                      {m.dates.length > 1 && <span className="text-xs text-amber-400">{m.dates.length} kemungkinan tanggal</span>}
                    </div>
                    {m.dates.map((d) => (
                      <div key={d} className="flex items-center justify-between gap-3">
                        <p className="font-heading text-3xl font-bold tracking-tight sm:text-4xl" data-testid="converter-result-date">
                          {formatTanggal(d)}
                        </p>
                        <Button variant="ghost" size="icon-sm" onClick={() => copyText(formatTanggal(d))} data-testid="converter-copy-result-button">
                          <Copy className="size-4" />
                        </Button>
                      </div>
                    ))}
                    <div className="mt-4">
                      <SegmentBreakdown segments={m.segments} testId="converter-token-breakdown" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {mode === "encode" && encoded && (
          <div className="space-y-3" data-testid="converter-encode-results">
            <p className="text-sm text-muted-foreground">Kode produksi untuk tanggal <span className="font-semibold text-foreground">{formatTanggal(encoded.date)}</span></p>
            {okResults.map((r, i) => (
              <div
                key={r.brand_id}
                className="animate-rise flex flex-col gap-3 rounded-md border bg-background/60 p-4 sm:flex-row sm:items-center"
                style={{ animationDelay: `${i * 50}ms` }}
                data-testid="converter-encode-row"
              >
                <span className="w-24 shrink-0 font-heading text-lg font-bold" data-testid="converter-encode-brand">{r.brand_name}</span>
                <div className="flex flex-1 items-center justify-between gap-3">
                  <p className="font-mono text-3xl font-bold tracking-[0.12em] text-primary" data-testid="converter-result-code">{r.code}</p>
                  <Button variant="ghost" size="icon-sm" onClick={() => copyText(r.code)} data-testid={`converter-copy-code-${r.brand_name}`}>
                    <Copy className="size-4" />
                  </Button>
                </div>
                <div className="sm:hidden"><SegmentBreakdown segments={r.segments} /></div>
              </div>
            ))}
            {failResults.length > 0 && (
              <div className="rounded-md border border-dashed p-3 text-xs text-muted-foreground" data-testid="converter-encode-failures">
                {failResults.map((r) => (
                  <p key={r.brand_id}><span className="font-semibold">{r.brand_name}</span>: {r.error}</p>
                ))}
              </div>
            )}
            {encoded.results.length === 0 && <p className="text-sm text-muted-foreground">Belum ada merk tersimpan.</p>}
          </div>
        )}

        {((mode === "decode" && !decoded) || (mode === "encode" && !encoded)) && (
          <div className="flex h-56 flex-col items-center justify-center gap-3 text-center text-muted-foreground">
            <ScanLine className="size-10 opacity-40" />
            <p className="max-w-xs text-sm">
              {mode === "decode"
                ? "Masukkan atau foto kode produksi di filter. Merk dan tanggal produksinya akan dikenali otomatis."
                : "Pilih tanggal untuk melihat kode produksinya di semua merk."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
