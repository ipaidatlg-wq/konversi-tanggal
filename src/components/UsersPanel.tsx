import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiGet, apiPatch } from "@/lib/api";
import type { Me, UsersResponse } from "@/lib/types";
import { errorMessage } from "@/lib/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ROLE_LABEL: Record<string, string> = { admin: "Admin", member: "Pengguna biasa" };

export default function UsersPanel({ me }: { me: Me }) {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ["users"], queryFn: () => apiGet<UsersResponse>("/users") });
  const setRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => apiPatch(`/users/${id}/role`, { role }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] });
      toast.success("Peran diperbarui");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <section className="max-w-3xl space-y-4">
      <div>
        <h2 className="font-heading text-2xl font-bold">Pengguna & Admin</h2>
        <p className="text-sm text-muted-foreground">
          Orang yang sudah mendaftar lewat tombol "Masuk Admin". Jadikan admin agar bisa mengelola rumus dan memakai Asisten AI.
        </p>
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Memuat...</p>}
      {isError && <p className="text-sm text-destructive">Daftar pengguna tidak dapat dimuat saat ini.</p>}
      <div className="divide-y rounded-lg border bg-card">
        {data?.users.map((u) => (
          <div key={u.user_id} className="flex items-center justify-between gap-3 p-4" data-testid="users-row">
            <div className="min-w-0">
              <p className="truncate font-medium" data-testid="users-row-email">{u.email || u.user_id}</p>
              <p className="text-xs text-muted-foreground">{u.name}{u.user_id === me.user_id ? " · Anda" : ""}</p>
            </div>
            <Select value={u.role} onValueChange={(v: string) => setRole.mutate({ id: u.user_id, role: v })}>
              <SelectTrigger className="w-44" data-testid={`users-role-select-${u.email || u.user_id}`}>
                <SelectValue>{(v) => ROLE_LABEL[v as string] ?? (v as string)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {data.roles.map((r) => (
                  <SelectItem key={r} value={r}>{ROLE_LABEL[r] ?? r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </section>
  );
}
