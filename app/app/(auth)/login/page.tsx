"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Suspense } from "react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const redirectPath = searchParams.get("redirect") || "";
  const isFromTrip = redirectPath.startsWith("/trip/");

  // L-13: Redirect if already authenticated
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) router.replace(redirectPath || "/trips");
    });
  }, [router, redirectPath]);

  // L-12: Show error from callback redirect
  useEffect(() => {
    const err = searchParams.get("error");
    if (err === "auth_failed") {
      setError("Authentication failed. Please try again.");
    }
  }, [searchParams]);

  // Cooldown timer for resend
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const trimmedEmail = email.trim(); // L-04: Trim whitespace

    try {
      const supabase = createClient();
      const callbackUrl = new URL("/callback", window.location.origin);
      if (redirectPath) {
        callbackUrl.searchParams.set("redirect", redirectPath);
      }
      const redirectTo = callbackUrl.toString();

      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: { emailRedirectTo: redirectTo },
      });

      setLoading(false);

      if (error) {
        // L-16: User-friendly error messages
        if (error.message.toLowerCase().includes("rate limit")) {
          setError("Too many attempts. Please wait a few minutes.");
        } else {
          setError(error.message);
        }
      } else {
        setEmail(trimmedEmail);
        setSent(true);
        setCooldown(60);
      }
    } catch {
      // L-17: Network error handling
      setLoading(false);
      setError("Network error. Check your connection and try again.");
    }
  }

  function handleResend() {
    setSent(false);
    setCooldown(0);
  }

  function handleChangeEmail() {
    setSent(false);
    setEmail("");
    setError(null);
    setCooldown(0);
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-yt-bg">
      <Card className="w-full max-w-sm p-6 bg-white border-yt-border">
        {/* L-14: Logo linking to home */}
        <div className="text-center mb-6">
          <Link href="/" className="inline-flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg bg-yt-purple flex items-center justify-center">
              <span className="text-white text-xs font-semibold">Y</span>
            </div>
            <span className="text-base font-semibold text-yt-text">
              YaarTrip
            </span>
          </Link>
          <p className="text-sm text-yt-text-muted mt-1">
            {isFromTrip
              ? "Log in to access your trip"
              : "Log in to create and manage your trips"}
          </p>
        </div>

        {sent ? (
          // L-30: aria-live for screen reader announcement
          <div className="text-center" aria-live="polite">
            <div className="w-12 h-12 rounded-full bg-yt-success-light flex items-center justify-center mx-auto mb-4">
              <span className="text-yt-success text-lg">✓</span>
            </div>
            <h2 className="text-base font-medium text-yt-text">
              Check your email
            </h2>
            <p className="text-sm text-yt-text-muted mt-2">
              We sent a magic link to{" "}
              <span className="font-medium text-yt-text">{email}</span>
            </p>
            <p className="text-xs text-yt-text-muted mt-4">
              Click the link in the email to sign in.
            </p>

            {/* L-15: Resend and change email options */}
            <div className="mt-6 space-y-2">
              <Button
                onClick={handleResend}
                disabled={cooldown > 0}
                variant="outline"
                className="w-full border-yt-border text-yt-text"
              >
                {cooldown > 0
                  ? `Resend in ${cooldown}s`
                  : "Resend magic link"}
              </Button>
              <button
                onClick={handleChangeEmail}
                className="text-xs text-yt-purple hover:underline"
              >
                Use a different email
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label
                htmlFor="email"
                className="text-sm text-yt-text-muted mb-1.5"
              >
                Email <span className="text-red-500">*</span>
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="border-yt-border focus:border-yt-purple"
              />
            </div>

            {/* L-29: role="alert" for screen reader announcement */}
            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-yt-purple hover:bg-yt-purple-dark text-white active:scale-[0.97] transition-transform"
            >
              {loading ? "Sending..." : "Send magic link"}
            </Button>
          </form>
        )}

        {/* L-14: Back to home link */}
        <div className="text-center mt-4">
          <Link
            href="/"
            className="text-xs text-yt-text-muted hover:text-yt-purple"
          >
            ← Back to home
          </Link>
        </div>
      </Card>
    </div>
  );
}

// useSearchParams requires Suspense boundary
export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
