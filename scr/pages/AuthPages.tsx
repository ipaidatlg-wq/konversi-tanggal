import { Link } from "react-router-dom";
import { SignIn, SignUp } from "@clerk/react";
import { Filter } from "lucide-react";

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid-bg flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10">
      <Link to="/" className="flex items-center gap-3" data-testid="auth-back-home-link">
        <div className="flex size-9 items-center justify-center rounded bg-primary text-primary-foreground">
          <Filter className="size-5" />
        </div>
        <span className="font-heading text-lg font-bold">KodaFilter</span>
      </Link>
      <p className="max-w-sm text-center text-sm text-muted-foreground">Masuk khusus admin untuk mengelola rumus merk.</p>
      {children}
    </div>
  );
}

export function SignInPage() {
  return (
    <AuthShell>
      <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp />
    </AuthShell>
  );
}

export function SignUpPage() {
  return (
    <AuthShell>
      <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
    </AuthShell>
  );
}
