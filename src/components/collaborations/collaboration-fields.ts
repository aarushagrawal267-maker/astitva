/**
 * The three Collaborations forms (founder changes 10 Dec, §7): who the visitor is, the fields asked of
 * them, and the button label. Labels are the keys of the email the house receives, so they read plainly.
 */

export type CollaborationTabId = "artisan" | "buyer" | "organisation";

export type CollaborationField =
  | {
      name: string;
      label: string;
      kind: "text" | "email" | "tel";
      required: boolean;
      autoComplete?: string;
      hint?: string;
    }
  | { name: string; label: string; kind: "textarea"; required: boolean; hint?: string }
  | { name: string; label: string; kind: "select"; required: boolean; options: readonly string[]; hint?: string };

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
  /** A line shown above the button. */
  note?: string;
}

export const COLLABORATION_COPY = {
  label: "Collaborations",
  heading: "Let's build something the world remembers.",
  intro: "Tell us who you are. Our team reviews every submission and replies within 5 working days.",
  tablistLabel: "Who you are",
  responseTime: "Within 5 working days",
  metaDescription:
    "Artisans and groups, buyers, and organisations: tell ASTITVA who you are. Our team reviews every submission and replies within 5 working days.",
} as const;

export const ORGANISATION_TYPES = ["NGO", "Government", "Corporate", "Institution", "Other"] as const;

export const COLLABORATION_TABS: readonly CollaborationTab[] = [
  {
    id: "artisan",
    label: "I am an artisan or group",
    subjectLabel: "Artisan or group",
    nameField: "name",
    submitLabel: "Register to collaborate",
    note: "After you send this, please share photos of your products by WhatsApp or email.",
    fields: [
      { name: "name", label: "Full name or group name", kind: "text", required: true, autoComplete: "name" },
      { name: "craft", label: "Craft or art form", kind: "text", required: true },
      { name: "place", label: "Village, district, state", kind: "text", required: true },
      { name: "experience", label: "Years of practice or number of artisans", kind: "text", required: true },
      { name: "capacity", label: "Monthly production capacity", kind: "text", required: true },
      { name: "phone", label: "Phone or WhatsApp", kind: "tel", required: true, autoComplete: "tel" },
      { name: "email", label: "Email", kind: "email", required: false, autoComplete: "email" },
      { name: "about", label: "About your work and your goals", kind: "textarea", required: true },
    ],
  },
  {
    id: "buyer",
    label: "I am a buyer",
    subjectLabel: "Buyer",
    nameField: "name",
    submitLabel: "Send buyer enquiry",
    fields: [
      { name: "name", label: "Full name", kind: "text", required: true, autoComplete: "name" },
      { name: "company", label: "Company", kind: "text", required: false, autoComplete: "organization" },
      { name: "country", label: "Country", kind: "text", required: true, autoComplete: "country-name" },
      { name: "phone", label: "Phone or WhatsApp", kind: "tel", required: true, autoComplete: "tel" },
      { name: "email", label: "Email", kind: "email", required: true, autoComplete: "email" },
      {
        name: "looking",
        label: "What you are looking for",
        hint: "Categories, quantities, timelines.",
        kind: "textarea",
        required: true,
      },
    ],
  },
  {
    id: "organisation",
    label: "I represent an organisation",
    subjectLabel: "Organisation",
    nameField: "organisation",
    submitLabel: "Send proposal",
    fields: [
      { name: "organisation", label: "Organisation name", kind: "text", required: true, autoComplete: "organization" },
      { name: "contact", label: "Your name and role", kind: "text", required: true, autoComplete: "name" },
      { name: "type", label: "Type", kind: "select", required: true, options: ORGANISATION_TYPES },
      { name: "country", label: "Country", kind: "text", required: true, autoComplete: "country-name" },
      { name: "phone", label: "Phone", kind: "tel", required: true, autoComplete: "tel" },
      { name: "email", label: "Email", kind: "email", required: true, autoComplete: "email" },
      { name: "proposal", label: "How you would like to work together", kind: "textarea", required: true },
    ],
  },
];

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
      if (f.required) errors[f.name] = f.kind === "select" ? `Choose ${f.label.toLowerCase()}.` : `Enter ${f.label.toLowerCase()}.`;
      continue;
    }
    if (f.kind === "email" && !EMAIL.test(value)) errors[f.name] = "Enter an email address in the form name@example.com.";
    else if (f.kind === "tel" && (!PHONE.test(value) || value.replace(/\D/g, "").length < 7))
      errors[f.name] = "Enter a phone number with country code, for example +91 98200 00000.";
    else if (f.kind === "select" && !f.options.includes(value)) errors[f.name] = `Choose ${f.label.toLowerCase()}.`;
  }
  return errors;
}
