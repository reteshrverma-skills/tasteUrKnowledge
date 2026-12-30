"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import type { ProgrammeOption } from "@/lib/programme";

/** The only programme open for sign-up today; the rest show "Coming soon". */
const OPEN_PROGRAMME = "GRAMMAR";

/** How each programme's tile looks; anything unknown gets the last one. */
const TILES: Record<string, { note: string; tile: string; icon: React.ReactNode }> = {
  GRAMMAR: {
    note: "11+ entrance practice",
    tile: "bg-explorer-tint text-explorer",
    icon: (
      <>
        <path d="M2 9.5 12 5l10 4.5-10 4.5L2 9.5Z" />
        <path d="M6 11.5v4c0 1.5 2.7 3 6 3s6-1.5 6-3v-4" />
        <path d="M22 9.5v5" />
      </>
    ),
  },
  GCSE: {
    note: "Subject-wise practice",
    tile: "bg-good-tint text-good",
    icon: <path d="M12 6.5C10 5 7 4.5 3 4.5v14c4 0 7 .5 9 2 2-1.5 5-2 9-2v-14c-4 0-7 .5-9 2Zm0 0v14" />,
  },
  ALEVEL: {
    note: "Advanced learning",
    tile: "bg-warm-tint text-warm",
    icon: (
      <>
        <circle cx="12" cy="8.5" r="5" />
        <path d="m9 13-1.5 8 4.5-2.5 4.5 2.5L15 13" />
      </>
    ),
  },
  OTHER: {
    note: "New pathway",
    tile: "bg-navigator-tint text-navigator",
    icon: <path d="M12 3v18M3 12h18" />,
  },
};

const STEPS = [
  { title: "Create your parent account", note: "Takes about a minute." },
  { title: "Add your children", note: "Each child gets their own sign-in and Pin." },
  { title: "Start practising", note: "English, Maths, Verbal and Non-Verbal Reasoning." },
];

