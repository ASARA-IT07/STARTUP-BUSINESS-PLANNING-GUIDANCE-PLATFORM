type PageTitleProps = {
  eyebrow?: string;
  title: string;
  description: string;
};

export function PageTitle({
  eyebrow = "Legal workspace",
  title,
  description,
}: PageTitleProps) {
  return (
    <header className="page-title">
      <p className="page-eyebrow">{eyebrow}</p>
      <h2 className="page-heading">{title}</h2>
      <p className="page-description">{description}</p>
    </header>
  );
}
