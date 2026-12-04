"use client";
/**
 * Ship-to / currency (RESTRUCTURE_PLAN §1: it lives in the footer). Frontend-only: India and INR
 * only, said plainly. A disclosure that opens in place, never a floating pop-up.
 */
import { useId, useState } from "react";

export function ShipToSelector() {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="shipto">
      <p className="shipto__current">
        <span className="shipto__label">Ship to</span>
        <span>India · ₹ INR</span>
      </p>
      <button type="button" className="shipto__change" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {open ? "Close" : "Change"}
      </button>
      <p id={id} className="shipto__note" hidden={!open}>
        Pieces ship within India, priced in Indian rupees with taxes included. Other destinations open later; this preview is not yet
        connected to payment.
      </p>
    </div>
  );
}
