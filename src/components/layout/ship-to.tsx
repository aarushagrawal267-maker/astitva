"use client";
/**
 * Ship-to / currency selector (§4.5). Frontend-only: visual, India and INR only, clearly labelled.
 */
import { useId, useState } from "react";

export function ShipToSelector() {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="relative">
      <button type="button" className="hdr-control" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span>India · ₹ INR</span>
      </button>
      {open ? (
        <div id={id} role="group" aria-label="Ship to and currency" className="shipto-pop">
          <p className="type-small">Ship to: India. Prices in Indian rupees (₹), taxes included.</p>
          <p className="type-small mt-2 text-teak">Other destinations open later. Preview — not yet connected.</p>
          <button type="button" className="link mt-3" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      ) : null}
    </div>
  );
}
