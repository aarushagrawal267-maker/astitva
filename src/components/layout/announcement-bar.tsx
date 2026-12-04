"use client";

/**
 * Announcement bar (§4.8): off by default; one factual service notice at a time from Setting; never
 * discounts, urgency or countdowns. 36 px above the masthead; it scrolls away and never sticks.
 * Dismissible per message (remembered on this device). Suppressed on /verify* and in the Viewing Room
 * by the caller not rendering it.
 */
import NextLink from "next/link";
import { useEffect, useState } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { shellCopy } from "@/messages/en/shell";
import type { Announcement } from "./types";

const STORAGE_KEY = "astitva.announcement.dismissed";

function readDismissed(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function AnnouncementBar({ announcement }: { announcement: Announcement }) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Reading storage after mount keeps the server HTML identical for every visitor.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from localStorage
    if (readDismissed() === announcement.id) setDismissed(true);
  }, [announcement.id]);

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, announcement.id);
    } catch {
      /* storage unavailable: dismissed for this view only */
    }
  };

  return (
    <aside className="announcement-bar" aria-label="Notice" hidden={dismissed}>
      <p>
        {announcement.message}
        {announcement.link ? (
          <>
            {" "}
            <NextLink href={announcement.link.href} prefetch={false} className="link">
              {announcement.link.label}
            </NextLink>
          </>
        ) : null}
      </p>
      <button type="button" className="announcement-bar__dismiss" onClick={dismiss} aria-label={shellCopy.announcementDismiss}>
        <CloseIcon width={20} height={20} />
      </button>
    </aside>
  );
}
