import type { ReactNode } from "react";

interface BadgeProps {
  children: ReactNode;
  tone?: "default" | "accent" | "soft";
  className?: string;
}

const tones: Record<NonNullable<BadgeProps["tone"]>, string> = {
  default: "border-border bg-background text-muted",
  accent: "border-transparent bg-accent-soft text-accent",
  soft: "border-transparent bg-relief/30 text-foreground",
};

export function Badge({ children, tone = "default", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center border px-2.5 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
