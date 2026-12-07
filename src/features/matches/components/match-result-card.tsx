"use client";

import { Check, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import ConfirmDialog from "@/components/shared/confirm-dialog";
import { validateMatchScores } from "@/domain/matches/scoring";
import type { Match, MatchGameScore, Team, TournamentCategory } from "@/domain/types";

type GameDraft = { team1Score: string; team2Score: string };

export default function MatchResultCard({
  match,
  category,
  team1,
  team2,
  canWrite,
  onConfirmResult,
}: {
  match: Match;
  category: TournamentCategory;
  team1?: Team;
  team2?: Team;
  canWrite: boolean;
  onConfirmResult: (matchId: string, scores: MatchGameScore[], reason: string) => void;
}) {
  const [games, setGames] = useState<GameDraft[]>(() => match.scores.length
    ? match.scores.map((score) => ({ team1Score: String(score.team1Score), team2Score: String(score.team2Score) }))
    : [{ team1Score: "", team2Score: "" }]);
  const [reason, setReason] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [error, setError] = useState("");
  const hasCompletedResult = match.status === "completed";
  const completeDraft = games.every((game) => game.team1Score !== "" && game.team2Score !== "");
  const proposedScores: MatchGameScore[] = completeDraft ? games.map((game) => ({ team1Score: Number(game.team1Score), team2Score: Number(game.team2Score) })) : [];
  const validation = completeDraft && match.team1Id && match.team2Id
    ? validateMatchScores(proposedScores, match.team1Id, match.team2Id, category)
    : null;
  const winner = validation?.valid ? (validation.winnerId === match.team1Id ? team1 : team2) : null;
  const decided = validation?.valid ?? false;

  function updateGame(index: number, field: keyof GameDraft, value: string) {
    setGames((current) => current.map((game, gameIndex) => gameIndex === index ? { ...game, [field]: value } : game));
    setError("");
  }

  function reviewResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validation?.valid) {
      setError(validation?.message ?? "Enter both team scores to review the result.");
      return;
    }
    setReviewOpen(true);
    setError("");
  }

  function confirmResult() {
    try {
      onConfirmResult(match.id, proposedScores, reason);
      setReviewOpen(false);
      setReason("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The result could not be saved.");
    }
  }

  return <article className="result-card">
    <header className="result-card-header"><div><span className={`match-status-dot status-${match.status}`} /><strong>Round {match.round + 1} · Match {match.matchNumber}</strong></div><span className={`status-pill ${match.status === "completed" ? "status-open" : "status-soon"}`}><span />{match.status === "completed" ? "Confirmed" : match.status === "ready" ? "Ready" : match.status}</span></header>
    <form className="result-entry-form" onSubmit={reviewResult}>
      <div className="result-team-row"><span className="result-team-name">{team1?.name ?? "Team TBD"}</span><input aria-label={`${team1?.name ?? "Team 1"} game 1 score`} disabled={!canWrite || !team1 || !team2} max={99} min={0} onChange={(event) => updateGame(0, "team1Score", event.target.value)} placeholder="–" type="number" value={games[0]?.team1Score ?? ""} /></div>
      <div className="result-team-row"><span className="result-team-name">{team2?.name ?? "Team TBD"}</span><input aria-label={`${team2?.name ?? "Team 2"} game 1 score`} disabled={!canWrite || !team1 || !team2} max={99} min={0} onChange={(event) => updateGame(0, "team2Score", event.target.value)} placeholder="–" type="number" value={games[0]?.team2Score ?? ""} /></div>
      {games.slice(1).map((game, index) => <div className="result-game-row" key={index}><span>GAME {index + 2}</span><input aria-label={`${team1?.name ?? "Team 1"} game ${index + 2} score`} disabled={!canWrite} max={99} min={0} onChange={(event) => updateGame(index + 1, "team1Score", event.target.value)} placeholder="–" type="number" value={game.team1Score} /><span className="game-score-separator">:</span><input aria-label={`${team2?.name ?? "Team 2"} game ${index + 2} score`} disabled={!canWrite} max={99} min={0} onChange={(event) => updateGame(index + 1, "team2Score", event.target.value)} placeholder="–" type="number" value={game.team2Score} /><button aria-label={`Remove game ${index + 2}`} className="remove-game-button" onClick={() => setGames((current) => current.slice(0, -1))} type="button">×</button></div>)}
      {category.bestOf === 3 && games.length < 3 && !decided && <button className="add-game-button" onClick={() => setGames((current) => [...current, { team1Score: "", team2Score: "" }])} type="button"><Plus size={13} /> Add game</button>}
      {decided && <p className="winner-preview"><Check size={14} /> Winner preview: <strong>{winner?.name}</strong></p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="result-card-footer"><span>{hasCompletedResult ? "Editing confirmed score" : match.status === "ready" ? "Result not saved until confirmed" : "Waiting for teams"}</span><button className="primary-button" disabled={!canWrite || !decided} type="submit">{hasCompletedResult ? "Review correction" : "Review result"}</button></footer>
    </form>
    <ConfirmDialog open={reviewOpen} title={hasCompletedResult ? "Confirm score correction" : "Confirm match result"} description={hasCompletedResult ? "Review the corrected score. The previous and new result will be recorded in the audit history." : "This is the organizer check before the result is saved and the winner advances."} confirmLabel={hasCompletedResult ? "Confirm correction" : "Confirm result"} confirmDisabled={hasCompletedResult && !reason.trim()} onCancel={() => setReviewOpen(false)} onConfirm={confirmResult}>
      <div className="result-confirm-summary"><span>{team1?.name} <strong>{proposedScores.map((score) => score.team1Score).join(" / ")}</strong></span><i>vs</i><span>{team2?.name} <strong>{proposedScores.map((score) => score.team2Score).join(" / ")}</strong></span><p>Winner: <strong>{winner?.name}</strong></p></div>
      {hasCompletedResult && <label className="correction-reason">Correction reason<input autoFocus maxLength={240} onChange={(event) => setReason(event.target.value)} placeholder="Explain why this confirmed result is changing" value={reason} /></label>}
    </ConfirmDialog>
  </article>;
}