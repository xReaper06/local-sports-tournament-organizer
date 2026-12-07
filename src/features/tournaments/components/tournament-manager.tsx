"use client";

import { Pencil, Plus, Trash2, Trophy } from "lucide-react";
import { useState, type FormEvent } from "react";
import PageContainer from "@/components/layout/page-container";
import ConfirmDialog from "@/components/shared/confirm-dialog";
import EmptyState from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import EditTournamentDialog, { type EditTarget } from "@/features/tournaments/components/edit-tournament-dialog";
import { createTournament, removeTournament, removeTournamentCategory, type NewTournamentInput } from "@/features/tournaments/services/tournament.service";
import { useAppDatabase } from "@/providers/app-provider";
import type { CategoryType, GenderCategory, TournamentFormat } from "@/domain/types";

type DivisionDraft = {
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

type RemovalTarget =
  | { kind: "tournament"; tournamentId: string; name: string }
  | { kind: "division"; tournamentId: string; categoryId: string; tournamentName: string; name: string };

const newDivision = (): DivisionDraft => ({ name: "Open Singles", type: "singles", gender: "open", format: "single-elimination", maxParticipants: "16", bracketCount: "2", teamsPerBracket: "8", qualifiersPerBracket: "2", pointsToWin: "11", bestOf: "1" });

export default function TournamentManager() {
  const { database, updateDatabase, canWrite } = useAppDatabase();
  const [divisions, setDivisions] = useState<DivisionDraft[]>([newDivision()]);
  const [notice, setNotice] = useState("");
  const [removalTarget, setRemovalTarget] = useState<RemovalTarget | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);

  function updateDivision(index: number, patch: Partial<DivisionDraft>) {
    setDivisions((current) => current.map((division, divisionIndex) => {
      if (divisionIndex !== index) return division;
      const updated = { ...division, ...patch };
      if (updated.format === "round-robin" && ("format" in patch || "bracketCount" in patch || "teamsPerBracket" in patch)) {
        updated.maxParticipants = String(Number(updated.bracketCount) * Number(updated.teamsPerBracket));
      }
      return updated;
    }));
  }

  function submitTournament(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const input: NewTournamentInput = {
      name: String(formData.get("name")),
      venue: String(formData.get("venue")),
      startDate: String(formData.get("startDate")),
      endDate: String(formData.get("endDate")),
      courtCount: Number(formData.get("courtCount")),
      categories: divisions.map((division) => ({
        name: division.name,
        type: division.type,
        gender: division.gender,
        format: division.format,
        maxParticipants: division.maxParticipants ? Number(division.maxParticipants) : undefined,
        bracketCount: division.format === "round-robin" ? Number(division.bracketCount) : 1,
        teamsPerBracket: division.format === "round-robin" ? Number(division.teamsPerBracket) : Number(division.maxParticipants),
        qualifiersPerBracket: division.format === "round-robin" ? Number(division.qualifiersPerBracket) : 0,
        pointsToWin: Number(division.pointsToWin),
        winByTwo: true,
        bestOf: Number(division.bestOf) as 1 | 3,
      })),
    };
    try {
      const next = createTournament(database, input);
      updateDatabase(() => next);
      setNotice(`${input.name.trim()} created with ${input.categories.length} division${input.categories.length === 1 ? "" : "s"}.`);
      event.currentTarget.reset();
      setDivisions([newDivision()]);
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Tournament could not be created.");
    }
  }

  function confirmRemoval() {
    if (!removalTarget || !canWrite) return;
    try {
      if (removalTarget.kind === "tournament") {
        updateDatabase((current) => removeTournament(current, removalTarget.tournamentId));
        setNotice(`${removalTarget.name} and its tournament data were removed.`);
      } else {
        updateDatabase((current) => removeTournamentCategory(current, removalTarget.tournamentId, removalTarget.categoryId));
        setNotice(`${removalTarget.name} and its division data were removed from ${removalTarget.tournamentName}.`);
      }
      setRemovalTarget(null);
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "The selected data could not be removed.");
    }
  }

  return <PageContainer>
    <section className="page-heading"><div><p className="eyebrow">EVENT SETUP</p><h1>Tournaments<span className="heading-period">.</span></h1><p className="heading-subtitle">Create events with independent divisions, formats, and scoring rules.</p></div></section>
    {notice && <p className="inline-success" role="status">{notice}</p>}
    <div className="feature-page-grid">
      <section className="data-section feature-main-panel"><div className="section-title-row table-heading"><div><p className="section-kicker">NEW EVENT</p><h2>Tournament details</h2></div></div>
        <form className="tournament-form" onSubmit={submitTournament}>
          <label>Tournament name<input maxLength={90} name="name" placeholder="Riverside Spring Open" required /></label>
          <label>Venue<input name="venue" placeholder="Riverside Courts" required /></label>
          <div className="form-two-col"><label>Start date<input name="startDate" required type="date" /></label><label>End date<input name="endDate" required type="date" /></label></div>
          <label>Courts available<input defaultValue="8" max="64" min="1" name="courtCount" required type="number" /></label>
          <div className="division-list">{divisions.map((division, index) => <fieldset className="division-draft" key={index}><legend>Division {index + 1}</legend><label>Division name<input maxLength={60} onChange={(event) => updateDivision(index, { name: event.target.value })} required value={division.name} /></label><div className="form-three-col"><label>Category<select onChange={(event) => updateDivision(index, { type: event.target.value as CategoryType })} value={division.type}><option value="singles">Singles</option><option value="doubles">Doubles</option></select></label><label>Gender<select onChange={(event) => updateDivision(index, { gender: event.target.value as GenderCategory })} value={division.gender}><option value="open">Open</option><option value="mens">Men&apos;s</option><option value="womens">Women&apos;s</option><option value="mixed">Mixed</option></select></label><label>Format<select onChange={(event) => updateDivision(index, { format: event.target.value as TournamentFormat })} value={division.format}><option value="single-elimination">Single elimination</option><option value="round-robin">Round robin</option><option value="double-elimination">Double elimination</option></select></label></div><div className="form-three-col"><label>Entry limit<input max="128" min="2" onChange={(event) => updateDivision(index, { maxParticipants: event.target.value })} type="number" value={division.maxParticipants} /></label><label>Points to win<input max="99" min="1" onChange={(event) => updateDivision(index, { pointsToWin: event.target.value })} type="number" value={division.pointsToWin} /></label><label>Games<select onChange={(event) => updateDivision(index, { bestOf: event.target.value as "1" | "3" })} value={division.bestOf}><option value="1">Best of 1</option><option value="3">Best of 3</option></select></label></div>{divisions.length > 1 && <button className="remove-division" onClick={() => setDivisions((current) => current.filter((_, divisionIndex) => divisionIndex !== index))} type="button">Remove division</button>}</fieldset>)}</div>
          {divisions.map((division, index) => division.format === "round-robin" && <Card className="division-pool-card" key={`pool-config-${index}`}><CardHeader><p className="section-kicker">DIVISION {index + 1} · ROUND-ROBIN</p><CardTitle>{division.name || "Unnamed division"} pool setup</CardTitle></CardHeader><CardContent><div className="form-three-col"><div className="pool-field"><Label htmlFor={`bracket-count-${index}`}>Number of brackets</Label><Input id={`bracket-count-${index}`} max="16" min="1" onChange={(event) => updateDivision(index, { bracketCount: event.target.value })} required type="number" value={division.bracketCount} /></div><div className="pool-field"><Label htmlFor={`teams-per-bracket-${index}`}>Teams or players per bracket</Label><Input id={`teams-per-bracket-${index}`} max="128" min="2" onChange={(event) => updateDivision(index, { teamsPerBracket: event.target.value })} required type="number" value={division.teamsPerBracket} /></div><div className="pool-field"><Label htmlFor={`qualifiers-per-bracket-${index}`}>Advance per bracket</Label><Input id={`qualifiers-per-bracket-${index}`} max={division.teamsPerBracket} min="0" onChange={(event) => updateDivision(index, { qualifiersPerBracket: event.target.value })} required type="number" value={division.qualifiersPerBracket} /></div></div><p className="division-pool-note">Up to {Number(division.bracketCount || 0) * Number(division.teamsPerBracket || 0)} entries total. Set advance to 0 for round-robin only.</p></CardContent></Card>)}
          <div className="form-actions"><Button onClick={() => setDivisions((current) => [...current, newDivision()])} type="button" variant="outline"><Plus data-icon="inline-start" /> Add division</Button><Button disabled={!canWrite} type="submit"><Trophy data-icon="inline-start" /> Create tournament</Button></div>
        </form>
      </section>
      <section className="data-section feature-side-panel"><div className="section-title-row table-heading"><div><p className="section-kicker">YOUR EVENTS</p><h2>Recent tournaments</h2></div><span className="result-count">{database.tournaments.length} TOTAL</span></div>
        <div className="recent-tournament-list">{database.tournaments.map((tournament) => <article className="recent-tournament" key={tournament.id}><div className="recent-tournament-name"><strong>{tournament.name}</strong><small>{tournament.venue}</small></div><div className="recent-tournament-actions"><span className={`status-pill status-${tournament.status}`}><span />{tournament.status}</span><Button aria-label={`Edit ${tournament.name}`} className="remove-record-button" disabled={!canWrite} onClick={() => setEditTarget({ kind: "tournament", tournamentId: tournament.id })} title="Edit tournament" type="button" variant="ghost"><Pencil size={14} /></Button><Button aria-label={`Delete ${tournament.name}`} className="remove-record-button" disabled={!canWrite} onClick={() => setRemovalTarget({ kind: "tournament", tournamentId: tournament.id, name: tournament.name })} title="Delete tournament" type="button" variant="ghost"><Trash2 size={15} /></Button></div><small className="recent-category-count">{tournament.categories.length} division{tournament.categories.length === 1 ? "" : "s"}</small><details className="recent-divisions"><summary>Manage divisions</summary><div>{tournament.categories.map((category) => <div className="recent-division-row" key={category.id}><span>{category.name}</span><div className="recent-tournament-actions"><Button aria-label={`Edit ${category.name} division`} className="remove-record-button" disabled={!canWrite} onClick={() => setEditTarget({ kind: "division", tournamentId: tournament.id, categoryId: category.id })} title={`Edit ${category.name}`} type="button" variant="ghost"><Pencil size={14} /></Button><Button aria-label={`Delete ${category.name} division`} className="remove-record-button" disabled={!canWrite} onClick={() => setRemovalTarget({ kind: "division", tournamentId: tournament.id, categoryId: category.id, tournamentName: tournament.name, name: category.name })} title={`Delete ${category.name}`} type="button" variant="ghost"><Trash2 size={14} /></Button></div></div>)}{tournament.categories.length === 0 && <small className="no-divisions-note">No divisions in this tournament.</small>}</div></details></article>)}{database.tournaments.length === 0 && <EmptyState icon={Trophy} title="No tournaments yet" description="Your new events will appear here." />}</div>
      </section>
    </div>
    {editTarget && <EditTournamentDialog key={`${editTarget.kind}-${editTarget.tournamentId}-${editTarget.kind === "division" ? editTarget.categoryId : ""}`} onClose={() => setEditTarget(null)} onSaved={setNotice} target={editTarget} />}
    <ConfirmDialog confirmDisabled={!canWrite} destructive open={removalTarget !== null} title={removalTarget?.kind === "tournament" ? `Delete ${removalTarget.name}?` : `Delete ${removalTarget?.name ?? "division"}?`} description={removalTarget?.kind === "tournament" ? "This permanently removes the tournament, all divisions, registrations, matches, and audit history. Players used by other tournaments are kept." : `This permanently removes ${removalTarget?.name ?? "this division"}, its registrations, matches, and audit history. Players used elsewhere are kept.`} confirmLabel={removalTarget?.kind === "tournament" ? "Delete tournament" : "Delete division"} onCancel={() => setRemovalTarget(null)} onConfirm={confirmRemoval} />
  </PageContainer>;
}