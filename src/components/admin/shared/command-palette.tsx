"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { AdminNavGroup } from "./nav";

interface PaletteOption {
  key: string;
  label: string;
  hint: string;
  href: string;
}

/**
 * Identifier shapes staff paste most often (§15.1): order number, creation serial and certificate
 * public code. Each jumps to the owning module's list, pre-filtered.
 */
export function identifierRoutes(query: string): PaletteOption[] {
  const q = query.trim().toUpperCase();
  const out: PaletteOption[] = [];
  if (/^AST-[0-9A-HJKMNP-TV-Z]{8}$/.test(q)) {
    out.push({ key: "order", label: `Order ${q}`, hint: "Orders", href: `/admin/orders?q=${encodeURIComponent(q)}` });
  }
  if (/^AST-[A-Z]{2,6}-\d{4}-\d{5}$/.test(q)) {
    out.push({ key: "serial", label: `Creation ${q}`, hint: "Certificates", href: `/admin/certificates?q=${encodeURIComponent(q)}` });
  }
  if (/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z*~$=U]$/.test(q)) {
    out.push({ key: "public-code", label: `Certificate ${q}`, hint: "Certificates", href: `/admin/certificates?q=${encodeURIComponent(q)}` });
  }
  return out;
}

/**
 * Cmd/Ctrl+K command palette (§15.1): jump to any module the actor may use, or to a record by its
 * identifier. A combobox with a listbox; arrow keys move, Enter opens, Esc closes.
 */
export function CommandPalette({ nav }: { nav: readonly AdminNavGroup[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((v) => !v);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const options = useMemo<PaletteOption[]>(() => {
    const q = query.trim().toLowerCase();
    const modules = nav.flatMap((group) =>
      group.items
        .filter((item) => !q || [item.label, group.label, ...(item.keywords ?? [])].some((word) => word.toLowerCase().includes(q)))
        .map((item) => ({ key: item.key, label: item.label, hint: group.label, href: item.href })),
    );
    return [...identifierRoutes(query), ...modules].slice(0, 30);
  }, [nav, query]);

  const go = (option: PaletteOption | undefined) => {
    if (!option) return;
    setOpen(false);
    setQuery("");
    router.push(option.href);
  };

  return (
    <>
      <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)} aria-keyshortcuts="Control+K Meta+K">
        Jump to… <span className="admin-kbd" aria-hidden="true">Ctrl K</span>
      </button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <DialogContent title="Jump to" description="Type a module name, an order number, a creation serial or a certificate code.">
          <input
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={options[active] ? `${listId}-${options[active].key}` : undefined}
            aria-label="Search modules and identifiers"
            className="input"
            value={query}
            autoComplete="off"
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((i) => Math.min(options.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(options[active]);
              }
            }}
          />
          <ul id={listId} role="listbox" aria-label="Results" className="admin-palette-list">
            {options.length === 0 ? (
              <li role="option" aria-selected="false" aria-disabled="true" className="admin-palette-option admin-muted">
                No match
              </li>
            ) : (
              options.map((option, index) => (
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- keyboard selection is handled by the combobox input above (aria-activedescendant); the click is the pointer path.
                <li
                  key={option.key}
                  id={`${listId}-${option.key}`}
                  role="option"
                  aria-selected={index === active}
                  className="admin-palette-option"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => go(option)}
                >
                  <span>{option.label}</span>
                  <span className="admin-muted">{option.hint}</span>
                </li>
              ))
            )}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
