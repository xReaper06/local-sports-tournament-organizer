"use client";

import { Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import PageContainer from "@/components/layout/page-container";
import ConfirmDialog from "@/components/shared/confirm-dialog";
import EmptyState from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { registerNamedEntry, removeRegistrationEntry, updateRegistrationEntry } from "@/features/teams/services/team.service";
import { useAppDatabase } from "@/providers/app-provider";

export default function TeamManager() {
  const { database, updateDatabase, canWrite } = useAppDatabase();
  const [tournamentId, setTournamentId] = useState(database.tournaments[0]?.id ?? "");
  const tournament = database.tournaments.find((item) => item.id === tournamentId) ?? database.tournaments[0];
  const [categoryId, setCategoryId] = useState(tournament?.categories[0]?.id ?? "");
  const category = tournament?.categories.find((item) => item.id === categoryId) ?? tournament?.categories[0];
  const [notice, setNotice] = useState("");
  const [removalTarget, setRemovalTarget] = useState<{ id: string; name: string } | null>(null);
  const [editingEntry, setEditingEntry] = useState<{ id: string; name: string; playerNames: string[] } | null>(null);
  const [editError, setEditError] = useState("");

  function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tournament || !category) return;
    const formData = new FormData(event.currentTarget);
    const playerNames = category.type === "singles"
      ? [String(formData.get("playerName") ?? "")]
      : [String(formData.get("playerOne") ?? ""), String(formData.get("playerTwo") ?? "")];

    try {
      const next = registerNamedEntry(database, {
        tournamentId: tournament.id,
        categoryId: category.id,
        playerNames,
      });
      updateDatabase(() => next);
      setNotice(`Entry registered in ${category.name}.`);
      event.currentTarget.reset();
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Entry could not be registered.");
    }
  }

  function confirmRemoveEntry() {
    if (!removalTarget || !canWrite) return;
    try {
      const next = removeRegistrationEntry(database, removalTarget.id);
      updateDatabase(() => next);
      setNotice(`${removalTarget.name} was removed from the division. Regenerate its draw before scheduling more matches.`);
      setRemovalTarget(null);
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Registration could not be removed.");
    }
  }

  function saveParticipantEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingEntry || !canWrite) return;
    try {
      const next = updateRegistrationEntry(database, editingEntry.id, editingEntry.playerNames);
      updateDatabase(() => next);
      setNotice(`${editingEntry.name} was updated. Linked tournament entries use the new name.`);
      setEditingEntry(null);
      setEditError("");
    } catch (caught) {
      setEditError(caught instanceof Error ? caught.message : "Participant could not be updated.");
    }
  }

  const teams = database.teams.filter((team) => team.categoryId === category?.id);
  const playerNames = new Map(database.players.map((player) => [player.id, `${player.firstName} ${player.lastName}`.trim()]));
  const atCapacity = Boolean(category?.maxParticipants && teams.length >= category.maxParticipants);

  return <PageContainer>
    <section className="page-heading"><div><p className="eyebrow">TOURNAMENT ROSTER</p><h1>Registration<span className="heading-period">.</span></h1><p className="heading-subtitle">Add players to a tournament division by name.</p></div></section>
    {notice && <p className="inline-success" role="status">{notice}</p>}
    {database.tournaments.length ? <Card className="registration-card">
      <CardHeader className="registration-card-header">
        <div><p className="section-kicker">EVENT SETUP</p><CardTitle>Choose tournament and division</CardTitle></div>
        <div className="registration-selectors">
          <div className="registration-control"><Label>Tournament</Label><Select onValueChange={(value) => { if (!value) return; setTournamentId(value); setCategoryId(""); }} value={tournament?.id ?? null}>
            <SelectTrigger className="registration-select-trigger"><SelectValue placeholder="Choose a tournament" /></SelectTrigger>
            <SelectContent>{database.tournaments.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent>
          </Select></div>
          {tournament?.categories.length ? <div className="registration-control"><Label>Division</Label><Select onValueChange={(value) => { if (value) setCategoryId(value); }} value={category?.id ?? null}>
            <SelectTrigger className="registration-select-trigger"><SelectValue placeholder="Choose a division" /></SelectTrigger>
            <SelectContent>{tournament.categories.map((item) => <SelectItem key={item.id} value={item.id}>{item.name} · {item.type}</SelectItem>)}</SelectContent>
          </Select></div> : <p className="registration-no-division">This tournament has no divisions yet. <Link href="/tournaments">Set up a division</Link></p>}
        </div>
      </CardHeader>
      <CardContent className="registration-card-content">
        {category && <>
          <div className="registration-heading"><div><p className="section-kicker">{category.name.toUpperCase()}</p><h2>Register {category.type === "singles" ? "a player" : "a doubles pair"}</h2></div><span className="result-count">{teams.length}{category.maxParticipants ? ` / ${category.maxParticipants}` : ""} ENTRIES</span></div>
          <form className="name-registration-form" onSubmit={submitEntry}>
            <div className="name-registration-fields">
              <div className="registration-control"><Label htmlFor="player-one-name">{category.type === "singles" ? "Player name" : "First player name"}</Label><Input autoComplete="name" id="player-one-name" maxLength={100} name={category.type === "singles" ? "playerName" : "playerOne"} placeholder="Full name" required /></div>
              {category.type === "doubles" && <div className="registration-control"><Label htmlFor="player-two-name">Second player name</Label><Input autoComplete="name" id="player-two-name" maxLength={100} name="playerTwo" placeholder="Full name" required /></div>}
            </div>
            <Button className="registration-submit" disabled={!canWrite || atCapacity} type="submit"><Plus data-icon="inline-start" /> Register {category.type === "singles" ? "player" : "pair"}</Button>
          </form>
          <div className="registration-heading registered-heading"><div><p className="section-kicker">CURRENT DIVISION</p><h2>Registered entries</h2></div><span className="registration-format">{category.type} · {category.format.replaceAll("-", " ")}</span></div>
          {teams.length ? <div className="table-scroll"><table className="tournament-table"><thead><tr><th>SEED</th><th>ENTRY</th><th>PLAYERS</th><th aria-label="Actions" /></tr></thead><tbody>{teams.map((team) => <tr key={team.id}><td>{team.seed ?? "—"}</td><td><strong className="table-player-name">{team.name}</strong></td><td>{team.playerIds.map((id) => playerNames.get(id)).filter(Boolean).join(" · ")}</td><td><div className="registration-row-actions"><Button aria-label={`Edit ${team.name} participants`} className="remove-record-button" disabled={!canWrite} onClick={() => { setEditingEntry({ id: team.id, name: team.name, playerNames: team.playerIds.map((id) => playerNames.get(id) ?? "") }); setEditError(""); }} title="Edit participant names" type="button" variant="ghost"><Pencil size={14} /></Button><Button aria-label={`Remove ${team.name} registration`} className="remove-record-button" disabled={!canWrite} onClick={() => setRemovalTarget({ id: team.id, name: team.name })} title="Remove registration" type="button" variant="ghost"><Trash2 size={15} /></Button></div></td></tr>)}</tbody></table></div> : <EmptyState icon={UsersRound} title="No entries yet" description="Add the first name to this tournament division." />}
        </>}
      </CardContent>
    </Card> : <EmptyState icon={UsersRound} title="Create a tournament first" description="Player registration is available inside a tournament division." action={<Link className="secondary-button" href="/tournaments">Create tournament</Link>} />}
    <Dialog open={editingEntry !== null} onOpenChange={(open) => { if (!open) { setEditingEntry(null); setEditError(""); } }}>
      <DialogContent className="edit-record-dialog">
        <DialogHeader><DialogTitle>Edit participant names</DialogTitle><DialogDescription>Names are shared across this player&apos;s tournament entries. Existing match links remain intact.</DialogDescription></DialogHeader>
        <form className="edit-record-form" onSubmit={saveParticipantEdit}>
          {editingEntry?.playerNames.map((name, index) => <div className="edit-form-field" key={`${editingEntry.id}-${index}`}><Label htmlFor={`edit-entry-player-${index}`}>{editingEntry.playerNames.length === 1 ? "Player name" : `Player ${index + 1} name`}</Label><Input autoFocus={index === 0} id={`edit-entry-player-${index}`} maxLength={100} onChange={(event) => setEditingEntry((current) => current ? { ...current, playerNames: current.playerNames.map((currentName, currentIndex) => currentIndex === index ? event.target.value : currentName) } : current)} required value={name} /></div>)}
          {editError && <p className="form-error" role="alert">{editError}</p>}
          <DialogFooter><Button disabled={!canWrite} type="submit">Save participant names</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <ConfirmDialog confirmDisabled={!canWrite} destructive open={removalTarget !== null} title={`Remove ${removalTarget?.name ?? "registration"}?`} description="This removes the entry and clears matches and result history for the selected division so its draw can be rebuilt. A player record is kept if another tournament still uses it." confirmLabel="Remove registration" onCancel={() => setRemovalTarget(null)} onConfirm={confirmRemoveEntry} />
  </PageContainer>;
}