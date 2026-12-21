import Link from "next/link";

type BusinessCardProps = {
  businessName?: string | null;
  subtitle?: string;
};

export function BusinessCard({
  businessName,
  subtitle = "Business profile",
}: BusinessCardProps) {
  return (
    <Link
      aria-label={`${subtitle}: ${businessName ?? "no business selected"}`}
      className="business-card"
      href="/legal/business-profile"
    >
      <span className="business-card-name">
        {businessName ?? "No business selected"}
      </span>
      <span className="business-card-subtitle">{subtitle}</span>
    </Link>
  );
}
