"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import { signIn } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { LIMITS } from "@/lib/validation";

export function LoginForm({ size = "md" }: { size?: "md" | "lg" }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "";
  const large = size === "lg";

  return (
    <form
      className={cn(large ? "space-y-5" : "space-y-4")}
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
          className={cn(
            "mb-1.5 block font-medium text-slate-700",
            large ? "mb-2 text-base" : "text-sm"
          )}
        >
          Login name
        </label>
        <div className="relative">
          <User
            className={cn(
              "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400",
              large ? "h-5 w-5" : "h-4 w-4"
            )}
            aria-hidden
          />
          <Input
            id="login_name"
            name="login_name"
            required
            maxLength={LIMITS.loginName}
            autoComplete="username"
            placeholder="your login name"
            className={cn(
              "rounded-xl border-slate-200/90 bg-white shadow-sm shadow-slate-900/[0.03] transition focus:border-teal-400 focus:shadow-md focus:shadow-teal-900/5",
              large
                ? "py-3.5 pl-12 pr-4 text-base"
                : "py-3 pl-10 pr-3 text-sm"
            )}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="password"
          className={cn(
            "mb-1.5 block font-medium text-slate-700",
            large ? "mb-2 text-base" : "text-sm"
          )}
        >
          Password
        </label>
        <div className="relative">
          <Lock
            className={cn(
              "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400",
              large ? "h-5 w-5" : "h-4 w-4"
            )}
            aria-hidden
          />
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            maxLength={LIMITS.passwordMax}
            autoComplete="current-password"
            placeholder="••••••••"
            className={cn(
              "rounded-xl border-slate-200/90 bg-white shadow-sm shadow-slate-900/[0.03] transition focus:border-teal-400 focus:shadow-md focus:shadow-teal-900/5",
              large
                ? "py-3.5 pl-12 pr-12 text-base"
                : "py-3 pl-10 pr-11 text-sm"
            )}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-teal-50 hover:text-teal-800"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className={large ? "h-5 w-5" : "h-4 w-4"} />
            ) : (
              <Eye className={large ? "h-5 w-5" : "h-4 w-4"} />
            )}
          </button>
        </div>
      </div>

      {error ? (
        <p
          className={cn(
            "rounded-xl border border-red-200/80 bg-red-50 text-red-700",
            large ? "px-4 py-3 text-base" : "px-3.5 py-2.5 text-sm"
          )}
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <Button
        type="submit"
        className={cn(
          "mt-1 w-full rounded-xl shadow-lg shadow-teal-900/20",
          large ? "py-3.5 text-base" : "py-3 text-[15px]"
        )}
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
