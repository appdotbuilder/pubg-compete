import { db } from '../db';
import { tournamentsTable, usersTable } from '../db/schema';
import { type CreateTournamentInput, type Tournament } from '../schema';
import { eq } from 'drizzle-orm';

export const createTournament = async (input: CreateTournamentInput): Promise<Tournament> => {
  try {
    // Validate that organizer exists and has the correct role
    const organizer = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.organizer_id))
      .execute();

    if (organizer.length === 0) {
      throw new Error('Organizer not found');
    }

    if (organizer[0].role !== 'organizer' && organizer[0].role !== 'admin') {
      throw new Error('User does not have organizer permissions');
    }

    // Insert tournament record
    const result = await db.insert(tournamentsTable)
      .values({
        title: input.title,
        description: input.description,
        entry_fee: input.entry_fee.toString(), // Convert number to string for numeric column
        prize_pool: input.prize_pool.toString(), // Convert number to string for numeric column
        max_participants: input.max_participants,
        registration_start: input.registration_start,
        registration_end: input.registration_end,
        tournament_start: input.tournament_start,
        tournament_end: input.tournament_end,
        organizer_id: input.organizer_id
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const tournament = result[0];
    return {
      ...tournament,
      entry_fee: parseFloat(tournament.entry_fee), // Convert string back to number
      prize_pool: parseFloat(tournament.prize_pool) // Convert string back to number
    };
  } catch (error) {
    console.error('Tournament creation failed:', error);
    throw error;
  }
};