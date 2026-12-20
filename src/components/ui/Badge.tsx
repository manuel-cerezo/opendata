import type { ReactNode } from "react";

interface BadgeProps {
  children: ReactNode;
  tone?: "default" | "accent";
  className?: string;
}

/** Savia's badge (sv-badge): neutral, or soft accent for the sectors. */
export function Badge({ children, tone = "default", className = "" }: BadgeProps) {
  return <span className={`sv-badge ${tone === "accent" ? "sv-badge--accent" : ""} ${className}`}>{children}</span>;
}
