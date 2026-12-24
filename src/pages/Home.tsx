import { useState } from "react";
import { Binary, Copy, Cpu, Filter, LogOut, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { Me } from "@/lib/types";
import ConverterPanel from "@/components/ConverterPanel";
import BrandManager from "@/components/BrandManager";
import AiGuesser from "@/components/AiGuesser";
import UsersPanel from "@/components/UsersPanel";
import InstallAppButton from "@/components/InstallAppButton";

const ADMIN_PIN = "1234";
const ADMIN_SESSION_KEY = "kodafilter_admin_active";
const STORAGE_KEY = "kodafilter_brands_v1";

const LOCAL_ME: Me = {
  user_id: "local-admin",
  email: "admin@kodafilter.local",
  name: "Admin Lokal",
  role: "admin",
};

function Shell({ headerRight, children }: { headerRight?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid-bg min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-8">
          <div className="flex size-9 items-center justify-center rounded bg-primary text-primary-foreground" data-testid="nav-brand-logo">
            <Filter className="size-5" />
          </div>
          <div>
            <p className="font-heading text-lg font-bold leading-none tracking-tight">KodaFilter</p>
            <p className="text-xs text-muted-foreground">Konverter kode produksi filter</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2 sm:gap-3">
            <InstallAppButton />
            {headerRight}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
        <div className="mb-8 max-w-2xl">
          <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">
            Kode produksi <span className="text-primary">↔</span> tanggal.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground" data-testid="home-subtitle">
            Masukkan atau foto kode produksi — merk dikenali otomatis dari pola kodenya. Atau pilih tanggal untuk melihat kode semua merk sekaligus.
          </p>
        </div>
        {children}
      </main>
      <Toaster richColors />
    </div>
  );
}

function AdminTabs({ me }: { me: Me }) {
  return (
    <Tabs defaultValue="converter">
      <TabsList variant="line" className="mb-6 flex-wrap">
        <TabsTrigger value="converter" data-testid="tab-trigger-converter"><Binary className="size-4" /> Konverter</TabsTrigger>
        <TabsTrigger value="brands" data-testid="tab-trigger-brands"><Cpu className="size-4" /> Kelola Rumus Merk</TabsTrigger>
        <TabsTrigger value="ai" data-testid="tab-trigger-ai-guesser"><Sparkles className="size-4" /> Asisten AI</TabsTrigger>
        <TabsTrigger value="users" data-testid="tab-trigger-users"><Users className="size-4" /> Pengguna</TabsTrigger>
      </TabsList>
      <TabsContent value="converter"><ConverterPanel /></TabsContent>
      <TabsContent value="brands"><BrandManager /></TabsContent>
      <TabsContent value="ai"><AiGuesser /></TabsContent>
      <TabsContent value="users"><UsersPanel me={me} /></TabsContent>
    </Tabs>
  );
}

export default function Home({ authEnabled: _authEnabled }: { authEnabled?: boolean }) {
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ADMIN_SESSION_KEY) === "true";
    } catch {
      return false;
    }
  });

  const handleLoginAdmin = () => {
    const pin = window.prompt("Masukkan PIN Admin:");
    if (pin === null) return;
    if (pin === ADMIN_PIN) {
      localStorage.setItem(ADMIN_SESSION_KEY, "true");
      setIsAdmin(true);
      toast.success("Berhasil masuk sebagai Admin");
    } else {
      toast.error("PIN Admin salah");
    }
  };

  const handleLogoutAdmin = () => {
    localStorage.removeItem(ADMIN_SESSION_KEY);
    setIsAdmin(false);
    toast.info("Keluar dari mode Admin");
  };

  const handleCopyBrandsCode = async () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        toast.error("Belum ada data rumus merek tersimpan di browser ini.");
        return;
      }
      const parsed = JSON.parse(raw);
      const formatted = `const DEFAULT_BRANDS: Brand[] = ${JSON.stringify(parsed, null, 2)};`;
      await navigator.clipboard.writeText(formatted);
      toast.success("Kode rumus merek berhasil disalin! Siap ditempel ke src/lib/api.ts di GitHub.");
    } catch {
      toast.error("Gagal menyalin kode rumus merek.");
    }
  };

  return (
    <Shell
      headerRight={
        isAdmin ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary" data-testid="nav-admin-badge">
              Admin
            </span>
            <Button variant="secondary" size="sm" onClick={handleCopyBrandsCode} title="Salin seluruh daftar rumus merek untuk ditempel ke GitHub">
              <Copy className="size-4" /> Salin Kode Rumus
            </Button>
            <Button variant="outline" size="sm" onClick={handleLogoutAdmin}>
              <LogOut className="size-4" /> Keluar
            </Button>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={handleLoginAdmin} data-testid="nav-admin-sign-in-button">
            <ShieldCheck className="size-4" /> Masuk Admin
          </Button>
        )
      }
    >
      {isAdmin ? <AdminTabs me={LOCAL_ME} /> : <ConverterPanel />}
    </Shell>
  );
}
