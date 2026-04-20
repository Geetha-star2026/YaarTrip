import Link from "next/link";
import { createClient as createAuthClient } from "@/lib/supabase/server";

export default async function LandingPage() {
  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();
  const ctaHref = user ? "/trips" : "/login?redirect=/trips";
  const ctaLabel = user ? "Go to my trips" : "Plan a trip";
  return (
    <div className="min-h-screen bg-yt-bg flex flex-col">
      {/* Header */}
      <header className="w-full max-w-2xl mx-auto px-4 pt-8 pb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-yt-purple flex items-center justify-center">
            <span className="text-white text-sm font-semibold">Y</span>
          </div>
          <span className="text-lg font-semibold text-yt-text">YaarTrip</span>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 flex flex-col justify-center pb-20">
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-pill bg-yt-purple-light text-yt-purple-dark text-xs font-medium">
              For Indian friend groups
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold text-yt-text leading-tight">
              Plan group trips that
              <br />
              <span className="text-yt-purple">actually happen.</span>
            </h1>
            <p className="text-base text-yt-text-muted leading-relaxed max-w-md">
              Share a link. Yaars pick dates. Vote on a destination. No app
              download. No signup for your friends. Under 60 seconds to
              participate.
            </p>
          </div>

          {/* How it works */}
          <div className="grid gap-3">
            {[
              {
                step: "1",
                title: "Create a trip dashboard",
                desc: "Name it, set a date window, drop the link in WhatsApp.",
                color: "bg-yt-purple-light text-yt-purple",
              },
              {
                step: "2",
                title: "Yaars pick their dates",
                desc: "No calendar sync. Tap to select. Overlap surfaces instantly.",
                color: "bg-yt-gold-light text-yt-gold",
              },
              {
                step: "3",
                title: "Vote on a destination",
                desc: "3 options. One tap. Highest votes wins. Trip is real.",
                color: "bg-yt-success-light text-yt-success",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-3 p-4 rounded-card bg-white border border-yt-border"
              >
                <div
                  className={`w-7 h-7 rounded-lg ${item.color} flex items-center justify-center text-xs font-semibold flex-shrink-0`}
                >
                  {item.step}
                </div>
                <div>
                  <div className="text-sm font-medium text-yt-text">
                    {item.title}
                  </div>
                  <div className="text-xs text-yt-text-muted mt-0.5">
                    {item.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* CTA */}
          <Link
            href={ctaHref}
            className="inline-flex items-center justify-center w-full sm:w-auto px-8 py-3.5 rounded-btn bg-yt-purple text-white font-medium text-base active:scale-[0.97] transition-transform hover:bg-yt-purple-dark"
          >
            {ctaLabel}
          </Link>

          <p className="text-xs text-yt-text-muted">
            {user
              ? `Logged in as ${user.email}.`
              : "You sign in with email. Your yaars won't need to."}
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-2xl mx-auto px-4 py-6 text-center">
        <p className="text-xs text-yt-text-subtle">
          Built for the 35% of Indian group trips that die before dates are even
          locked.
        </p>
      </footer>
    </div>
  );
}
