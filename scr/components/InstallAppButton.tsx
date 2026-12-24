import { useEffect, useState } from "react";
import { Download, MoreVertical, Share, SquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Chrome/Edge/Samsung fire this event when the app can be installed with one tap.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export default function InstallAppButton() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandalone);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  async function install() {
    if (!promptEvent) {
      setHelpOpen(true);
      return;
    }
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === "accepted") setInstalled(true);
    setPromptEvent(null);
  }

  const ios = isIOS();

  return (
    <>
      <Button variant="ghost" size="sm" onClick={install} className="text-primary hover:text-primary" data-testid="nav-install-app-button">
        <Download className="size-4" />
        <span className="hidden sm:inline">Pasang Aplikasi</span>
      </Button>
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent data-testid="install-help-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">Pasang KodaFilter di HP</DialogTitle>
            <DialogDescription>KodaFilter akan muncul di layar utama dan terbuka seperti aplikasi, tanpa bilah browser.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <section className={ios ? "" : "opacity-70"} data-testid="install-help-ios">
              <p className="mb-2 font-semibold">iPhone / iPad (Safari)</p>
              <ol className="space-y-1.5 text-muted-foreground">
                <li className="flex items-center gap-2">1. Ketuk tombol Bagikan <Share className="size-4 text-foreground" /></li>
                <li className="flex items-center gap-2">2. Pilih "Tambah ke Layar Utama" <SquarePlus className="size-4 text-foreground" /></li>
                <li>3. Ketuk "Tambah"</li>
              </ol>
            </section>
            <section className={ios ? "opacity-70" : ""} data-testid="install-help-android">
              <p className="mb-2 font-semibold">Android (Chrome)</p>
              <ol className="space-y-1.5 text-muted-foreground">
                <li className="flex items-center gap-2">1. Ketuk menu <MoreVertical className="size-4 text-foreground" /> di kanan atas</li>
                <li>2. Pilih "Instal aplikasi" atau "Tambahkan ke layar utama"</li>
                <li>3. Ketuk "Instal"</li>
              </ol>
            </section>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
