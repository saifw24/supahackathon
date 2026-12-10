"use client";
import { useState } from "react";
import { ArrowRight, BookOpen, Check, Mail, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { SupabaseClient } from "@supabase/supabase-js";
export default function AuthDialog({
  onClose,
  client = supabase,
  optional = false,
}: {
  onClose: () => void;
  client?: SupabaseClient | null;
  optional?: boolean;
}) {
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!client) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "reset") {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setMessage(
          "If an account exists, a password reset link is on its way.",
        );
      } else if (mode === "signup") {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (data.session) onClose();
        else
          setMessage(
            "Check your email to confirm your account, then return here to sign in.",
          );
      } else {
        const { error } = await client.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="auth-dialog dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="close-button"
          onClick={onClose}
          aria-label="Close account dialog"
        >
          <X size={20} />
        </button>
        <div className="dialog-emblem">
          <BookOpen size={26} />
        </div>
        <p className="eyebrow">YOUR PREFERENCES, EVERYWHERE</p>
        <h2 id="auth-title">
          {!client
            ? "Keep your preferences close."
            : mode === "signup"
              ? "Create your account."
              : mode === "reset"
                ? "A fresh start."
                : "Welcome back."}
        </h2>
        {!client ? (
          <>
            <p>
              Sign-in isn’t configured yet. Your preferences are already saved
              in this browser, and you can keep using Nook without an account.
            </p>
            <div className="setup-note">
              <strong>Already saved on this device</strong>
              <p>
                Sign-in will let you use the same preferences on other devices
                once account sync is enabled. Your current choices stay here.
              </p>
              <small>No account has been created.</small>
            </div>
            <button className="primary full" onClick={onClose}>
              Keep exploring <ArrowRight size={17} />
            </button>
          </>
        ) : (
          <>
            <p>
              {mode === "signup"
                ? optional
                  ? "Your preferences are already saved here. Create an account to sync them across devices."
                  : "Save your favourite spaces and preferences."
                : mode === "reset"
                  ? "Enter your email to get a password reset link."
                  : optional
                    ? "Sign in to use your preferences on other devices. You can always use Nook without an account."
                    : "Your saved spaces and preferences await."}
            </p>
            <form onSubmit={submit}>
              <label>
                Email address
                <input
                  autoFocus
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>
              {mode !== "reset" && (
                <label>
                  Password
                  <input
                    type="password"
                    minLength={8}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                  />
                </label>
              )}
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              {message && (
                <p role="status" className="form-success">
                  <Check size={17} />
                  {message}
                </p>
              )}
              <button className="primary full" disabled={busy}>
                {busy
                  ? "One moment…"
                  : mode === "signup"
                    ? "Create account"
                    : mode === "reset"
                      ? "Send reset link"
                      : "Sign in"}{" "}
                <ArrowRight size={17} />
              </button>
            </form>
            <div className="auth-switch">
              {mode === "signin" ? (
                <>
                  New to nook?{" "}
                  <button
                    onClick={() => {
                      setMode("signup");
                      setMessage("");
                      setError("");
                    }}
                  >
                    Create an account
                  </button>
                  <button
                    className="reset-link"
                    onClick={() => setMode("reset")}
                  >
                    Forgot password?
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setMode("signin");
                    setMessage("");
                    setError("");
                  }}
                >
                  Back to sign in
                </button>
              )}
            </div>
          </>
        )}
        <div className="auth-footer">
          <Mail size={14} /> A little less searching. A little more focus.
        </div>
      </section>
    </div>
  );
}
