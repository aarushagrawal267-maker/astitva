/**
 * The three Collaborations forms (founder changes 10 Dec, §7): who the visitor is, the fields asked of
 * them, and the button label. Labels are the keys of the email the house receives, so they read plainly.
 */
import { REPLY_WINDOW } from "@/messages/en/shell";

export type CollaborationTabId = "artisan" | "buyer" | "organisation";

/** Shared by every field: `errorRequired` is the sentence shown when a required answer is left empty. */
interface FieldBase {
  name: string;
  label: string;
  required: boolean;
  hint?: string;
  errorRequired?: string;
}

export type CollaborationField =
  | (FieldBase & { kind: "text" | "email" | "tel"; autoComplete?: string })
  | (FieldBase & { kind: "textarea" })
  | (FieldBase & { kind: "select"; options: readonly string[] });

/** A line of text with links in it: plain strings and { label, href } runs, read in order. */
export type RichLine = ReadonlyArray<string | { label: string; href: string }>;

export interface CollaborationTab {
  id: CollaborationTabId;
  /** The tab's label. */
  label: string;
  /** Short name used in the email subject: "Collaboration — Buyer — Asha Rao". */
  subjectLabel: string;
  /** The field whose value names the sender in the subject. */
  nameField: string;
  fields: readonly CollaborationField[];
  submitLabel: string;
  /** How soon the house replies to this kind of submission, shown once it is sent. */
  responseTime: string;
  /** A short pointer shown above the fields (e.g. the Maker Charter, or Collections for a single piece). */
  lead?: RichLine;
  /** A line shown above the button and repeated once the form is sent. */
  note?: RichLine;
}

const HOUSE_EMAIL = "astitva.india23@gmail.com";
const WHATSAPP = { label: "WhatsApp +91 74898 32460", href: "https://wa.me/917489832460" } as const;

export const COLLABORATION_COPY = {
  heading: "Let's build something the world remembers.",
  intro: "Tell us who you are. Our team reviews every submission and replies within 5 working days.",
  tablistLabel: "Who you are",
  metaDescription:
    "Artisans and groups, buyers, and organisations: tell ASTITVA who you are. Our team reviews every submission and replies within 5 working days.",
} as const;

export const ORGANISATION_TYPES = ["NGO", "Government", "Corporate", "Institution", "Other"] as const;
export const FILLED_IN_BY = ["The artisan", "A family member", "A cluster coordinator", "Someone else helping"] as const;
export const CALL_LANGUAGES = ["Hindi", "English", "Bengali", "Odia", "Kannada", "Other"] as const;

