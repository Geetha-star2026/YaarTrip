"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const redirectTo = `${window.location.origin}/callback`;

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo },
    });

    setLoading(false);

    if (error) {
      setError(error.message);
    } else {
      setSent(true);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-yt-bg">
      <Card className="w-full max-w-sm p-6 bg-white border-yt-border">
        <div className="text-center mb-6">
          <h1 className="text-xl font-semibold text-yt-text">YaarTrip</h1>
          <p className="text-sm text-yt-text-muted mt-1">
            Log in to create and manage your trips
          </p>
        </div>

        {sent ? (
          <div className="text-center">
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
              Click the link in the email to sign in. You can close this tab.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label
                htmlFor="email"
                className="text-sm text-yt-text-muted mb-1.5"
              >
                Email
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

            {error && (
              <p className="text-sm text-red-600">{error}</p>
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
      </Card>
    </div>
  );
}
