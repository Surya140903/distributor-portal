"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import {
  createDistributor,
  updateDistributor,
  toggleDistributorActive,
  deleteDistributor,
} from "@/actions/distributors";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { User } from "@/lib/types";
import { LIMITS, sanitizePhoneInput } from "@/lib/validation";

function PhoneField({
  name = "phone",
  defaultValue = "",
  id,
}: {
  name?: string;
  defaultValue?: string;
  id?: string;
}) {
  const [value, setValue] = useState(defaultValue);

  return (
    <Input
      id={id}
      name={name}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder="+91 98765 43210"
      maxLength={16}
      value={value}
      onChange={(e) => setValue(sanitizePhoneInput(e.target.value))}
      pattern="^(\+?91[\s-]?)?[6-9]\d{9}$|^0?[6-9]\d{9}$"
      title="Enter a 10-digit Indian mobile number (optionally with +91)"
    />
  );
}

function DealerFormFields({
  mode,
  distributor,
}: {
  mode: "create" | "edit";
  distributor?: User;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {mode === "edit" && distributor ? (
        <>
          <input type="hidden" name="id" value={distributor.id} />
          <input
            type="hidden"
            name="is_active"
            value={String(distributor.is_active)}
          />
        </>
      ) : null}

      <div className={mode === "create" ? undefined : "sm:col-span-2"}>
        <label className="mb-1 block text-sm" htmlFor={`${mode}-full-name`}>
          Full name
        </label>
        <Input
          id={`${mode}-full-name`}
          name="full_name"
          required
          minLength={2}
          maxLength={LIMITS.fullName}
          pattern="[A-Za-z][A-Za-z0-9 .'-]*"
          title="Start with a letter. Numbers alone are not allowed."
          autoComplete="name"
          defaultValue={distributor?.full_name || ""}
        />
      </div>

      {mode === "create" ? (
        <div>
          <label className="mb-1 block text-sm" htmlFor="create-login-name">
            Login name
          </label>
          <Input
            id="create-login-name"
            name="login_name"
            required
            maxLength={LIMITS.loginName}
            pattern="[a-zA-Z0-9._-]+"
            title="Letters, numbers, dots, hyphens, and underscores"
            placeholder="dist4"
            autoComplete="username"
          />
        </div>
      ) : null}

      <div>
        <label className="mb-1 block text-sm" htmlFor={`${mode}-phone`}>
          Phone
        </label>
        <PhoneField
          key={`${mode}-${distributor?.id || "new"}-${distributor?.phone_number || ""}`}
          id={`${mode}-phone`}
          defaultValue={distributor?.phone_number || ""}
        />
        <p className="mt-1 text-xs text-slate-500">
          10-digit Indian mobile (optional +91)
        </p>
      </div>

      <div>
        <label className="mb-1 block text-sm" htmlFor={`${mode}-company`}>
          Company
        </label>
        <Input
          id={`${mode}-company`}
          name="company_name"
          maxLength={LIMITS.companyName}
          autoComplete="organization"
          defaultValue={distributor?.company_name || ""}
        />
      </div>

      <div className="sm:col-span-2">
        <label className="mb-1 block text-sm" htmlFor={`${mode}-address`}>
          Address
        </label>
        {mode === "create" ? (
          <Textarea
            id={`${mode}-address`}
            name="address"
            rows={2}
            maxLength={LIMITS.address}
          />
        ) : (
          <Input
            id={`${mode}-address`}
            name="address"
            maxLength={LIMITS.address}
            defaultValue={distributor?.address || ""}
          />
        )}
      </div>

      {mode === "create" ? (
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm" htmlFor="create-password">
            Temporary password
          </label>
          <Input
            id="create-password"
            name="password"
            type="password"
            required
            minLength={LIMITS.passwordMin}
            maxLength={LIMITS.passwordMax}
            autoComplete="new-password"
          />
        </div>
      ) : null}
    </div>
  );
}

export function CreateDistributorForm() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <div className="flex justify-end">
        <Button type="button" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Add dealer
        </Button>
      </div>

      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          setError(null);
        }}
        title="Add dealer"
        description="Create a dealer login and share credentials securely."
        size="lg"
      >
        <form
          key={open ? "create-open" : "create-closed"}
          className="space-y-4"
          action={(fd) => {
            setError(null);
            startTransition(async () => {
              const result = await createDistributor(fd);
              if (result.error) setError(result.error);
              else {
                setOpen(false);
              }
            });
          }}
        >
          <DealerFormFields mode="create" />
          {error ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Creating..." : "Create account"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function DistributorRow({
  distributor,
  canDelete = false,
}: {
  distributor: User;
  /** True when dealer has no orders / stock requests / payments. */
  canDelete?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const showDelete = !distributor.is_active && canDelete;

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-slate-900">
              {distributor.full_name}
            </h3>
            <span
              className={
                distributor.is_active
                  ? "rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"
                  : "rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
              }
            >
              {distributor.is_active ? "Active" : "Inactive"}
            </span>
          </div>
          <p className="text-sm text-slate-600">
            Login: <strong>{distributor.login_name}</strong>
          </p>
          <p className="text-sm text-slate-500">
            {distributor.phone_number || "No phone"} ·{" "}
            {distributor.company_name || "No company"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => setEditing(true)}
          >
            Edit
          </Button>
          {distributor.is_active ? (
            <Button
              type="button"
              variant="danger"
              disabled={pending}
              onClick={() => {
                setActionError(null);
                startTransition(async () => {
                  const result = await toggleDistributorActive(
                    distributor.id,
                    false
                  );
                  if (result?.error) setActionError(result.error);
                });
              }}
            >
              Deactivate
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setActionError(null);
                startTransition(async () => {
                  const result = await toggleDistributorActive(
                    distributor.id,
                    true
                  );
                  if (result?.error) setActionError(result.error);
                });
              }}
            >
              Activate
            </Button>
          )}
          {showDelete ? (
            <Button
              type="button"
              variant="danger"
              disabled={pending}
              onClick={() => {
                setActionError(null);
                setConfirmDelete(true);
              }}
            >
              Delete
            </Button>
          ) : null}
        </div>
      </div>

      {!distributor.is_active && !canDelete ? (
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Delete is hidden because this dealer has orders or history. Keep the
          account deactivated instead.
        </p>
      ) : null}

      {actionError ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {actionError}
        </p>
      ) : null}

      <Dialog
        open={editing}
        onClose={() => {
          setEditing(false);
          setError(null);
        }}
        title={`Edit ${distributor.full_name}`}
        description={`Login: ${distributor.login_name}`}
        size="md"
      >
        <form
          className="space-y-4"
          action={(fd) => {
            setError(null);
            startTransition(async () => {
              const result = await updateDistributor(fd);
              if (result.error) setError(result.error);
              else setEditing(false);
            });
          }}
        >
          <DealerFormFields mode="edit" distributor={distributor} />
          {error ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${distributor.full_name}?`}
        description="This permanently removes the unused dealer account. This cannot be undone."
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Login <strong>{distributor.login_name}</strong> will be removed.
          </p>
          {actionError ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {actionError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={pending}
              onClick={() => {
                setActionError(null);
                startTransition(async () => {
                  const result = await deleteDistributor(distributor.id);
                  if (result.error) {
                    setActionError(result.error);
                    return;
                  }
                  setConfirmDelete(false);
                });
              }}
            >
              {pending ? "Deleting..." : "Delete permanently"}
            </Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
}
