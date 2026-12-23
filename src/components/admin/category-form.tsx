"use client";

import { useState, useTransition } from "react";
import { upsertCategory } from "@/actions/products";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LIMITS } from "@/lib/validation";

export function CategoryForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-wrap gap-2"
      action={(fd) => {
        setError(null);
        startTransition(async () => {
          const result = await upsertCategory(fd);
          if (result.error) setError(result.error);
        });
      }}
    >
      <Input
        name="name"
        required
        maxLength={LIMITS.categoryName}
        placeholder="New category name"
        className="max-w-xs"
      />
      <Button type="submit" variant="outline" disabled={pending}>
        Add category
      </Button>
      {error ? <p className="w-full text-xs text-red-600">{error}</p> : null}
    </form>
  );
}
