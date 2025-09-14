import { db } from '../db';
import { tournamentsTable } from '../db/schema';
import { type Tournament } from '../schema';
import { eq, and, lt, gte } from 'drizzle-orm';

export async function getTournaments(): Promise<Tournament[]> {
  try {
    const results = await db.select()
      .from(tournamentsTable)
      .execute();

    // Convert numeric fields back to numbers
    return results.map(tournament => ({
      ...tournament,
      entry_fee: parseFloat(tournament.entry_fee),
      prize_pool: parseFloat(tournament.prize_pool)
    }));
  } catch (error) {
    console.error('Failed to fetch tournaments:', error);
    throw error;
  }
}

export async function getAvailableTournaments(): Promise<Tournament[]> {
  try {
    const now = new Date();
    
    const results = await db.select()
      .from(tournamentsTable)
      .where(
        and(
          eq(tournamentsTable.status, 'registration_open'),
          lt(tournamentsTable.current_participants, tournamentsTable.max_participants),
          gte(tournamentsTable.registration_end, now)
        )
      )
      .execute();

    // Convert numeric fields back to numbers
    return results.map(tournament => ({
      ...tournament,
      entry_fee: parseFloat(tournament.entry_fee),
      prize_pool: parseFloat(tournament.prize_pool)
    }));
  } catch (error) {
    console.error('Failed to fetch available tournaments:', error);
    throw error;
  }
}

export async function getTournament(tournamentId: number): Promise<Tournament | null> {
  try {
    const results = await db.select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, tournamentId))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const tournament = results[0];
    
    // Convert numeric fields back to numbers
    return {
      ...tournament,
      entry_fee: parseFloat(tournament.entry_fee),
      prize_pool: parseFloat(tournament.prize_pool)
    };
  } catch (error) {
    console.error('Failed to fetch tournament:', error);
    throw error;
  }
}