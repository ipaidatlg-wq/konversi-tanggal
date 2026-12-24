import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Show, UserButton, useAuth } from "@clerk/react";
import { Binary, Cpu, Filter, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/sonner";
import { buttonVariants } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import type { Me } from "@/lib/types";
import ConverterPanel from "@/components/ConverterPanel";
import BrandManager from "@/components/BrandManager";
import AiGuesser from "@/components/AiGuesser";
import UsersPanel from "@/components/UsersPanel";
import InstallAppButton from "@/components/InstallAppButton";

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
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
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

function AuthedHome() {
  const { isSignedIn } = useAuth();
  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<Me>("/me"),
    enabled: Boolean(isSignedIn),
    retry: 1,
  });
  const isAdmin = isSignedIn && me?.role === "admin";

  return (
    <Shell
      headerRight={
        <>
          <Show when="signed-out">
            <Link to="/sign-in" className={buttonVariants({ variant: "outline", size: "sm" })} data-testid="nav-admin-sign-in-button">
              <ShieldCheck className="size-4" /> Masuk Admin
            </Link>
          </Show>
          <Show when="signed-in">
            {isAdmin && (
              <span className="rounded bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary" data-testid="nav-admin-badge">Admin</span>
            )}
            <UserButton />
          </Show>
        </>
      }
    >
      {isAdmin && me ? (
        <AdminTabs me={me} />
      ) : (
        <>
          {isSignedIn && me && (
            <p className="mb-4 rounded-md border border-dashed p-3 text-sm text-muted-foreground" data-testid="home-not-admin-note">
              Akun Anda belum memiliki akses admin. Minta admin untuk menjadikan Anda admin.
            </p>
          )}
          <ConverterPanel />
        </>
      )}
    </Shell>
  );
}

export default function Home({ authEnabled }: { authEnabled: boolean }) {
  if (!authEnabled) {
    return (
      <Shell>
        <ConverterPanel />
      </Shell>
    );
  }
  return <AuthedHome />;
}
