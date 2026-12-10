import { REPLY_WINDOW } from "@/messages/en/shell";

/** The life of a commission, from request to the door: the tracking timeline and the list beside it on /track. */
export const STAGES = [
  { name: "Request received", note: `The house has your request and writes within ${REPLY_WINDOW.clientCare} to confirm it.` },
  { name: "With the maker", note: "Your maker has begun. Notes and photographs follow from the workshop." },
  { name: "Signed and certified", note: "The piece is checked, signed, numbered and issued its certificate of provenance." },
  { name: "Dispatched", note: "It leaves insured, with a tracking link from the courier." },
  { name: "Delivered", note: "Signed for at your door." },
] as const;
