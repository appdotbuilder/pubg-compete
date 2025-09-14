import { db } from '../db';
import { 
  usersTable, 
  tournamentsTable, 
  tournamentRegistrationsTable, 
  transactionsTable 
} from '../db/schema';
import { type TournamentRegistrationInput, type TournamentRegistration } from '../schema';
import { eq, and, sql } from 'drizzle-orm';

export async function registerForTournament(input: TournamentRegistrationInput): Promise<TournamentRegistration> {
  try {
    // Start a database transaction to ensure atomicity
    const result = await db.transaction(async (tx) => {
      // 1. Verify tournament exists and is accepting registrations
      const tournament = await tx.select()
        .from(tournamentsTable)
        .where(eq(tournamentsTable.id, input.tournament_id))
        .execute();

      if (tournament.length === 0) {
        throw new Error('Tournament not found');
      }

      const tournamentData = tournament[0];
      
      // Check if tournament is open for registration
      if (tournamentData.status !== 'registration_open') {
        throw new Error('Tournament registration is not open');
      }

      // Check if tournament is full
      if (tournamentData.current_participants >= tournamentData.max_participants) {
        throw new Error('Tournament is full');
      }

      // Check registration dates
      const now = new Date();
      if (now < tournamentData.registration_start) {
        throw new Error('Registration has not started yet');
      }
      if (now > tournamentData.registration_end) {
        throw new Error('Registration has ended');
      }

      // 2. Verify user exists and is active
      const user = await tx.select()
        .from(usersTable)
        .where(eq(usersTable.id, input.user_id))
        .execute();

      if (user.length === 0) {
        throw new Error('User not found');
      }

      const userData = user[0];
      
      if (!userData.is_active) {
        throw new Error('User account is not active');
      }

      // 3. Check if user is already registered for this tournament
      const existingRegistration = await tx.select()
        .from(tournamentRegistrationsTable)
        .where(
          and(
            eq(tournamentRegistrationsTable.tournament_id, input.tournament_id),
            eq(tournamentRegistrationsTable.user_id, input.user_id),
            eq(tournamentRegistrationsTable.is_active, true)
          )
        )
        .execute();

      if (existingRegistration.length > 0) {
        throw new Error('User is already registered for this tournament');
      }

      // 4. Check if user has sufficient wallet balance
      const userWalletBalance = parseFloat(userData.wallet_balance);
      const entryFee = parseFloat(tournamentData.entry_fee);

      if (userWalletBalance < entryFee) {
        throw new Error('Insufficient wallet balance');
      }

      // 5. Deduct entry fee from user's wallet
      await tx.update(usersTable)
        .set({ 
          wallet_balance: (userWalletBalance - entryFee).toString(),
          updated_at: sql`NOW()`
        })
        .where(eq(usersTable.id, input.user_id))
        .execute();

      // 6. Create transaction record for the tournament fee
      await tx.insert(transactionsTable)
        .values({
          user_id: input.user_id,
          type: 'tournament_fee',
          amount: entryFee.toString(),
          status: 'completed',
          description: `Entry fee for tournament: ${tournamentData.title}`,
          tournament_id: input.tournament_id
        })
        .execute();

      // 7. Create tournament registration record
      const registrationResult = await tx.insert(tournamentRegistrationsTable)
        .values({
          tournament_id: input.tournament_id,
          user_id: input.user_id,
          registration_date: sql`NOW()`,
          is_active: true
        })
        .returning()
        .execute();

      // 8. Update tournament current participants count
      await tx.update(tournamentsTable)
        .set({ 
          current_participants: tournamentData.current_participants + 1,
          updated_at: sql`NOW()`
        })
        .where(eq(tournamentsTable.id, input.tournament_id))
        .execute();

      return registrationResult[0];
    });

    return result;
  } catch (error) {
    console.error('Tournament registration failed:', error);
    throw error;
  }
}

export async function unregisterFromTournament(tournamentId: number, userId: number): Promise<boolean> {
  try {
    // Start a database transaction to ensure atomicity
    const result = await db.transaction(async (tx) => {
      // 1. Get tournament details first
      const tournament = await tx.select()
        .from(tournamentsTable)
        .where(eq(tournamentsTable.id, tournamentId))
        .execute();

      if (tournament.length === 0) {
        throw new Error('Tournament not found');
      }

      const tournamentData = tournament[0];

      // 2. Verify user exists
      const user = await tx.select()
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .execute();

      if (user.length === 0) {
        throw new Error('User not found');
      }

      // 3. Find the active registration
      const registration = await tx.select()
        .from(tournamentRegistrationsTable)
        .where(
          and(
            eq(tournamentRegistrationsTable.tournament_id, tournamentId),
            eq(tournamentRegistrationsTable.user_id, userId),
            eq(tournamentRegistrationsTable.is_active, true)
          )
        )
        .execute();

      if (registration.length === 0) {
        throw new Error('No active registration found');
      }

      // 4. Check if unregistration is allowed (tournament not started)
      const now = new Date();
      if (now >= tournamentData.tournament_start) {
        throw new Error('Cannot unregister after tournament has started');
      }

      const userData = user[0];
      const currentBalance = parseFloat(userData.wallet_balance);
      const entryFee = parseFloat(tournamentData.entry_fee);

      // 5. Refund entry fee to user's wallet
      await tx.update(usersTable)
        .set({ 
          wallet_balance: (currentBalance + entryFee).toString(),
          updated_at: sql`NOW()`
        })
        .where(eq(usersTable.id, userId))
        .execute();

      // 6. Create refund transaction record
      await tx.insert(transactionsTable)
        .values({
          user_id: userId,
          type: 'refund',
          amount: entryFee.toString(),
          status: 'completed',
          description: `Refund for tournament unregistration: ${tournamentData.title}`,
          tournament_id: tournamentId
        })
        .execute();

      // 7. Deactivate the registration
      await tx.update(tournamentRegistrationsTable)
        .set({ 
          is_active: false 
        })
        .where(eq(tournamentRegistrationsTable.id, registration[0].id))
        .execute();

      // 8. Update tournament current participants count
      await tx.update(tournamentsTable)
        .set({ 
          current_participants: tournamentData.current_participants - 1,
          updated_at: sql`NOW()`
        })
        .where(eq(tournamentsTable.id, tournamentId))
        .execute();

      return true;
    });

    return result;
  } catch (error) {
    console.error('Tournament unregistration failed:', error);
    throw error;
  }
}