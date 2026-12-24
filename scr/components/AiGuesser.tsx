import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Plus, Sparkles, Trash2, X } from "lucide-react";
import { apiPost } from "@/lib/api";
import type { Example, GuessResponse } from "@/lib/types";
import { errorMessage, formatTanggal } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormulaPills } from "@/components/TokenPills";
import BrandEditor from "@/components/BrandEditor";
import { cn } from "@/lib/utils";

export default function AiGuesser() {
  const [pairs, setPairs] = useState<Example[]>([{ code: "", date: "" }, { code: "", date: "" }]);
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState<GuessResponse | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const guess = useMutation({
    mutationFn: (examples: Example[]) => apiPost<GuessResponse>("/ai/guess", { examples, notes }),
    onSuccess: setResult,
    onError: (e) => toast.error(errorMessage(e)),
  });

  function analyze() {
    const examples = pairs.filter((p) => p.code.trim() && p.date);
    if (examples.length === 0) {
      toast.error("Isi minimal satu pasangan kode dan tanggal");
      return;
    }
    setResult(null);
    guess.mutate(examples);
  }

  const update = (i: number, patch: Partial<Example>) => setPairs((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section className="space-y-4 rounded-lg border bg-card p-5 sm:p-6">
        <div>
          <h2 className="font-heading text-2xl font-bold">Tebak Rumus dengan AI</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Masukkan 2–5 contoh kode produksi beserta tanggal aslinya. Semakin banyak contoh dengan bulan/tanggal berbeda, semakin akurat.
          </p>
        </div>
        <div className="space-y-2">
          {pairs.map((p, i) => (
            <div key={i} className="flex gap-2" data-testid="ai-guesser-pair-row">
              <Input value={p.code} onChange={(e) => update(i, { code: e.target.value.toUpperCase() })} placeholder="Kode" className="font-mono" data-testid={`ai-guesser-input-code-${i}`} />
              <Input type="date" value={p.date} onChange={(e) => update(i, { date: e.target.value })} className="w-44" data-testid={`ai-guesser-input-date-${i}`} />
              <Button variant="ghost" size="icon" onClick={() => setPairs((ps) => ps.filter((_, j) => j !== i))} disabled={pairs.length === 1} data-testid={`ai-guesser-remove-pair-${i}`}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          {pairs.length < 8 && (
            <Button variant="outline" size="sm" onClick={() => setPairs((ps) => [...ps, { code: "", date: "" }])} data-testid="ai-guesser-add-pair-button">
              <Plus className="size-4" /> Tambah Contoh
            </Button>
          )}
        </div>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Catatan (opsional), mis. 'Huruf pertama adalah bulan', 'tabel 0-9 = A-J'"
          data-testid="ai-guesser-notes-textarea"
        />
        <Button onClick={analyze} disabled={guess.isPending} className="h-11 w-full" data-testid="ai-guesser-analyze-button">
          <Sparkles className="size-4" /> {guess.isPending ? "AI sedang menganalisis..." : "Analisis Pola"}
        </Button>
      </section>

      <section className="relative min-h-[320px] overflow-hidden rounded-lg border bg-card/60 p-5 backdrop-blur sm:p-6">
        {guess.isPending && (
          <div className="flex h-64 flex-col items-center justify-center gap-3 text-muted-foreground" data-testid="ai-guesser-loading-indicator">
            <div className="h-0.5 w-48 overflow-hidden bg-primary/20"><div className="h-full w-1/2 animate-scan bg-primary" /></div>
            <p className="text-sm">Menganalisis pola kode... (bisa sampai 30 detik)</p>
          </div>
        )}
        {!guess.isPending && !result && (
          <div className="flex h-64 flex-col items-center justify-center gap-3 text-center text-muted-foreground">
            <Sparkles className="size-10 opacity-40" />
            <p className="max-w-xs text-sm">Hasil rumus dari AI akan tampil di sini, lengkap dengan uji terhadap contoh Anda.</p>
          </div>
        )}
        {!guess.isPending && result && (
          <div className="animate-rise space-y-5" data-testid="ai-guesser-result-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-widest text-muted-foreground">Rumus usulan</p>
                <h3 className="font-heading text-2xl font-bold">{result.brand.name}</h3>
              </div>
              <div
                className={cn("rounded-md px-3 py-1.5 text-center font-heading text-2xl font-bold", result.score === 100 ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400")}
                data-testid="ai-guesser-score"
              >
                {result.score}%
                <p className="text-[10px] font-normal uppercase tracking-widest">cocok</p>
              </div>
            </div>
            <div data-testid="ai-guesser-formula-preview" className="space-y-2">
              <FormulaPills tokens={result.brand.tokens} />
              <p className="text-sm text-muted-foreground">{result.brand.description}</p>
              {result.explanation && <p className="text-sm leading-relaxed">{result.explanation}</p>}
            </div>
            <div className="space-y-1.5">
              {result.checks.map((c, i) => (
                <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded border bg-background/50 px-3 py-2 text-sm" data-testid="ai-guesser-check-row">
                  {c.decode_ok && c.encode_ok ? <Check className="size-4 text-emerald-400" /> : <X className="size-4 text-destructive" />}
                  <span className="font-mono font-bold">{c.code}</span>
                  <span className="text-muted-foreground">→ {c.decoded_dates.length ? c.decoded_dates.map(formatTanggal).join(" / ") : "tidak terbaca"}</span>
                  <span className="ml-auto text-xs text-muted-foreground">harapan {formatTanggal(c.date)} · kode ulang {c.encoded_code || "—"}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setEditorOpen(true)} data-testid="ai-guesser-save-as-brand-button">Simpan sebagai Merk Baru</Button>
              <Button variant="outline" onClick={analyze} data-testid="ai-guesser-retry-button">Coba Lagi</Button>
            </div>
          </div>
        )}
      </section>

      {result && <BrandEditor open={editorOpen} onOpenChange={setEditorOpen} initial={result.brand} brandId={null} />}
    </div>
  );
}
