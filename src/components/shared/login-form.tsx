"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import { signIn } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "";

  return (
    <form
      className="space-y-4"
      action={(formData) => {
        setError(null);
        startTransition(async () => {
          const result = await signIn(formData);
          if (result?.error) setError(result.error);
        });
      }}
    >
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <div>
        <label
          htmlFor="login_name"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Login name
        </label>
        <div className="relative">
          <User
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <Input
            id="login_name"
            name="login_name"
            required
            autoComplete="username"
            placeholder="your login name"
            className="rounded-xl border-slate-200/90 bg-white py-3 pl-10 pr-3 shadow-sm shadow-slate-900/[0.03] transition focus:border-teal-400 focus:shadow-md focus:shadow-teal-900/5"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Password
        </label>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            placeholder="••••••••"
            className="rounded-xl border-slate-200/90 bg-white py-3 pl-10 pr-11 shadow-sm shadow-slate-900/[0.03] transition focus:border-teal-400 focus:shadow-md focus:shadow-teal-900/5"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-teal-50 hover:text-teal-800"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {error ? (
        <p
          className="rounded-xl border border-red-200/80 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <Button
        type="submit"
        className="mt-1 w-full rounded-xl py-3 text-[15px] shadow-lg shadow-teal-900/20"
        disabled={pending}
      >
        {pending ? (
          <>
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
              aria-hidden
            />
            Signing in…
          </>
        ) : (
          "Enter portal"
        )}
      </Button>
    </form>
  );
}
