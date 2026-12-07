"use client";

import { Activity, ArrowRight, CalendarDays, Check, Clock3, MapPin, Trophy, UsersRound } from "lucide-react";
import Link from "next/link";
import EmptyState from "@/components/shared/empty-state";
import PageContainer from "@/components/layout/page-container";
import { formatDate } from "@/lib/utils";
import { useAppDatabase } from "@/providers/app-provider";

function displayDate(value: string) {
  return formatDate(value, "MMM D");
}

export default function DashboardPage() {
  const { database, isLoading } = useAppDatabase();
  const activeTournaments = database.tournaments.filter((tournament) => !["completed", "cancelled"].includes(tournament.status));
  const readyMatches = database.matches.filter((match) => ["ready", "in-progress"].includes(match.status));
  const completedMatches = database.matches.filter((match) => match.status === "completed").length;
  const teamNames = new Map(database.teams.map((team) => [team.id, team.name]));
  const activeMatch = readyMatches[0];

  if (isLoading) return <PageContainer><div className="dashboard-loading">Loading tournament workspace…</div></PageContainer>;

  if (database.tournaments.length === 0) return <PageContainer>
    <section className="page-heading"><div><p className="eyebrow">RIVERSIDE CLUB <span className="eyebrow-dash">/</span> ORGANIZER WORKSPACE</p><h1>Your tournament desk<span className="heading-period">.</span></h1><p className="heading-subtitle">Set up your first event to start registering players and organizing matches.</p></div></section>
    <EmptyState icon={Trophy} title="No tournaments yet" description="Create a tournament, add its divisions, and register participants. Your matches and standings will appear here." action={<Link className="primary-button" href="/tournaments"><Trophy size={15} /> Create first tournament</Link>} />
  </PageContainer>;

  return <PageContainer>
    <section className="page-heading"><div><p className="eyebrow">RIVERSIDE CLUB <span className="eyebrow-dash">/</span> ORGANIZER WORKSPACE</p><h1>Good morning<span className="heading-period">.</span></h1><p className="heading-subtitle">Here’s what’s happening across your tournaments.</p></div><Link className="primary-button" href="/tournaments"><Trophy size={16} /> New tournament</Link></section>
    <section className="stats-grid" aria-label="Tournament statistics"><article className="stat-block"><div className="stat-topline"><span>ACTIVE TOURNAMENTS</span><Trophy size={17} /></div><strong className="stat-value">{String(activeTournaments.length).padStart(2, "0")}</strong><span className="stat-foot">Registration or play in progress</span></article><article className="stat-block"><div className="stat-topline"><span>REGISTERED PLAYERS</span><UsersRound size={17} /></div><strong className="stat-value">{database.players.length}</strong><span className="stat-foot">Across all tournament divisions</span></article><article className="stat-block"><div className="stat-topline"><span>MATCHES TO PLAY</span><Activity size={17} /></div><strong className="stat-value">{readyMatches.length}</strong><span className="stat-foot"><span className="availability-dot" /> {completedMatches} results confirmed</span></article><article className="stat-block stat-highlight"><div className="stat-topline"><span>NEXT TOURNAMENT</span><CalendarDays size={17} /></div><strong className="stat-value next-event-value">{activeTournaments[0] ? displayDate(activeTournaments[0].startDate) : "—"}</strong><span className="stat-foot">{activeTournaments[0]?.name ?? "No upcoming events"}</span></article></section>
    <section className="dashboard-panels">
      <div className="data-section dashboard-section"><div className="section-title-row table-heading"><div><p className="section-kicker">LIVE QUEUE</p><h2>Matches ready to play</h2></div><Link className="text-button" href="/matches">Match desk <ArrowRight size={15} /></Link></div>
        {activeMatch ? <div className="dashboard-match"><span className="event-symbol"><SwordsIcon /></span><div className="dashboard-match-copy"><strong>{teamNames.get(activeMatch.team1Id ?? "") ?? "Team TBD"} <i>vs</i> {teamNames.get(activeMatch.team2Id ?? "") ?? "Team TBD"}</strong><span>Round {activeMatch.round + 1} · Match {activeMatch.matchNumber} · Ready for score entry</span></div><Link aria-label="Open match desk" className="row-arrow" href="/matches"><ArrowRight size={16} /></Link></div> : <EmptyState icon={Check} title="All caught up" description="There are no ready matches right now. Generate a draw or check back after registrations." />}
      </div>
      <div className="data-section dashboard-section"><div className="section-title-row table-heading"><div><p className="section-kicker">UPCOMING</p><h2>Tournaments</h2></div><Link className="text-button" href="/tournaments">All tournaments <ArrowRight size={15} /></Link></div>
        {activeTournaments.length ? activeTournaments.slice(0, 4).map((tournament) => <Link className="dashboard-tournament" href="/tournaments" key={tournament.id}><span className="date-tile"><strong>{displayDate(tournament.startDate).split(" ")[1]}</strong><small>{displayDate(tournament.startDate).split(" ")[0].toUpperCase()}</small></span><span><strong>{tournament.name}</strong><small><MapPin size={12} /> {tournament.venue}</small></span><ArrowRight size={15} /></Link>) : <EmptyState icon={CalendarDays} title="No tournaments yet" description="Create a tournament and add divisions to begin." action={<Link className="primary-button" href="/tournaments">Create tournament</Link>} />}
      </div>
    </section>
    <section className="dashboard-footer"><span><Clock3 size={15} /> {completedMatches} of {database.matches.length} matches finished</span><Link href="/standings">View standings <ArrowRight size={14} /></Link></section>
  </PageContainer>;
}

function SwordsIcon() {
  return <Activity size={17} />;
}