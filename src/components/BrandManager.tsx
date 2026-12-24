import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { apiDelete, apiGet } from "@/lib/api";
import type { Brand, BrandInput } from "@/lib/types";
import { errorMessage, formatTanggal } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormulaPills } from "@/components/TokenPills";
import BrandEditor, { EMPTY_BRAND } from "@/components/BrandEditor";

export default function BrandManager() {
  const qc = useQueryClient();
  const { data: brands = [], isLoading, isError } = useQuery({ queryKey: ["brands"], queryFn: () => apiGet<Brand[]>("/brands") });
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<{ initial: BrandInput; id: string | null } | null>(null);
  const [toDelete, setToDelete] = useState<Brand | null>(null);

  const del = useMutation({
    mutationFn: (id: string) => apiDelete(`/brands/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brands"] });
      toast.success("Merk dihapus");
      setToDelete(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const filtered = brands.filter((b) => b.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari merk..." className="pl-9" data-testid="brand-manager-search-input" />
        </div>
        <Button onClick={() => setEditing({ initial: EMPTY_BRAND, id: null })} data-testid="brand-manager-new-button">
          <Plus className="size-4" /> Merk Baru
        </Button>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Memuat...</p>}
      {isError && <p className="text-sm text-destructive">Daftar merk tidak dapat dimuat saat ini.</p>}
      {!isLoading && !isError && filtered.length === 0 && (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">Belum ada merk. Tambahkan rumus merk pertama Anda.</p>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((b, i) => (
          <article
            key={b.id}
            className="group animate-rise rounded-lg border bg-card p-4 transition-colors hover:border-primary/50"
            style={{ animationDelay: `${i * 40}ms` }}
            data-testid="brand-manager-card"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-heading text-xl font-bold" data-testid="brand-manager-card-name">{b.name}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{b.description || "—"}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="icon-sm" onClick={() => setEditing({ initial: b, id: b.id })} data-testid={`brand-manager-edit-${b.name}`}><Pencil className="size-4" /></Button>
                <Button variant="ghost" size="icon-sm" onClick={() => setToDelete(b)} data-testid={`brand-manager-delete-${b.name}`}><Trash2 className="size-4 text-destructive" /></Button>
              </div>
            </div>
            <div className="mt-3"><FormulaPills tokens={b.tokens} /></div>
            {b.sample_code && (
              <p className="mt-3 text-xs text-muted-foreground">
                Contoh: <span className="font-mono font-bold text-primary">{b.sample_code}</span>
                {b.sample_date && <> → {formatTanggal(b.sample_date)}</>}
              </p>
            )}
          </article>
        ))}
      </div>

      <BrandEditor open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} initial={editing?.initial ?? EMPTY_BRAND} brandId={editing?.id ?? null} />

      <Dialog open={toDelete !== null} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus merk {toDelete?.name}?</DialogTitle>
            <DialogDescription>Rumus merk ini akan dihapus permanen.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="ghost" />}>Batal</DialogClose>
            <Button variant="destructive" onClick={() => toDelete && del.mutate(toDelete.id)} data-testid="brand-delete-confirm-button">Hapus</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
