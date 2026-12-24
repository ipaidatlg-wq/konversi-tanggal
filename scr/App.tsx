import { Routes, Route } from "react-router-dom";
import Home from "@/pages/Home";
import { SignInPage, SignUpPage } from "@/pages/AuthPages";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <ClerkAuthProvider fallback={<Home authEnabled={false} />}>
      <Routes>
        <Route path="/" element={<Home authEnabled />} />
        <Route path="/sign-in/*" element={<SignInPage />} />
        <Route path="/sign-up/*" element={<SignUpPage />} />
      </Routes>
    </ClerkAuthProvider>
  );
}
