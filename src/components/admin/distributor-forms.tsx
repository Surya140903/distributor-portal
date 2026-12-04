"use client";

import { useState, useTransition } from "react";
import {
  createDistributor,
  updateDistributor,
  toggleDistributorActive,
} from "@/actions/distributors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import type { User } from "@/lib/types";

export function CreateDistributorForm() {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Card>
      <h2 className="mb-3 text-lg font-semibold">Add distributor</h2>
      <form
        className="grid gap-3 sm:grid-cols-2"
        action={(fd) => {
          setError(null);
          setSuccess(false);
          startTransition(async () => {
            const result = await createDistributor(fd);
            if (result.error) setError(result.error);
            else setSuccess(true);
          });
        }}
      >
        <div>
          <label className="mb-1 block text-sm">Full name</label>
          <Input name="full_name" required />
        </div>
        <div>
          <label className="mb-1 block text-sm">Login name</label>
          <Input name="login_name" required placeholder="dist4" />
        </div>
        <div>
          <label className="mb-1 block text-sm">Phone</label>
          <Input name="phone" placeholder="+91..." />
        </div>
        <div>
          <label className="mb-1 block text-sm">Company</label>
          <Input name="company_name" />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm">Address</label>
          <Textarea name="address" rows={2} />
        </div>
        <div>
          <label className="mb-1 block text-sm">Temporary password</label>
          <Input name="password" type="password" required minLength={6} />
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={pending}>
            {pending ? "Creating..." : "Create account"}
          </Button>
        </div>
        {error ? (
          <p className="sm:col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {success ? (
          <p className="sm:col-span-2 text-sm text-emerald-700">
            Distributor created. Share the login name and password securely.
          </p>
        ) : null}
      </form>
    </Card>
  );
}

export function DistributorRow({ distributor }: { distributor: User }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">{distributor.full_name}</h3>
          <p className="text-sm text-slate-600">
            Login: <strong>{distributor.login_name}</strong>
          </p>
          <p className="text-sm text-slate-500">
            {distributor.phone_number || "No phone"} ·{" "}
            {distributor.company_name || "No company"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? "Close" : "Edit"}
          </Button>
          <Button
            type="button"
            variant={distributor.is_active ? "danger" : "secondary"}
            disabled={pending}
            onClick={() => {
              startTransition(async () => {
                await toggleDistributorActive(
                  distributor.id,
                  !distributor.is_active
                );
              });
            }}
          >
            {distributor.is_active ? "Deactivate" : "Activate"}
          </Button>
        </div>
      </div>

      {editing ? (
        <form
          className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2"
          action={(fd) => {
            setError(null);
            startTransition(async () => {
              const result = await updateDistributor(fd);
              if (result.error) setError(result.error);
              else setEditing(false);
            });
          }}
        >
          <input type="hidden" name="id" value={distributor.id} />
          <input
            type="hidden"
            name="is_active"
            value={String(distributor.is_active)}
          />
          <div>
            <label className="mb-1 block text-sm">Full name</label>
            <Input name="full_name" required defaultValue={distributor.full_name} />
          </div>
          <div>
            <label className="mb-1 block text-sm">Phone</label>
            <Input name="phone" defaultValue={distributor.phone_number || ""} />
          </div>
          <div>
            <label className="mb-1 block text-sm">Company</label>
            <Input
              name="company_name"
              defaultValue={distributor.company_name || ""}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm">Address</label>
            <Input name="address" defaultValue={distributor.address || ""} />
          </div>
          {error ? (
            <p className="sm:col-span-2 text-sm text-red-600">{error}</p>
          ) : null}
          <Button type="submit" disabled={pending}>
            Save
          </Button>
        </form>
      ) : null}
    </Card>
  );
}