export const COLLABORATION_TABS: readonly CollaborationTab[] = [
  {
    id: "artisan",
    label: "I am an artisan or group",
    subjectLabel: "Artisan or group",
    nameField: "name",
    submitLabel: "Register to collaborate",
    responseTime: `Within ${REPLY_WINDOW.collaborations}`,
    lead: [
      "A family member or cluster coordinator may fill this in for the maker. ",
      { label: "Read the Maker Charter", href: "/house/charter" },
    ],
    note: [
      "After you send this, please share photographs of your work on ",
      WHATSAPP,
      " or by email to ",
      { label: HOUSE_EMAIL, href: `mailto:${HOUSE_EMAIL}` },
      ".",
    ],
    fields: [
      {
        name: "name",
        label: "Full name or group name",
        kind: "text",
        required: true,
        autoComplete: "name",
        errorRequired: "Enter your full name or the name of your group.",
      },
      { name: "filledBy", label: "You are filling this in as", kind: "select", required: false, options: FILLED_IN_BY },
      { name: "craft", label: "Craft or art form", kind: "text", required: true, errorRequired: "Enter your craft or art form." },
      {
        name: "place",
        label: "Village, district, state",
        kind: "text",
        required: true,
        errorRequired: "Enter your village, district and state.",
      },
      {
        name: "experience",
        label: "Years of practice or number of artisans",
        kind: "text",
        required: true,
        hint: "For example: 14 artisans, 20 years.",
        errorRequired: "Enter your years of practice or the number of artisans.",
      },
      {
        name: "capacity",
        label: "Monthly production capacity",
        kind: "text",
        required: true,
        hint: "For example: 200 small pieces or 25 large pieces a month.",
        errorRequired: "Enter how many pieces you can make in a month.",
      },
      {
        name: "phone",
        label: "Phone or WhatsApp",
        kind: "tel",
        required: true,
        autoComplete: "tel",
        errorRequired: "Enter a phone or WhatsApp number.",
      },
      { name: "email", label: "Email", kind: "email", required: false, autoComplete: "email" },
      { name: "language", label: "Language for our call", kind: "select", required: false, options: CALL_LANGUAGES },
      {
        name: "about",
        label: "About your work and your goals",
        kind: "textarea",
        required: true,
        errorRequired: "Tell us about your work and your goals.",
      },
    ],
  },
  {
    id: "buyer",
    label: "I am a buyer",
    subjectLabel: "Buyer",
    nameField: "name",
    submitLabel: "Send buyer enquiry",
    responseTime: `Within ${REPLY_WINDOW.clientCare}`,
    lead: ["Buying a single piece? ", { label: "Browse Collections", href: "/collections" }],
    fields: [
      { name: "name", label: "Full name", kind: "text", required: true, autoComplete: "name", errorRequired: "Enter your full name." },
      { name: "company", label: "Company", kind: "text", required: false, autoComplete: "organization" },
      { name: "country", label: "Country", kind: "text", required: true, autoComplete: "country-name", errorRequired: "Enter your country." },
      {
        name: "phone",
        label: "Phone or WhatsApp",
        kind: "tel",
        required: true,
        autoComplete: "tel",
        errorRequired: "Enter a phone or WhatsApp number.",
      },
      { name: "email", label: "Email", kind: "email", required: true, autoComplete: "email", errorRequired: "Enter your email address." },
      {
        name: "looking",
        label: "What you are looking for",
        hint: "Categories, quantities, timelines.",
        kind: "textarea",
        required: true,
        errorRequired: "Tell us what you are looking for.",
      },
    ],
  },
  {
    id: "organisation",
    label: "I represent an organisation",
    subjectLabel: "Organisation",
    nameField: "organisation",
    submitLabel: "Send proposal",
    responseTime: `Within ${REPLY_WINDOW.clientCare}`,
    fields: [
      {
        name: "organisation",
        label: "Organisation name",
        kind: "text",
        required: true,
        autoComplete: "organization",
        errorRequired: "Enter the name of your organisation.",
      },
      {
        name: "contact",
        label: "Your name and role",
        kind: "text",
        required: true,
        autoComplete: "name",
        errorRequired: "Enter your name and role.",
      },
      {
        name: "type",
        label: "Type",
        kind: "select",
        required: true,
        options: ORGANISATION_TYPES,
        errorRequired: "Choose the type of organisation.",
      },
      { name: "country", label: "Country", kind: "text", required: true, autoComplete: "country-name", errorRequired: "Enter your country." },
      { name: "phone", label: "Phone", kind: "tel", required: true, autoComplete: "tel", errorRequired: "Enter a phone number." },
      { name: "email", label: "Email", kind: "email", required: true, autoComplete: "email", errorRequired: "Enter your email address." },
      {
        name: "proposal",
        label: "How you would like to work together",
        kind: "textarea",
        required: true,
        errorRequired: "Tell us how you would like to work together.",
      },
    ],
  },
];

/** Reads a tab id from "?as=buyer" or "#buyer"; null when the address names no tab. */
export function tabFromLocation(search: string, hash: string): CollaborationTabId | null {
  const wanted = new URLSearchParams(search).get("as") ?? hash.replace(/^#/, "");
  return COLLABORATION_TABS.some((t) => t.id === wanted) ? (wanted as CollaborationTabId) : null;
}

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const PHONE = /^\+?[\d\s()-]{7,}$/;

/** Browser-side validation: one message per field that needs attention, keyed by field name. */
export function validateCollaboration(
  fields: readonly CollaborationField[],
  values: Record<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const value = (values[f.name] ?? "").trim();
    if (!value) {
      if (f.required) errors[f.name] = f.errorRequired ?? (f.kind === "select" ? `Choose an answer for “${f.label}”.` : `Answer “${f.label}”.`);
      continue;
    }
    if (f.kind === "email" && !EMAIL.test(value)) errors[f.name] = "Enter an email address in the form name@example.com.";
    else if (f.kind === "tel" && (!PHONE.test(value) || value.replace(/\D/g, "").length < 7))
      errors[f.name] = "Enter a phone number with country code, for example +91 98200 00000.";
    else if (f.kind === "select" && !f.options.includes(value)) errors[f.name] = f.errorRequired ?? `Choose an answer for “${f.label}”.`;
  }
  return errors;
}
