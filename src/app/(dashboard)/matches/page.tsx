"use client";

import { Swords } from "lucide-react";
import { useState } from "react";
import PageContainer from "@/components/layout/page-container";
import EmptyState from "@/components/shared/empty-state";
import MatchResultCard from "@/features/matches/components/match-result-card";
import { confirmMatchResult } from "@/features/matches/services/match.service";
import { useAppDatabase } from "@/providers/app-provider";
import type { MatchGameScore } from "@/domain/types";

export default function MatchesPage() {
  const { database, updateDatabase, canWrite, isLoading } = useAppDatabase();
  const [tournamentId, setTournamentId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [notice, setNotice] = useState("");
  const tournament = database.tournaments.find((item) => item.id === tournamentId) ?? database.tournaments[0];
  const category = tournament?.categories.find((item) => item.id === categoryId) ?? tournament?.categories[0];
  const matches = database.matches.filter((match) => match.categoryId === category?.id).sort((first, second) => first.round - second.round || first.matchNumber - second.matchNumber);
  const teams = new Map(database.teams.map((team) => [team.id, team]));

  function confirmResult(matchId: string, scores: MatchGameScore[], reason: string) {
    const updated = confirmMatchResult(database, matchId, scores, reason, database.settings.organizationName);
    updateDatabase(() => updated);
    setNotice("Result confirmed. Bracket advancement and standings are updated.");
  }

  if (isLoading) return <PageContainer><div className="dashboard-loading">Loading match desk…</div></PageContainer>;

  return <PageContainer>
    <section className="page-heading"><div><p className="eyebrow">TOURNAMENT OPERATIONS</p><h1>Match desk<span className="heading-period">.</span></h1><p className="heading-subtitle">Enter scores, review the winner, then confirm the result.</p></div></section>
    {notice && <p className="inline-success" role="status">{notice}</p>}
    {tournament && category ? <>
      <section className="match-filter-bar"><label>Tournament<select onChange={(event) => { setTournamentId(event.target.value); setCategoryId(""); }} value={tournament.id}>{database.tournaments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Division<select onChange={(event) => setCategoryId(event.target.value)} value={category.id}>{tournament.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><span className="filter-meta">{category.bestOf === 1 ? "BEST OF 1 GAME" : "BEST OF 3 GAMES"} · FIRST TO {category.pointsToWin}{category.winByTwo ? " · WIN BY 2" : ""}</span></section>
      {matches.length ? <div className="match-results-list">{matches.map((match) => <MatchResultCard key={`${match.id}-${match.updatedAt}`} match={match} category={category} team1={match.team1Id ? teams.get(match.team1Id) : undefined} team2={match.team2Id ? teams.get(match.team2Id) : undefined} canWrite={canWrite} onConfirmResult={confirmResult} />)}</div> : <EmptyState icon={Swords} title="No matches scheduled" description="Add teams to this division, then generate its bracket or round-robin fixtures." />}
    </> : <EmptyState icon={Swords} title="No tournament divisions yet" description="Create a tournament and add at least one division to organize matches." />}
  </PageContainer>;
}