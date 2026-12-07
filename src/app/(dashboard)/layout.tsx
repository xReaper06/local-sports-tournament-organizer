import type { ReactNode } from "react";
import AppHeader from "@/components/layout/app-header";
import AppSidebar from "@/components/layout/app-sidebar";
import StorageNotice from "@/components/shared/storage-notice";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <div className="app-shell"><AppSidebar /><main className="main-area"><AppHeader /><StorageNotice />{children}</main></div>;
}