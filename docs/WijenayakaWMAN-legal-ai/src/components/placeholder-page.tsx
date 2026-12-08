import Link from "next/link";
import { ArrowLeft, Clock3 } from "lucide-react";
import { PageTitle } from "@/components/page-title";

type PlaceholderPageProps = {
  title: string;
  description: string;
  eyebrow?: string;
  backHref?: string;
  backLabel?: string;
};

export function PlaceholderPage({
  title,
  description,
  eyebrow,
  backHref = "/legal/overview",
  backLabel = "Return to overview",
}: PlaceholderPageProps) {
  return (
    <>
      <PageTitle
        eyebrow={eyebrow}
        title={title}
        description={description}
      />
      <section
        aria-labelledby="not-available-title"
        className="content-card placeholder-card"
      >
        <span className="placeholder-symbol" aria-hidden="true">
          <Clock3 size={25} strokeWidth={1.7} />
        </span>
        <h2 className="placeholder-heading" id="not-available-title">
          Not Available Yet
        </h2>
        <p className="placeholder-copy">
          This section is not part of the initial frontend preview. Its content
          and functionality can be added in a later phase.
        </p>
        <Link className="placeholder-home-link" href={backHref}>
          <ArrowLeft size={15} aria-hidden="true" />
          {backLabel}
        </Link>
      </section>
    </>
  );
}
