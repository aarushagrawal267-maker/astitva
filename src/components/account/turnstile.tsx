"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef } from "react";

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileRenderOptions {
  sitekey: string;
  action?: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "flexible" | "compact";
  appearance?: "always" | "execute" | "interaction-only";
  "response-field-name"?: string;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string | undefined;
  remove: (widgetId: string) => void;
}

function api(): TurnstileApi | undefined {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile;
}

/**
 * Cloudflare Turnstile on public forms (§6.4, §10.5). Rendered only when a site key is configured; the
 * widget adds a hidden `cf-turnstile-response` field to the surrounding form, which the Server Action
 * verifies. "interaction-only" keeps it out of sight unless Cloudflare needs the visitor to act.
 * Explicit rendering, so it also mounts after a client-side navigation.
 */
export function Turnstile({ siteKey, action }: { siteKey: string; action: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);

  const mount = useCallback(() => {
    const turnstile = api();
    const node = ref.current;
    if (!turnstile || !node || widgetId.current) return;
    widgetId.current = turnstile.render(node, {
      sitekey: siteKey,
      action,
      theme: "light",
      size: "flexible",
      appearance: "interaction-only",
      "response-field-name": "cf-turnstile-response",
    });
    if (widgetId.current) node.dataset["turnstileId"] = widgetId.current;
  }, [siteKey, action]);

  useEffect(() => {
    mount();
    return () => {
      const id = widgetId.current;
      widgetId.current = undefined;
      if (id) api()?.remove(id);
    };
  }, [mount]);

  return (
    <>
      <div ref={ref} className="min-h-0 empty:hidden" data-turnstile="" />
      <Script src={SCRIPT_SRC} strategy="afterInteractive" onReady={mount} />
    </>
  );
}
