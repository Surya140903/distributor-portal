"use client";

import { useState, useTransition } from "react";
import { signIn } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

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
      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">
          Login name
        </label>
        <Input
          name="login_name"
          required
          autoComplete="username"
          placeholder="head or dist1"
          className="rounded-xl border-slate-200 bg-white/90 py-2.5"
        />
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">
          Password
        </label>
        <Input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="••••••••"
          className="rounded-xl border-slate-200 bg-white/90 py-2.5"
        />
      </div>
      {error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="w-full rounded-xl py-2.5" disabled={pending}>
        {pending ? "Signing in..." : "Enter portal"}
      </Button>
    </form>
  );
}
