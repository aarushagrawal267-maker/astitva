import type { Metadata } from "next";
import { COLLABORATION_COPY, CollaborationTabs } from "@/components/collaborations";
import "@/components/collaborations/collaborations.css";

export const metadata: Metadata = {
  title: "Collaborations",
  description: COLLABORATION_COPY.metaDescription,
  alternates: { canonical: "/collaborations" },
};

/**
 * Collaborations (founder changes 10 Dec, §7): one burgundy band with the heading, the intro and three
 * tabs (artisan or group, buyer, organisation), each with its own form that emails the house.
 */
export default function CollaborationsPage() {
  return (
    <section className="collab" aria-labelledby="collab-h">
      <div className="sys-page">
        <div className="collab__inner">
          <p className="collab__label">{COLLABORATION_COPY.label}</p>
          <h1 id="collab-h" className="collab__heading">
            {COLLABORATION_COPY.heading}
          </h1>
          <p className="collab__intro">{COLLABORATION_COPY.intro}</p>
          <CollaborationTabs />
        </div>
      </div>
    </section>
  );
}
