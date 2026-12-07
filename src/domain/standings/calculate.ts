import type { AppDatabase, ID, Standing } from "@/domain/types";

export function calculateStandings(database: AppDatabase, categoryId: ID, teamIds?: ID[]): Standing[] {
  const category = database.tournaments.flatMap((tournament) => tournament.categories).find((item) => item.id === categoryId);
  if (!category) return [];

  const selectedTeamIds = teamIds ? new Set(teamIds) : null;
  const teams = new Map(database.teams.filter((team) => category.participants.includes(team.id) && (!selectedTeamIds || selectedTeamIds.has(team.id))).map((team) => [team.id, team]));
  const standings = new Map([...teams.values()].map((team) => [team.id, {
    teamId: team.id,
    teamName: team.name,
    played: 0,
    won: 0,
    lost: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    tablePoints: 0,
  }]));

  database.matches.filter((match) => match.categoryId === categoryId && match.stage !== "elimination" && match.status === "completed").forEach((match) => {
    if (!match.team1Id || !match.team2Id || !match.winnerId) return;
    const team1Standing = standings.get(match.team1Id);
    const team2Standing = standings.get(match.team2Id);
    if (!team1Standing || !team2Standing) return;

    team1Standing.played += 1;
    team2Standing.played += 1;
    match.scores.forEach((score) => {
      team1Standing.pointsFor += score.team1Score;
      team1Standing.pointsAgainst += score.team2Score;
      team2Standing.pointsFor += score.team2Score;
      team2Standing.pointsAgainst += score.team1Score;
    });
    const winnerStanding = match.winnerId === match.team1Id ? team1Standing : team2Standing;
    const loserStanding = match.winnerId === match.team1Id ? team2Standing : team1Standing;
    winnerStanding.won += 1;
    winnerStanding.tablePoints += 3;
    loserStanding.lost += 1;
  });

  return [...standings.values()].sort((first, second) =>
    second.tablePoints - first.tablePoints ||
    (second.pointsFor - second.pointsAgainst) - (first.pointsFor - first.pointsAgainst) ||
    second.pointsFor - first.pointsFor ||
    first.teamName.localeCompare(second.teamName),
  );
}