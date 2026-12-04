"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { DemoAddress } from "./demo-data";

/** Addresses in the preview: add and remove on screen only; nothing is sent anywhere. */
export function AddressesEditor({ initial }: { initial: DemoAddress[] }) {
  const [addresses, setAddresses] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    const next: Record<string, string> = {};
    if (!get("name")) next.name = "Enter the name of the person receiving the piece.";
    if (!get("line1")) next.line1 = "Enter the first line of the address.";
    if (!get("city")) next.city = "Enter the town or city.";
    if (!/^\d{6}$/.test(get("postcode"))) next.postcode = "Enter a six-digit PIN code, for example 110003.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setAddresses((list) => [
      ...list,
      {
        id: `addr-${Date.now()}`,
        label: get("label") || "Address",
        name: get("name"),
        lines: [get("line1")],
        city: get("city"),
        postcode: get("postcode"),
        country: "India",
        phone: get("phone"),
        isDefault: false,
      },
    ]);
    setAdding(false);
    setStatus("Address added. In the preview it stays on this page only.");
  }

  return (
    <div className="grid gap-10">
      <p role="status" className="type-small text-success">
        {status}
      </p>
      <ul className="grid gap-px border-t border-line sm:grid-cols-2" data-testid="address-list">
        {addresses.map((a) => (
          <li key={a.id} className="grid gap-2 border-b border-line py-6 sm:pr-8">
            <p className="type-label text-text-muted">
              {a.label}
              {a.isDefault ? " · Default for delivery" : ""}
            </p>
            <address className="type-body not-italic" translate="no">
              {a.name}
              <br />
              {a.lines.join(", ")}
              <br />
              {a.city} {a.postcode}
              <br />
              {a.country}
            </address>
            {!a.isDefault ? (
              <button
                type="button"
                className="btn btn-secondary justify-self-start"
                onClick={() => {
                  setAddresses((list) => list.filter((x) => x.id !== a.id));
                  setStatus("Address removed.");
                }}
              >
                Remove {a.label}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {adding ? (
        <form noValidate onSubmit={onSubmit} className="grid max-w-[34rem] gap-6" aria-labelledby="add-address-heading">
          <h2 id="add-address-heading" className="type-h3">
            A new address
          </h2>
          <Field label="Label" optional hint="For example Home or Studio">
            <Input name="label" />
          </Field>
          <Field label="Full name" required error={errors.name}>
            <Input name="name" autoComplete="name" />
          </Field>
          <Field label="Address" required error={errors.line1}>
            <Input name="line1" autoComplete="address-line1" />
          </Field>
          <Field label="Town or city" required error={errors.city}>
            <Input name="city" autoComplete="address-level2" />
          </Field>
          <Field label="PIN code" required error={errors.postcode}>
            <Input name="postcode" inputMode="numeric" autoComplete="postal-code" />
          </Field>
          <Field label="Phone" optional hint="Only for the courier">
            <Input name="phone" type="tel" autoComplete="tel" />
          </Field>
          <div className="flex flex-wrap gap-4">
            <Button type="submit">Save address</Button>
            <Button type="button" variant="secondary" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="secondary" className="justify-self-start" onClick={() => setAdding(true)}>
          Add an address
        </Button>
      )}
    </div>
  );
}
