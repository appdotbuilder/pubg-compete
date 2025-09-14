import { db } from '../db';
import { tournamentsTable, tournamentRegistrationsTable } from '../db/schema';
import { type Tournament, type TournamentRegistration } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function getUserRegisteredTournaments(userId: number): Promise<Tournament[]> {
  try {
    // Join tournaments table with registrations to get tournaments the user is registered for
    const results = await db.select()
      .from(tournamentsTable)
      .innerJoin(
        tournamentRegistrationsTable,
        eq(tournamentsTable.id, tournamentRegistrationsTable.tournament_id)
      )
      .where(
        and(
          eq(tournamentRegistrationsTable.user_id, userId),
          eq(tournamentRegistrationsTable.is_active, true)
        )
      )
      .execute();

    // Extract tournament data and convert numeric fields
    return results.map(result => {
      const tournament = result.tournaments;
      return {
        ...tournament,
        entry_fee: parseFloat(tournament.entry_fee),
        prize_pool: parseFloat(tournament.prize_pool)
      };
    });
  } catch (error) {
    console.error('Failed to get user registered tournaments:', error);
    throw error;
  }
}

export async function getUserTournamentRegistrations(userId: number): Promise<TournamentRegistration[]> {
  try {
    // Get all tournament registrations for the user
    const results = await db.select()
      .from(tournamentRegistrationsTable)
      .where(eq(tournamentRegistrationsTable.user_id, userId))
      .execute();

    // Return the registrations as-is (no numeric conversions needed for this table)
    return results;
  } catch (error) {
    console.error('Failed to get user tournament registrations:', error);
    throw error;
  }
}