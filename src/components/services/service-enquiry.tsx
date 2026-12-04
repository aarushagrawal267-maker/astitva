import type { ReactNode } from "react";
import { ServiceSection } from "./service-page";
import { EnquiryForm, type EnquiryField, type EnquiryKind } from "./enquiry-form";

export interface ServiceEnquiryProps {
  /** Anchor for links to the form, e.g. "enquire". */
  id?: string;
  title: string;
  intro?: ReactNode;
  kind: EnquiryKind;
  fields: readonly EnquiryField[];
  submitLabel: string;
  responseTime: string;
}

/**
 * The one enquiry block every service page ends in (RESTRUCTURE_PLAN §4): a sandstone Section with
 * the heading in the aside and the shared EnquiryForm in the main column. Only the fields and wording
 * change between Bespoke, Gifting, Trade and Partners.
 */
export function ServiceEnquiry({ id = "enquire", title, intro, kind, fields, submitLabel, responseTime }: ServiceEnquiryProps) {
  return (
    <ServiceSection id={id} tone="sandstone" title={title} {...(intro ? { intro } : {})}>
      <EnquiryForm kind={kind} fields={fields} submitLabel={submitLabel} responseTime={responseTime} />
    </ServiceSection>
  );
}
