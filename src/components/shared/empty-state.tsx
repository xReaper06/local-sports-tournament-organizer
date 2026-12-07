import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export default function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description: string; action?: ReactNode }) {
  return <div className="bracket-empty"><span className="bracket-empty-icon"><Icon size={24} /></span><h2>{title}</h2><p>{description}</p>{action && <div className="bracket-empty-actions">{action}</div>}</div>;
}