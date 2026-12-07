"use client";

import { Activity, BarChart3, CircleDot, FileText, GitFork, Settings, Swords, Trophy, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: Activity },
  { href: "/tournaments", label: "Tournaments", icon: Trophy },
  { href: "/teams", label: "Registration", icon: UsersRound },
  { href: "/matches", label: "Matches", icon: Swords },
  { href: "/brackets", label: "Brackets", icon: GitFork },
  { href: "/standings", label: "Standings", icon: BarChart3 },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function AppSidebar() {
  const pathname = usePathname();
  return (
    <>
      <aside className="sidebar">
        <Link className="brand" href="/dashboard">
          <span className="brand-mark"><CircleDot size={22} strokeWidth={2.5} /></span>
          <span className="brand-copy"><strong>court</strong>side<small>TOURNAMENT OFFICE</small></span>
        </Link>
        <div className="club-switcher" aria-label="Current organization"><span className="club-monogram">R</span><span className="club-copy"><strong>Riverside Club</strong><small>Organizer workspace</small></span></div>
        <p className="nav-caption">ORGANIZE</p>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
            return <Link aria-current={active ? "page" : undefined} className={`nav-item ${active ? "is-active" : ""}`} href={href} key={href}><Icon size={18} strokeWidth={1.8} /><span>{label}</span></Link>;
          })}
        </nav>
        <div className="sidebar-bottom"><div className="season-note"><span className="season-dot" /><div><small>WORKSPACE MODE</small><strong>Organizer access</strong></div></div><div className="profile-row"><span className="profile-avatar">RO</span><span className="profile-copy"><strong>Riverside Organizer</strong><small>Local device</small></span></div></div>
      </aside>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.slice(0, 5).map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return <Link aria-label={label} aria-current={active ? "page" : undefined} className={`mobile-nav-item ${active ? "is-active" : ""}`} href={href} key={href}><Icon size={19} /></Link>;
        })}
      </nav>
    </>
  );
}