export function RegisterForm({ programmes }: { programmes: ProgrammeOption[] }) {
  const router = useRouter();
  const [formData, setFormData] = useState({
    // Grammar School is the only programme open, so it starts chosen.
    programmeCode: programmes.some((p) => p.code === OPEN_PROGRAMME) ? OPEN_PROGRAMME : "",
    fName: "",
    mName: "",
    lName: "",
    profileName: "",
    password: "",
    confirmPassword: "",
    emailAddress: "",
    // The United Kingdom, pre-selected; it is also first in the list.
    countryCode: "GB",
  });
  const [countries, setCountries] = useState<{ code: string; name: string; dialCode: string | null }[]>([]);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // The list comes from the country table, so it can change without a deploy.
  useEffect(() => {
    let active = true;
    fetch("/api/countries")
      .then((response) => (response.ok ? response.json() : []))
      .then((list) => {
        if (active && Array.isArray(list)) setCountries(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const chosen = programmes.find((p) => p.code === formData.programmeCode) ?? null;
  const comingSoon = chosen !== null && chosen.code !== OPEN_PROGRAMME;
  const mismatch = formData.confirmPassword !== "" && formData.confirmPassword !== formData.password;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (comingSoon) return;
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formData, acceptTerms }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Registration failed");
        return;
      }

      router.push(data.redirect || "/parent");
    } catch (err) {
      setError("An error occurred. Please try again.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fieldClass =
    "w-full rounded-lg border border-login-border bg-white px-3.5 py-2.5 text-sm text-login-body placeholder:text-ink-faint focus:outline-none focus:border-login-teal focus:ring-1 focus:ring-login-teal";
  const labelClass = "block mb-1.5 text-sm font-semibold text-login-body";
  const sectionClass = "text-xs font-semibold uppercase tracking-wide text-login-teal";
  const star = (
    <span className="text-poor" aria-hidden="true">
      *
    </span>
  );
  const svg = (children: React.ReactNode, cls = "w-6 h-6") => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cls}
      aria-hidden="true"
    >
      {children}
    </svg>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <SiteHeader />

      <main className="flex-1">
        <div className="w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8 grid gap-x-10 gap-y-7 lg:grid-cols-[38fr_62fr]">
          {/* Introduction: on a phone above the form, on a desktop beside it. */}
          <section className="lg:pt-4">
            <p className="inline-block rounded-full bg-explorer-tint px-3 py-1 text-xs font-semibold tracking-wide text-login-teal">
              CREATE YOUR ACCOUNT
            </p>
            <h1 className="mt-4 text-3xl lg:text-[34px] lg:leading-[1.25] font-semibold text-login-navy">
              Join SIGQS in <span className="text-[#D99A19]">three easy steps</span>
            </h1>
            <span className="block mt-4 h-1 w-16 rounded-full bg-login-gold" aria-hidden="true" />
            <ol className="mt-6 space-y-4">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-login-cta text-sm font-semibold text-white">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold text-login-body">{step.title}</span>
                    <span className="block text-sm text-ink-soft">{step.note}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-8 text-sm text-ink-soft">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-login-teal hover:underline">
                Sign in
              </Link>
            </p>
          </section>

          <form onSubmit={handleSubmit} className="rounded-2xl bg-login-card p-5 sm:p-7 space-y-6">
            {/* 1. Programme */}
            <fieldset className="space-y-3">
              <legend className={`${sectionClass} mb-3`}>Preparing for {star}</legend>
              <div role="radiogroup" aria-label="Academic programme" className="grid gap-3 sm:grid-cols-3">
                {programmes.map((p) => {
                  const look = TILES[p.code] ?? TILES.OTHER;
                  const selected = p.code === formData.programmeCode;
                  const open = p.code === OPEN_PROGRAMME;
                  return (
                    <button
                      key={p.code}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setFormData((prev) => ({ ...prev, programmeCode: p.code }));
                        setError("");
                      }}
                      className={`relative rounded-xl border-2 bg-white p-3.5 text-left transition ${
                        selected
                          ? open
                            ? "border-login-teal shadow-sm"
                            : "border-line-strong"
                          : "border-transparent hover:border-login-border"
                      } ${open ? "" : "opacity-80"}`}
                    >
                      <span className={`inline-grid h-10 w-10 place-items-center rounded-lg ${look.tile}`}>
                        {svg(look.icon)}
                      </span>
                      <span className="mt-2 block text-[15px] font-semibold text-login-body">{p.name}</span>
                      <span className="block text-xs text-ink-soft">{look.note}</span>
                      {open ? (
                        selected && (
                          <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-login-teal text-white">
                            {svg(<path d="m5 12 4.5 4.5L19 7" />, "w-3.5 h-3.5")}
                          </span>
                        )
                      ) : (
                        <span className="absolute right-2.5 top-2.5 rounded-full bg-warm-tint px-2 py-0.5 text-[11px] font-semibold text-warm">
                          Coming soon
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {comingSoon ? (
                <p role="status" className="rounded-lg border border-warm/25 bg-warm-tint px-3.5 py-2.5 text-sm text-warm">
                  <strong>{chosen.name}</strong> is coming soon - sign-up opens when it launches. For now you can
                  join for <strong>Grammar School (11+)</strong>.
                </p>
              ) : (
                formData.programmeCode === OPEN_PROGRAMME && (
                  <p className="rounded-lg bg-explorer-tint px-3.5 py-2.5 text-sm text-login-navy">
                    Sign up as the parent - you will add your children afterwards.
                  </p>
                )
              )}
            </fieldset>

            {/* 2. About you */}
            <fieldset className="space-y-3">
              <legend className={`${sectionClass} mb-3`}>About you</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="fName" className={labelClass}>
                    First name {star}
                  </label>
                  <input id="fName" type="text" name="fName" value={formData.fName} onChange={handleChange} required autoComplete="given-name" className={fieldClass} placeholder="John" />
                </div>
                <div>
                  <label htmlFor="mName" className={labelClass}>
                    Middle name
                  </label>
                  <input id="mName" type="text" name="mName" value={formData.mName} onChange={handleChange} autoComplete="additional-name" className={fieldClass} placeholder="Optional" />
                </div>
                <div>
                  <label htmlFor="lName" className={labelClass}>
                    Last name
                  </label>
                  <input id="lName" type="text" name="lName" value={formData.lName} onChange={handleChange} autoComplete="family-name" className={fieldClass} placeholder="Doe" />
                </div>
              </div>
              <div>
                <label htmlFor="countryCode" className={labelClass}>
                  Country {star}
                </label>
                <select id="countryCode" name="countryCode" value={formData.countryCode} onChange={handleChange} required className={fieldClass}>
                  {countries.length === 0 ? (
                    <option value="GB">United Kingdom (+44)</option>
                  ) : (
                    countries.map((country) => (
                      <option key={country.code} value={country.code}>
                        {country.name}
                        {country.dialCode ? ` (${country.dialCode})` : ""}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </fieldset>

            {/* 3. Sign-in details */}
            <fieldset className="space-y-3">
              <legend className={`${sectionClass} mb-3`}>Sign-in details</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="emailAddress" className={labelClass}>
                    Email {star}
                  </label>
                  <input id="emailAddress" type="email" name="emailAddress" value={formData.emailAddress} onChange={handleChange} required autoComplete="email" className={fieldClass} placeholder="you@example.com" />
                </div>
                <div>
                  <label htmlFor="profileName" className={labelClass}>
                    User ID <span className="font-normal text-ink-faint">(optional)</span>
                  </label>
                  <input id="profileName" type="text" name="profileName" value={formData.profileName} onChange={handleChange} autoComplete="username" className={fieldClass} placeholder="Or sign in with your email" />
                </div>
                <div>
                  <label htmlFor="password" className={labelClass}>
                    Password {star}
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      required
                      autoComplete="new-password"
                      className={`${fieldClass} pr-11`}
                      placeholder="••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                      aria-pressed={showPassword}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-faint hover:text-login-teal transition"
                    >
                      {svg(
                        showPassword ? (
                          <>
                            <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 9 4.5 10 7a12.6 12.6 0 0 1-3.2 4.3M6.6 6.6C4.4 8 2.8 10 2 12c1 2.5 5 7 10 7a9.6 9.6 0 0 0 4.4-1.1" />
                          </>
                        ) : (
                          <>
                            <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12Z" />
                            <circle cx="12" cy="12" r="3" />
                          </>
                        ),
                        "w-5 h-5"
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="confirmPassword" className={labelClass}>
                    Re-type password {star}
                  </label>
                  <input
                    id="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    required
                    autoComplete="new-password"
                    aria-invalid={mismatch}
                    aria-describedby="confirmHint"
                    className={`${fieldClass} ${mismatch ? "border-poor focus:border-poor focus:ring-poor" : ""}`}
                    placeholder="••••••"
                  />
                  <p id="confirmHint" className="mt-1 h-4 text-xs text-poor">
                    {mismatch ? "The passwords don't match yet" : ""}
                  </p>
                </div>
              </div>
            </fieldset>

            <label className="flex items-start gap-2.5 rounded-lg bg-white px-3.5 py-3 text-sm text-login-body">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                required
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#075b78]"
              />
              <span>
                I agree to the{" "}
                <Link href="/terms" target="_blank" className="font-semibold text-login-teal underline underline-offset-2">
                  Terms &amp; Copyright notice
                </Link>
                . All questions and passages are owned by SIGQS and are for my family&apos;s personal use only - not to
                be copied, shared or resold.
              </span>
            </label>

            {error && (
              <div role="alert" className="rounded-lg border border-poor/25 bg-poor-tint px-3.5 py-2.5 text-sm text-poor">
                {error}
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              {/* Leaves without creating anything - back to sign in. */}
              <Link
                href="/login"
                className="flex-1 rounded-lg border border-login-border bg-white py-3 text-center text-sm font-semibold text-login-body hover:border-login-teal hover:text-login-teal transition"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={loading || comingSoon}
                title={comingSoon ? `${chosen?.name} is coming soon` : undefined}
                className="flex-1 rounded-lg bg-login-cta py-3 text-sm font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50 transition"
              >
                {loading ? "Creating account…" : comingSoon ? "Coming soon" : "Sign Up"}
              </button>
            </div>
            <p className="text-xs text-ink-soft">{star} Required</p>
          </form>
        </div>
      </main>

      <footer className="border-t border-login-border px-5 py-4 text-center text-xs text-ink-soft">
        © {new Date().getFullYear()} SIGQS Lab Ltd. All rights reserved.
      </footer>
    </div>
  );
}
