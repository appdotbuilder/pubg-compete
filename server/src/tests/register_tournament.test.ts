import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  usersTable, 
  tournamentsTable, 
  tournamentRegistrationsTable,
  transactionsTable
} from '../db/schema';
import { type TournamentRegistrationInput } from '../schema';
import { registerForTournament, unregisterFromTournament } from '../handlers/register_tournament';
import { eq, and } from 'drizzle-orm';

describe('Tournament Registration Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create a test user
  const createTestUser = async (walletBalance = 100.00) => {
    const result = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'player',
        pubg_username: 'testpubguser',
        wallet_balance: walletBalance.toString(),
        is_active: true
      })
      .returning()
      .execute();

    return result[0];
  };

  // Helper function to create a test organizer
  const createTestOrganizer = async () => {
    const result = await db.insert(usersTable)
      .values({
        username: 'organizer',
        email: 'organizer@example.com',
        password_hash: 'hashedpassword',
        role: 'organizer',
        pubg_username: 'organizerpubg',
        wallet_balance: '1000.00',
        is_active: true
      })
      .returning()
      .execute();

    return result[0];
  };

  // Helper function to create a test tournament
  const createTestTournament = async (organizerId: number, options: Partial<any> = {}) => {
    const now = new Date();
    const registrationStart = new Date(now.getTime() - 24 * 60 * 60 * 1000); // 1 day ago
    const registrationEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 1 day from now
    const tournamentStart = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000); // 2 days from now
    const tournamentEnd = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000); // 3 days from now

    const result = await db.insert(tournamentsTable)
      .values({
        title: 'Test Tournament',
        description: 'A test tournament',
        entry_fee: '25.00',
        prize_pool: '500.00',
        max_participants: 20,
        current_participants: 0,
        status: 'registration_open',
        registration_start: registrationStart,
        registration_end: registrationEnd,
        tournament_start: tournamentStart,
        tournament_end: tournamentEnd,
        organizer_id: organizerId,
        ...options
      })
      .returning()
      .execute();

    return result[0];
  };

  describe('registerForTournament', () => {
    it('should successfully register a user for a tournament', async () => {
      const user = await createTestUser(100.00);
      const organizer = await createTestOrganizer();
      const tournament = await createTestTournament(organizer.id);

      const input: TournamentRegistrationInput = {
        tournament_id: tournament.id,
        user_id: user.id
      };

      const result = await registerForTournament(input);

      // Verify registration was created
      expect(result.tournament_id).toEqual(tournament.id);
      expect(result.user_id).toEqual(user.id);
      expect(result.is_active).toBe(true);
      expect(result.id).toBeDefined();
      expect(result.registration_date).toBeInstanceOf(Date);

      // Verify registration exists in database
      const registrations = await db.select()
        .from(tournamentRegistrationsTable)
        .where(eq(tournamentRegistrationsTable.id, result.id))
        .execute();

      expect(registrations).toHaveLength(1);
      expect(registrations[0].is_active).toBe(true);

      // Verify user wallet balance was deducted
      const updatedUser = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, user.id))
        .execute();

      expect(parseFloat(updatedUser[0].wallet_balance)).toEqual(75.00); // 100 - 25

      // Verify tournament participant count was updated
      const updatedTournament = await db.select()
        .from(tournamentsTable)
        .where(eq(tournamentsTable.id, tournament.id))
        .execute();

      expect(updatedTournament[0].current_participants).toEqual(1);

      // Verify transaction record was created
      const transactions = await db.select()
        .from(transactionsTable)
        .where(
          and(
            eq(transactionsTable.user_id, user.id),
            eq(transactionsTable.type, 'tournament_fee')
          )
        )
        .execute();

      expect(transactions).toHaveLength(1);
      expect(parseFloat(transactions[0].amount)).toEqual(25.00);
      expect(transactions[0].status).toEqual('completed');
    });

    it('should throw error for non-existent tournament', async () => {
      const user = await createTestUser();

      const input: TournamentRegistrationInput = {
        tournament_id: 999999,
        user_id: user.id
      };

      await expect(registerForTournament(input)).rejects.toThrow(/tournament not found/i);
    });

    it('should throw error for non-existent user', async () => {
      const organizer = await createTestOrganizer();
      const tournament = await createTestTournament(organizer.id);

      const input: TournamentRegistrationInput = {
        tournament_id: tournament.id,
        user_id: 999999
      };

      await expect(registerForTournament(input)).rejects.toThrow(/user not found/i);
    });

    it('should throw error for insufficient wallet balance', async () => {
      const user = await createTestUser(10.00); // Less than entry fee
      const organizer = await createTestOrganizer();
      const tournament = await createTestTournament(organizer.id);

      const input: TournamentRegistrationInput = {
        tournament_id: tournament.id,
        user_id: user.id
      };

      await expect(registerForTournament(input)).rejects.toThrow(/insufficient wallet balance/i);
    });

    it('should throw error when tournament is full', async () => {
      const user = await createTestUser();
      const organizer = await createTestOrganizer();
      const tournament = await createTestTournament(organizer.id, {
        max_participants: 1,
        current_participants: 1 // Already full
      });

      const input: TournamentRegistrationInput = {
        tournament_id: tournament.id,
        user_id: user.id
      };

      await expect(registerForTournament(input)).rejects.toThrow(/tournament is full/i);
    });

    it('should throw error when registration is not open', async () => {
      const user = await createTestUser();
      const organizer = await createTestOrganizer();
      const tournament = await createTestTournament(organizer.id, {
        status: 'upcoming'
      });

      const input: TournamentRegistrationInput = {
        tournament_id: tournament.id,
        user_id: user.id
      };

      await expect(registerForTournament(input)).rejects.toThrow(/registration is not open/i);
    });

    it('should throw error for inactive user', async () => {
      // Create inactive user
      const userResult = await db.insert(usersTable)
        .values({
          username: 'inactiveuser',
          email: 'inactive@example.com',
          password_hash: 'hashedpassword',
          role: 'player',
          pubg_username: 'inactivepubg',
          wallet_balance: '100.00',
          is_active: false
        })
        .returning()
        .execute();

      const organizer = await createTestOrganizer();
      const tournament = await createTestTournament(organizer.id);

      const input: TournamentRegistrationInput = {
        tournament_id: tournament.id,
        user_id: userResult[0].id
      };

      await expect(registerForTournament(input)).rejects.toThrow(/user account is not active/i);
    });

    it('should throw error when user is already registered', async () => {
      const user = await createTestUser();
      const organizer = await createTestOrganizer();
      const tournament = await createTestTournament(organizer.id);

      const input: TournamentRegistrationInput = {
        tournament_id: tournament.id,
        user_id: user.id
      };

      // First registration should succeed
      await registerForTournament(input);

      // Second registration should fail
      await expect(registerForTournament(input)).rejects.toThrow(/already registered/i);
    });

    it('should throw error when registration period has ended', async () => {
      const user = await createTestUser();
      const organizer = await createTestOrganizer();
      
      const now = new Date();
      const pastDate = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000); // 2 days ago
      
      const tournament = await createTestTournament(organizer.id, {
        registration_start: pastDate,
        registration_end: pastDate // Registration ended in the past
      });

      const input: TournamentRegistrationInput = {
        tournament_id: tournament.id,
        user_id: user.id
      };

      await expect(registerForTournament(input)).rejects.toThrow(/registration has ended/i);
    });
  });

  describe('unregisterFromTournament', () => {
    it('should successfully unregister a user from tournament', async () => {
      const user = await createTestUser(100.00);
      const organizer = await createTestOrganizer();
      const tournament = await createTestTournament(organizer.id);

      // First register the user
      const input: TournamentRegistrationInput = {
        tournament_id: tournament.id,
        user_id: user.id
      };

      await registerForTournament(input);

      // Verify user's balance after registration
      let updatedUser = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, user.id))
        .execute();

      expect(parseFloat(updatedUser[0].wallet_balance)).toEqual(75.00); // 100 - 25

      // Now unregister
      const result = await unregisterFromTournament(tournament.id, user.id);
      expect(result).toBe(true);

      // Verify registration was deactivated
      const registrations = await db.select()
        .from(tournamentRegistrationsTable)
        .where(
          and(
            eq(tournamentRegistrationsTable.tournament_id, tournament.id),
            eq(tournamentRegistrationsTable.user_id, user.id)
          )
        )
        .execute();

      expect(registrations[0].is_active).toBe(false);

      // Verify refund was processed
      updatedUser = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, user.id))
        .execute();

      expect(parseFloat(updatedUser[0].wallet_balance)).toEqual(100.00); // Back to original

      // Verify tournament participant count was decremented
      const updatedTournament = await db.select()
        .from(tournamentsTable)
        .where(eq(tournamentsTable.id, tournament.id))
        .execute();

      expect(updatedTournament[0].current_participants).toEqual(0);

      // Verify refund transaction was created
      const refundTransactions = await db.select()
        .from(transactionsTable)
        .where(
          and(
            eq(transactionsTable.user_id, user.id),
            eq(transactionsTable.type, 'refund')
          )
        )
        .execute();

      expect(refundTransactions).toHaveLength(1);
      expect(parseFloat(refundTransactions[0].amount)).toEqual(25.00);
      expect(refundTransactions[0].status).toEqual('completed');
    });

    it('should throw error when no active registration exists', async () => {
      const user = await createTestUser();
      const organizer = await createTestOrganizer();
      const tournament = await createTestTournament(organizer.id);

      await expect(unregisterFromTournament(tournament.id, user.id))
        .rejects.toThrow(/no active registration found/i);
    });

    it('should throw error when tournament has already started', async () => {
      const user = await createTestUser(100.00);
      const organizer = await createTestOrganizer();
      
      const now = new Date();
      const pastDate = new Date(now.getTime() - 1 * 60 * 60 * 1000); // 1 hour ago
      
      const tournament = await createTestTournament(organizer.id, {
        tournament_start: pastDate // Tournament already started
      });

      // First register the user
      await registerForTournament({
        tournament_id: tournament.id,
        user_id: user.id
      });

      await expect(unregisterFromTournament(tournament.id, user.id))
        .rejects.toThrow(/cannot unregister after tournament has started/i);
    });

    it('should throw error for non-existent tournament', async () => {
      const user = await createTestUser();

      await expect(unregisterFromTournament(999999, user.id))
        .rejects.toThrow(/tournament not found/i);
    });

    it('should throw error for non-existent user', async () => {
      const organizer = await createTestOrganizer();
      const tournament = await createTestTournament(organizer.id);

      await expect(unregisterFromTournament(tournament.id, 999999))
        .rejects.toThrow(/user not found/i);
    });
  });
});