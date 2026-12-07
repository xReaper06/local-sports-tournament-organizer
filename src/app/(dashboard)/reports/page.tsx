"use client";

import { Download, FileText } from "lucide-react";
import { useAppDatabase } from "@/providers/app-provider";
import PageContainer from "@/components/layout/page-container";
import EmptyState from "@/components/shared/empty-state";
import { formatDate } from "@/lib/utils";

export default function ReportsPage() {
  const { database } = useAppDatabase();
  const matchNames = new Map(database.matches.map((match) => [match.id, `Round ${match.round + 1} · Match ${match.matchNumber}`]));
  const tournamentNames = new Map(database.tournaments.map((tournament) => [tournament.id, tournament.name]));

  function exportAudit() {
    const blob = new Blob([JSON.stringify(database.resultAudit, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "courtside-result-audit.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return <PageContainer>
    <section className="page-heading"><div><p className="eyebrow">REVIEW AND EXPORT</p><h1>Reports<span className="heading-period">.</span></h1><p className="heading-subtitle">A traceable history of confirmed match results and corrections.</p></div><button className="secondary-button" disabled={!database.resultAudit.length} onClick={exportAudit} type="button"><Download size={15} /> Export audit</button></section>
    <section className="data-section audit-section"><div className="section-title-row table-heading"><div><p className="section-kicker">RESULT HISTORY</p><h2>Organizer audit log</h2></div><span className="result-count">{database.resultAudit.length} ENTRIES</span></div>
      {database.resultAudit.length ? <div className="table-scroll"><table className="tournament-table audit-table"><thead><tr><th>TOURNAMENT / MATCH</th><th>PREVIOUS</th><th>CONFIRMED</th><th>REASON</th><th>CHANGED</th></tr></thead><tbody>{[...database.resultAudit].reverse().map((entry) => <tr key={entry.id}><td><strong className="table-player-name">{tournamentNames.get(entry.tournamentId) ?? "Tournament"}</strong><small className="table-subline">{matchNames.get(entry.matchId) ?? "Match"} · {entry.organizer}</small></td><td>{entry.previousScores.length ? entry.previousScores.map((score) => `${score.team1Score}-${score.team2Score}`).join(" / ") : "First result"}</td><td>{entry.confirmedScores.map((score) => `${score.team1Score}-${score.team2Score}`).join(" / ")}</td><td>{entry.reason}</td><td>{formatDate(entry.changedAt, "MMM D, YYYY h:mm A")}</td></tr>)}</tbody></table></div> : <EmptyState icon={FileText} title="No confirmed results yet" description="Every confirmed result and correction will appear here with its timestamp and organizer reason." />}
    </section>
  </PageContainer>;
}