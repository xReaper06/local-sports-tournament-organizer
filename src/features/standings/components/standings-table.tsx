"use client";

import { BarChart3 } from "lucide-react";
import { useState } from "react";
import EmptyState from "@/components/shared/empty-state";
import PageContainer from "@/components/layout/page-container";
import { getCategoryStandings } from "@/features/standings/services/standings.service";
import { useAppDatabase } from "@/providers/app-provider";

export default function StandingsTable() {
  const { database } = useAppDatabase();
  const [tournamentId, setTournamentId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const tournament = database.tournaments.find((item) => item.id === tournamentId) ?? database.tournaments[0];
  const category = tournament?.categories.find((item) => item.id === categoryId) ?? tournament?.categories[0];
  const standings = category ? getCategoryStandings(database, category.id) : [];

  return <PageContainer>
    <section className="page-heading"><div><p className="eyebrow">LIVE RESULTS</p><h1>Standings<span className="heading-period">.</span></h1><p className="heading-subtitle">Standings recalculate from confirmed match results.</p></div></section>
    {tournament && category ? <><section className="match-filter-bar"><label>Tournament<select onChange={(event) => { setTournamentId(event.target.value); setCategoryId(""); }} value={tournament.id}>{database.tournaments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Division<select onChange={(event) => setCategoryId(event.target.value)} value={category.id}>{tournament.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><span className="filter-meta">UPDATED FROM CONFIRMED SCORES</span></section>{standings.length ? <section className="data-section standings-section"><div className="table-scroll"><table className="tournament-table standings-table"><thead><tr><th>POS</th><th>TEAM</th><th>PLAYED</th><th>W</th><th>L</th><th>POINTS</th><th>DIFF</th></tr></thead><tbody>{standings.map((standing, index) => <tr key={standing.teamId}><td>{String(index + 1).padStart(2, "0")}</td><td><strong className="table-player-name">{standing.teamName}</strong></td><td>{standing.played}</td><td>{standing.won}</td><td>{standing.lost}</td><td><strong>{standing.tablePoints}</strong></td><td>{standing.pointsFor - standing.pointsAgainst > 0 ? "+" : ""}{standing.pointsFor - standing.pointsAgainst}</td></tr>)}</tbody></table></div></section> : <EmptyState icon={BarChart3} title="Standings will appear here" description="Confirm match results to calculate played, won, lost, and point differential." />}</> : <EmptyState icon={BarChart3} title="No division selected" description="Create a tournament division to see its standings." />}
  </PageContainer>;
}