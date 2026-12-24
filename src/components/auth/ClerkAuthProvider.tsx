import { useEffect, useLayoutEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClerkProvider, useAuth } from "@clerk/react";
import { dark } from "@clerk/ui/themes";
import { apiGet } from "@/lib/api";
import { beginSession, configureAuthSession } from "@/lib/session";

// Brand Clerk once: styles sign-in, sign-up and the user menu (dark app).
const appearance = {
  theme: dark,
  variables: {
    colorPrimary: "#F59E0B",
    colorPrimaryForeground: "#0F172A",
    colorBackground: "#111827",
    colorInput: "#1E293B",
    fontFamily: "'Plus Jakarta Sans Variable', sans-serif",
    borderRadius: "0.375rem",
  },
  captcha: { theme: "dark" as const },
};

interface ClerkConfig {
  enabled: boolean;
  publishable_key: string;
  proxy_url: string;
}

// Registers getToken/signOut for lib/api + lib/session and clears the cache when the session switches.
function AuthBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, sessionId, getToken, signOut } = useAuth();
  const [readySession, setReadySession] = useState<typeof sessionId>();
  useLayoutEffect(() => {
    if (!isLoaded) return;
    configureAuthSession({ getToken: () => getToken(), signOut: (redirectUrl) => signOut({ redirectUrl }) });
    if (readySession === sessionId) return;
    if (readySession !== undefined) beginSession();
    setReadySession(sessionId);
  }, [isLoaded, sessionId, readySession, getToken, signOut]);
  return isLoaded && sessionId !== undefined && readySession === sessionId ? children : null;
}

// Starts Clerk from the backend's runtime config. `fallback` renders when sign-in is unreachable
// (e.g. the static preview without a backend) so the public converter still shows.
export default function ClerkAuthProvider({ children, fallback }: { children: React.ReactNode; fallback: React.ReactNode }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState<ClerkConfig | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const cfg = await apiGet<ClerkConfig>("/clerk/config");
        if (cfg.enabled) {
          if (!cancelled) setConfig(cfg);
          return;
        }
      } catch {
        /* retry below */
      }
      if (cancelled) return;
      if (attempt >= 5) setUnavailable(true); // show the public fallback, keep trying in the background
      if (attempt < 20) setTimeout(() => load(attempt + 1), 1500);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!config) return unavailable ? <>{fallback}</> : null;
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      routerPush={(to: string) => navigate(to)}
      routerReplace={(to: string) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      <AuthBridge>{children}</AuthBridge>
    </ClerkProvider>
  );
}
