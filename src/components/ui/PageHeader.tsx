import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}

export function PageHeader({ title, description, children }: PageHeaderProps) {
  return (
    <div className="mb-8">
      <h1 className="text-4xl leading-[1.05] text-foreground md:text-5xl">{title}</h1>
      {description && (
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">{description}</p>
      )}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
