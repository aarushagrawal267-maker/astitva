"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
export function ContactForm() {
  const [sent, setSent] = useState(false);
  if (sent) return <p role="status">Thank you. Messaging opens when the house launches; nothing was sent in this preview.</p>;
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
      <label className="grid gap-1">Name<input name="name" required autoComplete="name" className="border border-line p-2" /></label>
      <label className="grid gap-1">Email<input name="email" type="email" required autoComplete="email" className="border border-line p-2" /></label>
      <label className="grid gap-1">Message<textarea name="message" required rows={6} className="border border-line p-2" /></label>
      <Button type="submit">Send message</Button>
    </form>
  );
}
