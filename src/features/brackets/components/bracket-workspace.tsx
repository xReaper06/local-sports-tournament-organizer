"use client";

import { BarChart3, GitFork, Trophy } from "lucide-react";
import { useState } from "react";
import ConfirmDialog from "@/components/shared/confirm-dialog";
import EmptyState from "@/components/shared/empty-state";
import PageContainer from "@/components/layout/page-container";
import { Button as ShadButton } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { generateCategoryElimination, generateCategoryMatches } from "@/features/brackets/services/bracket.service";
import type { Match } from "@/domain/types";
import { useAppDatabase } from "@/providers/app-provider";

type DrawStage = "pools" | "elimination";

function roundName(round: number, totalRounds: number) {
  const remaining = totalRounds - round;
  if (remaining === 1) return "Final";
  if (remaining === 2) return "Semifinals";
  if (remaining === 3) return "Quarterfinals";
  return `Round of ${2 ** remaining}`;
}

export default function BracketWorkspace() {
  const { database, updateDatabase, canWrite } = useAppDatabase();
  const [tournamentId, setTournamentId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [stage, setStage] = useState<DrawStage>("pools");
  const [confirmAction, setConfirmAction] = useState<DrawStage | null>(null);
  const [notice, setNotice] = useState("");
  const tournament = database.tournaments.find((item) => item.id === tournamentId) ?? database.tournaments[0];
  const category = tournament?.categories.find((item) => item.id === categoryId) ?? tournament?.categories[0];
  const categoryMatches = database.matches.filter((match) => match.categoryId === category?.id);
  const isRoundRobin = category?.format === "round-robin";
  const poolMatches = categoryMatches.filter((match) => match.stage === "round-robin" || (isRoundRobin && match.stage === undefined));
  const eliminationMatches = categoryMatches.filter((match) => isRoundRobin ? match.stage === "elimination" : match.stage !== "round-robin");
  const currentMatches = isRoundRobin ? stage === "pools" ? poolMatches : eliminationMatches : eliminationMatches;
  const teamNames = new Map(database.teams.map((team) => [team.id, team.name]));
  const totalRounds = Math.max(...currentMatches.map((match) => match.round + 1), 0);
  const rounds = Array.from({ length: totalRounds }, (_, round) => currentMatches.filter((match) => match.round === round));
  const poolNumbers = [...new Set(poolMatches.map((match) => match.poolNumber ?? 1))].sort((first, second) => first - second);
  const allPoolsComplete = poolMatches.length > 0 && poolMatches.every((match) => match.status === "completed" || (match.status === "walkover" && Boolean(match.winnerId)));
  const qualifiersPerBracket = category?.qualifiersPerBracket ?? 0;
  const canGenerateElimination = Boolean(isRoundRobin && allPoolsComplete && qualifiersPerBracket > 0 && qualifiersPerBracket * (category?.bracketCount ?? 1) >= 2);

  function generateDraw(drawStage: DrawStage) {
    if (!tournament || !category) return;
    try {
      const next = drawStage === "pools"
        ? generateCategoryMatches(database, tournament.id, category.id)
        : isRoundRobin
          ? generateCategoryElimination(database, tournament.id, category.id)
          : generateCategoryMatches(database, tournament.id, category.id);
      updateDatabase(() => next);
      setStage(drawStage);
      setNotice(drawStage === "pools" ? "Pool fixtures generated." : "Elimination bracket seeded from confirmed pool standings.");
      setConfirmAction(null);
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Draw could not be generated.");
    }
  }

  function requestGenerate(drawStage: DrawStage) {
    const matchesToReplace = drawStage === "pools" ? categoryMatches : eliminationMatches;
    if (matchesToReplace.some((match) => match.scores.length > 0)) setConfirmAction(drawStage);
    else generateDraw(drawStage);
  }

  return <PageContainer>
    <section className="page-heading"><div><p className="eyebrow">DRAW MANAGEMENT</p><h1>Brackets<span className="heading-period">.</span></h1><p className="heading-subtitle">Configure pool play, confirm results, then seed the elimination draw.</p></div></section>
    {notice && <p className="inline-success" role="status">{notice}</p>}
    {tournament && category ? <>
      <section className="bracket-toolbar">
        <div className="bracket-selectors">
          <label><span>Tournament</span><Select onValueChange={(value) => { if (!value) return; setTournamentId(value); setCategoryId(""); setStage("pools"); }} value={tournament.id}><SelectTrigger><SelectValue placeholder="Choose a tournament" /></SelectTrigger><SelectContent>{database.tournaments.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></label>
          <label><span>Division</span><Select onValueChange={(value) => { if (value) { setCategoryId(value); setStage("pools"); } }} value={category.id}><SelectTrigger><SelectValue placeholder="Choose a division" /></SelectTrigger><SelectContent>{tournament.categories.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></label>
        </div>
        <div className="bracket-toolbar-meta"><span>{category.participants.length} entries</span>{isRoundRobin && <span>{category.bracketCount ?? 1} brackets · {category.teamsPerBracket ?? category.maxParticipants ?? "Open"} per bracket</span>}</div>
      </section>

      {isRoundRobin && <div className="bracket-stage-row">
        <div className="bracket-stage-tabs" role="tablist" aria-label="Draw stage">
          <button aria-selected={stage === "pools"} className={stage === "pools" ? "is-active" : ""} onClick={() => setStage("pools")} role="tab" type="button"><BarChart3 size={15} /> Pool play <span>{poolMatches.length}</span></button>
          <button aria-selected={stage === "elimination"} className={stage === "elimination" ? "is-active" : ""} onClick={() => setStage("elimination")} role="tab" type="button"><Trophy size={15} /> Elimination <span>{eliminationMatches.length}</span></button>
        </div>
        {stage === "pools" ? <ShadButton disabled={!canWrite || category.participants.length < (category.bracketCount ?? 1) * 2} onClick={() => requestGenerate("pools")} type="button"><GitFork data-icon="inline-start" />{poolMatches.length ? "Regenerate pool fixtures" : "Generate pool fixtures"}</ShadButton> : <ShadButton disabled={!canWrite || !canGenerateElimination} onClick={() => requestGenerate("elimination")} type="button"><Trophy data-icon="inline-start" />{eliminationMatches.length ? "Regenerate elimination" : "Generate elimination"}</ShadButton>}
      </div>}

      {!isRoundRobin && <div className="bracket-single-action"><ShadButton disabled={!canWrite || category.participants.length < 2 || category.format === "double-elimination"} onClick={() => requestGenerate("elimination")} type="button"><GitFork data-icon="inline-start" />{eliminationMatches.length ? "Regenerate bracket" : "Generate bracket"}</ShadButton></div>}

      {isRoundRobin && stage === "pools" ? poolMatches.length ? <div className="bracket-scroll route-bracket-scroll"><div className="bracket-grid pool-bracket-grid">{poolNumbers.map((poolNumber) => <section className="bracket-round pool-bracket-column" key={poolNumber}><div className="bracket-round-heading"><div><span className="round-index">{String(poolNumber).padStart(2, "0")}</span><h3>Bracket {poolNumber}</h3></div><span>{poolMatches.filter((match) => (match.poolNumber ?? 1) === poolNumber && match.status === "completed").length}/{poolMatches.filter((match) => (match.poolNumber ?? 1) === poolNumber).length} DONE</span></div><div className="bracket-round-matches">{poolMatches.filter((match) => (match.poolNumber ?? 1) === poolNumber).map((match) => <MatchCard key={match.id} match={match} teamNames={teamNames} />)}</div></section>)}</div></div> : <EmptyState icon={BarChart3} title="No pool fixtures yet" description={`Register at least ${(category.bracketCount ?? 1) * 2} entries, then generate fixtures for ${category.bracketCount ?? 1} bracket${(category.bracketCount ?? 1) === 1 ? "" : "s"}.`} /> : null}

      {isRoundRobin && stage === "elimination" ? eliminationMatches.length ? <EliminationRounds rounds={rounds} teamNames={teamNames} /> : <EmptyState icon={Trophy} title="Elimination round not generated" description={allPoolsComplete ? qualifiersPerBracket > 0 ? `Top ${qualifiersPerBracket} from each bracket are ready to advance.` : "This division is configured for round-robin only." : "Confirm every pool match result first. Qualifiers will be seeded from the confirmed standings."} action={<ShadButton disabled={!canWrite || !canGenerateElimination} onClick={() => requestGenerate("elimination")} type="button"><Trophy data-icon="inline-start" /> Generate elimination</ShadButton>} /> : null}

      {!isRoundRobin ? eliminationMatches.length ? <EliminationRounds rounds={rounds} teamNames={teamNames} /> : <EmptyState icon={GitFork} title="No bracket generated" description={category.format === "double-elimination" ? "Double elimination is not available yet." : "Add at least two entries in this division, then generate its bracket."} /> : null}
    </> : <EmptyState icon={GitFork} title="No divisions available" description="Create a tournament and add a division before building a draw." />}

    <ConfirmDialog open={confirmAction !== null} title={confirmAction === "pools" ? "Regenerate pool fixtures?" : "Regenerate elimination bracket?"} description={confirmAction === "pools" ? "This replaces pool fixtures and any elimination draw for this division, clearing saved match results. Audit history is preserved." : "This replaces playoff matches and clears their scores. Confirmed pool results and audit history are preserved."} confirmLabel="Replace draw" onCancel={() => setConfirmAction(null)} onConfirm={() => { if (confirmAction) generateDraw(confirmAction); }} />
  </PageContainer>;
}

function EliminationRounds({ rounds, teamNames }: { rounds: Match[][]; teamNames: Map<string, string> }) {
  return <div className="bracket-scroll route-bracket-scroll"><div className="bracket-grid">{rounds.map((roundMatches, roundIndex) => <section className="bracket-round" key={roundIndex}><div className="bracket-round-heading"><div><span className="round-index">{String(roundIndex + 1).padStart(2, "0")}</span><h3>{roundName(roundIndex, rounds.length)}</h3></div><span>{roundMatches.filter((match) => match.status === "completed").length}/{roundMatches.length} DONE</span></div><div className="bracket-round-matches">{roundMatches.map((match) => <MatchCard key={match.id} match={match} teamNames={teamNames} />)}</div></section>)}</div></div>;
}

function MatchCard({ match, teamNames }: { match: Match; teamNames: Map<string, string> }) {
  return <article className="domain-match-card"><div className="domain-match-heading">{match.stage === "round-robin" ? `POOL ${match.poolNumber ?? 1} · ` : ""}MATCH {String(match.matchNumber).padStart(2, "0")}<span>{match.status}</span></div><p className={match.winnerId === match.team1Id && match.winnerId ? "is-match-winner" : ""}>{teamNames.get(match.team1Id ?? "") ?? (match.status === "cancelled" ? "Bye slot" : "Waiting for winner")}<strong>{match.scores.map((score) => score.team1Score).join(" / ")}</strong></p><p className={match.winnerId === match.team2Id && match.winnerId ? "is-match-winner" : ""}>{teamNames.get(match.team2Id ?? "") ?? (match.status === "cancelled" ? "—" : "Waiting for winner")}<strong>{match.scores.map((score) => score.team2Score).join(" / ")}</strong></p></article>;
}