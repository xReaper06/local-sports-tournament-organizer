"use client";

import { ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { useAppDatabase } from "@/providers/app-provider";

const pageNames: Record<string, string> = {
  dashboard: "Dashboard", tournaments: "Tournaments", teams: "Teams",
  matches: "Matches", brackets: "Brackets", standings: "Standings", reports: "Reports", settings: "Settings",
};

export default function AppHeader() {
  const pathname = usePathname();
  const { database } = useAppDatabase();
  const section = pathname.split("/").filter(Boolean)[0] ?? "dashboard";
  return <header className="topbar"><div className="breadcrumb"><span>{database.settings.organizationName}</span><ChevronRight size={14} /><strong>{pageNames[section] ?? "Dashboard"}</strong></div><div className="topbar-actions"><span className="workspace-badge"><span /> ORGANIZER WORKSPACE</span><span className="topbar-divider" /><span className="profile-avatar top-avatar">RO</span></div></header>;
}