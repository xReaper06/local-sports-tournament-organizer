"use client";

import { useState, type FormEvent } from "react";
import type { CategoryType, GenderCategory, TournamentCategory, TournamentFormat } from "@/domain/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/utils";
import { updateTournament, updateTournamentCategory } from "@/features/tournaments/services/tournament.service";
import { useAppDatabase } from "@/providers/app-provider";

export type EditTarget =
  | { kind: "tournament"; tournamentId: string }
  | { kind: "division"; tournamentId: string; categoryId: string };

type DivisionForm = {
  name: string;
  type: CategoryType;
  gender: GenderCategory;
  format: TournamentFormat;
  maxParticipants: string;
  bracketCount: string;
  teamsPerBracket: string;
  qualifiersPerBracket: string;
  pointsToWin: string;
  bestOf: "1" | "3";
};

export default function EditTournamentDialog({ target, onClose, onSaved }: { target: EditTarget; onClose: () => void; onSaved: (message: string) => void }) {
  const { database, updateDatabase, canWrite } = useAppDatabase();
  const tournament = database.tournaments.find((item) => item.id === target.tournamentId);
  const category = target.kind === "division" ? tournament?.categories.find((item) => item.id === target.categoryId) : undefined;
  const [format, setFormat] = useState<TournamentFormat>(category?.format ?? "single-elimination");
  const [divisionForm, setDivisionForm] = useState<DivisionForm>(() => category ? toDivisionForm(category) : emptyDivisionForm());
  const [error, setError] = useState("");

  function updateDivisionForm(patch: Partial<DivisionForm>) {
    setDivisionForm((current) => ({ ...current, ...patch }));
    if (patch.format) setFormat(patch.format);
  }

  function submitTournament(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tournament) return;
    const formData = new FormData(event.currentTarget);
    try {
      const next = updateTournament(database, tournament.id, {
        name: String(formData.get("name")),
        venue: String(formData.get("venue")),
        startDate: String(formData.get("startDate")),
        endDate: String(formData.get("endDate")),
        courtCount: Number(formData.get("courtCount")),
      });
      updateDatabase(() => next);
      onSaved(`${tournament.name} updated.`);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Tournament could not be updated.");
    }
  }

  function submitDivision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tournament || !category) return;
    const maxParticipants = format === "round-robin"
      ? Number(divisionForm.bracketCount) * Number(divisionForm.teamsPerBracket)
      : divisionForm.maxParticipants ? Number(divisionForm.maxParticipants) : undefined;
    try {
      const next = updateTournamentCategory(database, tournament.id, category.id, {
        name: divisionForm.name,
        type: divisionForm.type,
        gender: divisionForm.gender,
        format,
        maxParticipants,
        bracketCount: format === "round-robin" ? Number(divisionForm.bracketCount) : 1,
        teamsPerBracket: format === "round-robin" ? Number(divisionForm.teamsPerBracket) : maxParticipants,
        qualifiersPerBracket: format === "round-robin" ? Number(divisionForm.qualifiersPerBracket) : 0,
        pointsToWin: Number(divisionForm.pointsToWin),
        winByTwo: category.winByTwo,
        bestOf: Number(divisionForm.bestOf) as 1 | 3,
      });
      updateDatabase(() => next);
      onSaved(`${divisionForm.name} updated.`);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Division could not be updated.");
    }
  }

  if (!tournament || (target.kind === "division" && !category)) return null;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="edit-record-dialog">
        <DialogHeader>
          <DialogTitle>{target.kind === "tournament" ? "Edit tournament" : "Edit division"}</DialogTitle>
          <DialogDescription>{target.kind === "tournament" ? "Update the event details. Existing divisions and registrations stay attached." : "Update division rules. Changing format or scoring requires removing its current draw first."}</DialogDescription>
        </DialogHeader>
        {target.kind === "tournament" ? <form className="edit-record-form" onSubmit={submitTournament}>
          <div className="edit-form-field"><Label htmlFor="edit-tournament-name">Tournament name</Label><Input autoFocus id="edit-tournament-name" maxLength={90} name="name" required defaultValue={tournament.name} /></div>
          <div className="edit-form-field"><Label htmlFor="edit-tournament-venue">Venue</Label><Input id="edit-tournament-venue" name="venue" required defaultValue={tournament.venue} /></div>
          <div className="edit-form-grid"><div className="edit-form-field"><Label htmlFor="edit-tournament-start">Start date</Label><Input id="edit-tournament-start" name="startDate" required type="date" defaultValue={formatDate(tournament.startDate, "YYYY-MM-DD")} /></div><div className="edit-form-field"><Label htmlFor="edit-tournament-end">End date</Label><Input id="edit-tournament-end" name="endDate" required type="date" defaultValue={formatDate(tournament.endDate, "YYYY-MM-DD")} /></div></div>
          <div className="edit-form-field"><Label htmlFor="edit-tournament-courts">Courts available</Label><Input id="edit-tournament-courts" max="64" min="1" name="courtCount" required type="number" defaultValue={tournament.courtCount} /></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <DialogFooter><Button disabled={!canWrite} type="submit">Save tournament</Button></DialogFooter>
        </form> : <form className="edit-record-form" onSubmit={submitDivision}>
          <div className="edit-form-field"><Label htmlFor="edit-division-name">Division name</Label><Input autoFocus id="edit-division-name" maxLength={60} onChange={(event) => updateDivisionForm({ name: event.target.value })} required value={divisionForm.name} /></div>
          <div className="edit-form-grid"><div className="edit-form-field"><Label htmlFor="edit-division-type">Category</Label><select className="edit-native-select" id="edit-division-type" onChange={(event) => updateDivisionForm({ type: event.target.value as CategoryType })} value={divisionForm.type}><option value="singles">Singles</option><option value="doubles">Doubles</option></select></div><div className="edit-form-field"><Label htmlFor="edit-division-gender">Gender</Label><select className="edit-native-select" id="edit-division-gender" onChange={(event) => updateDivisionForm({ gender: event.target.value as GenderCategory })} value={divisionForm.gender}><option value="open">Open</option><option value="mens">Men&apos;s</option><option value="womens">Women&apos;s</option><option value="mixed">Mixed</option></select></div></div>
          <div className="edit-form-field"><Label htmlFor="edit-division-format">Format</Label><select className="edit-native-select" id="edit-division-format" onChange={(event) => updateDivisionForm({ format: event.target.value as TournamentFormat })} value={format}><option value="single-elimination">Single elimination</option><option value="round-robin">Round robin</option><option value="double-elimination">Double elimination</option></select></div>
          {format === "round-robin" ? <div className="edit-form-grid"><div className="edit-form-field"><Label htmlFor="edit-division-pools">Number of brackets</Label><Input id="edit-division-pools" max="16" min="1" onChange={(event) => updateDivisionForm({ bracketCount: event.target.value })} required type="number" value={divisionForm.bracketCount} /></div><div className="edit-form-field"><Label htmlFor="edit-division-pool-size">Entries per bracket</Label><Input id="edit-division-pool-size" max="128" min="2" onChange={(event) => updateDivisionForm({ teamsPerBracket: event.target.value })} required type="number" value={divisionForm.teamsPerBracket} /></div><div className="edit-form-field"><Label htmlFor="edit-division-qualifiers">Advance per bracket</Label><Input id="edit-division-qualifiers" max={divisionForm.teamsPerBracket} min="0" onChange={(event) => updateDivisionForm({ qualifiersPerBracket: event.target.value })} required type="number" value={divisionForm.qualifiersPerBracket} /></div></div> : <div className="edit-form-field"><Label htmlFor="edit-division-limit">Entry limit</Label><Input id="edit-division-limit" max="128" min="2" onChange={(event) => updateDivisionForm({ maxParticipants: event.target.value })} type="number" value={divisionForm.maxParticipants} /></div>}
          <div className="edit-form-grid"><div className="edit-form-field"><Label htmlFor="edit-division-points">Points to win</Label><Input id="edit-division-points" max="99" min="1" onChange={(event) => updateDivisionForm({ pointsToWin: event.target.value })} required type="number" value={divisionForm.pointsToWin} /></div><div className="edit-form-field"><Label htmlFor="edit-division-games">Games</Label><select className="edit-native-select" id="edit-division-games" onChange={(event) => updateDivisionForm({ bestOf: event.target.value as "1" | "3" })} value={divisionForm.bestOf}><option value="1">Best of 1</option><option value="3">Best of 3</option></select></div></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <DialogFooter><Button disabled={!canWrite} type="submit">Save division</Button></DialogFooter>
        </form>}
      </DialogContent>
    </Dialog>
  );
}

function emptyDivisionForm(): DivisionForm {
  return { name: "", type: "singles", gender: "open", format: "single-elimination", maxParticipants: "16", bracketCount: "1", teamsPerBracket: "16", qualifiersPerBracket: "0", pointsToWin: "11", bestOf: "1" };
}

function toDivisionForm(category: TournamentCategory): DivisionForm {
  return {
    name: category.name,
    type: category.type,
    gender: category.gender,
    format: category.format,
    maxParticipants: String(category.maxParticipants ?? ""),
    bracketCount: String(category.bracketCount ?? 1),
    teamsPerBracket: String(category.teamsPerBracket ?? category.maxParticipants ?? 16),
    qualifiersPerBracket: String(category.qualifiersPerBracket ?? 0),
    pointsToWin: String(category.pointsToWin),
    bestOf: String(category.bestOf) as "1" | "3",
  };
}