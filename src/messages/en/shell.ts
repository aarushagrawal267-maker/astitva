/**
 * Microcopy for the public shell and the system pages (§4, §5B.17). The house voice: literal and quiet,
 * verb first, sentence case, no "!", apologise only for our own faults and always say what happens next.
 * Banned: exquisite, curated, luxurious, premium, handpicked, timeless, treasure, unique, hurry,
 * "only N left", ethnic, exotic, primitive, rustic, and "authentic" on its own.
 */

export const shellCopy = {
  skipLink: "Skip to content",
  homeLabel: "Astitva, home",
  primaryNavLabel: "Main",
  footerNavLabel: "Site",
  menu: "Menu",
  close: "Close",
  allMenus: "All menus",
  search: "Search",
  account: "Account",
  accountMenuLabel: "Account",
  bag: "Bag",
  bagAccessible: (count: number) => (count === 1 ? "Bag, 1 item" : `Bag, ${count} items`),
  accountUnread: (count: number) => (count === 1 ? "Account, 1 new letter" : `Account, ${count} new letters`),
  returnToTop: "Return to top",
  viewingPreferences: "Viewing preferences",
  cookieSettings: "Cookie settings",
  whereNextLabel: "Where next",
  customerCareHeading: "Customer care & grievance officer",
  customerCareFields: {
    phone: "Telephone",
    email: "Email",
    hours: "Hours",
  },
  newsletterHeading: "Letters from the house",
  newsletterIntro: "A letter when a new craft or maker joins the house. Confirm by email; leave with one click.",
  announcementDismiss: "Dismiss this notice",
} as const;

/**
 * How long the house takes to reply, per channel: one promise, written once, used by every page that
 * states it. Client care, gifting and bespoke reply within two working days; Collaborations keeps the
 * founder's "5 working days" (her own wording on that page).
 */
export const REPLY_WINDOW = {
  clientCare: "two working days",
  gifting: "two working days",
  bespoke: "two working days",
  collaborations: "5 working days",
} as const;

export type ReplyChannel = keyof typeof REPLY_WINDOW;

export const shopShellCopy = {
  back: "Back to the bag",
  help: "Questions? Contact client care",
  helpShort: "Contact",
  footerLinks: [
    { label: "Terms of sale", href: "/legal/terms" },
    { label: "Privacy", href: "/legal/privacy" },
    { label: "Returns & cancellations", href: "/legal/returns-and-cancellations" },
    { label: "Contact", href: "/contact" },
  ],
} as const;

export const consentCopy = {
  title: "Cookies on this site",
  body: "We use the cookies the site needs to work. With your permission we also count which pages are read, with no advertising cookies. Nothing optional loads until you choose.",
  /** Below 40rem the panel is kept short so it never covers a page's own buttons for long. */
  bodyShort: "We use the cookies the site needs. With your permission we also count which pages are read; no advertising.",
  acceptAll: "Accept all",
  rejectNonEssential: "Reject non-essential",
  choose: "Choose",
  save: "Save choices",
  necessaryLabel: "Strictly necessary",
  necessaryHint: "Always on. Sign-in and your bag.",
  analyticsLabel: "Analytics",
  analyticsHint: "Counts which pages are read, so we can improve them. No advertising.",
  policyLink: { label: "Cookie notice", href: "/legal/cookies" },
  saved: "Your cookie choices are saved.",
} as const;

/** The 404 (§4.12, §5B.15): "Nothing stands here now", never "niche". */
export const notFoundCopy = {
  metaTitle: "Page not found",
  kicker: "Page not found",
  heading: "Nothing stands here now.",
  body: "What you were looking for has moved, or the address is not quite right. Search the house, or begin from one of these.",
  searchLabel: "Search the house",
  searchButton: "Search",
  linksHeading: "Begin again",
  links: [
    { label: "See all pieces", href: "/collections/all" },
    { label: "Browse by craft", href: "/collections#crafts" },
    { label: "Verify a piece", href: "/verify" },
    { label: "Return to the home page", href: "/" },
  ],
} as const;

/** The 500 (§4.12): apology for our own fault, retry, and a reference that matches the server log. */
export const errorCopy = {
  metaTitle: "Something went wrong",
  kicker: "Something went wrong",
  heading: "This page did not load.",
  body: "The fault is ours, not yours. Try again; if it happens again, write to client care and quote the reference below so we can find exactly what went wrong.",
  retry: "Try again",
  retrying: "Trying again…",
  referenceLabel: "Reference",
  noReference: "No reference was recorded for this error. Tell us the page address and the time instead.",
  contact: { label: "Contact client care", href: "/contact" },
  home: { label: "Return to the home page", href: "/" },
} as const;

/** Maintenance (§4.12): return time and contact. The return time arrives as ?until= from the edge rule. */
export const maintenanceCopy = {
  metaTitle: "Planned maintenance",
  kicker: "Planned maintenance",
  heading: "The house is closed for a short while.",
  body: "We are carrying out planned work on the site. Nothing needs doing on your side.",
  returnAt: (when: string) => `We expect to be back by ${when} (India time).`,
  returnUnknown: "We will be back as soon as the work is finished. This page shows the return time once it is set.",
  contactHeading: "If you need us now",
  contactBody: "Write to client care and we will reply once the work is finished.",
} as const;

/** Phase-1 Home foundation (§3.2 chapters 1–2). Only approved promise wording; no counts, no names. */
export const homeCopy = {
  metaTitle: "Identity, made by hand",
  metaDescription: "Handmade in India by the workshops that practise each craft: signed, numbered and traceable for life. Delivered across India; worldwide delivery opens soon.",
  tagline: "हर हुनर का अपना अस्तित्व",
  heading: "Identity, made by hand.",
  promise: "Handmade in India by the workshops that practise each craft: signed, numbered and traceable for life. Delivered across India; worldwide delivery opens soon.",
  transliteration: "Har Hunar Ka Apna Astitva",
  meaning: "Every craft has its own identity.",
  promiseLabel: "The promise",
  /** Typographic cells only: in House mode they link to records once /authenticity and /house/charter exist. */
  cells: ["Signed", "Numbered", "Traceable", "Fairly paid"],
  preparing: "The house is preparing its first collection.",
} as const;
