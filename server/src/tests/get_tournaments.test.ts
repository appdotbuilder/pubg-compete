import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, tournamentsTable } from '../db/schema';
import { getTournaments, getAvailableTournaments, getTournament } from '../handlers/get_tournaments';

describe('Tournament Getters', () => {
  let organizerId: number;

  beforeEach(async () => {
    await createDB();
    
    // Create a test organizer
    const organizer = await db.insert(usersTable)
      .values({
        username: 'testorganizer',
        email: 'organizer@test.com',
        password_hash: 'hashedpassword',
        role: 'organizer'
      })
      .returning()
      .execute();
    
    organizerId = organizer[0].id;
  });

  afterEach(resetDB);

  describe('getTournaments', () => {
    it('should return empty array when no tournaments exist', async () => {
      const tournaments = await getTournaments();
      expect(tournaments).toEqual([]);
    });

    it('should fetch all tournaments', async () => {
      // Create test tournaments
      await db.insert(tournamentsTable)
        .values([
          {
            title: 'Tournament 1',
            description: 'First tournament',
            entry_fee: '10.00',
            prize_pool: '100.00',
            max_participants: 10,
            status: 'upcoming',
            registration_start: new Date('2024-01-01'),
            registration_end: new Date('2024-01-10'),
            tournament_start: new Date('2024-01-15'),
            tournament_end: new Date('2024-01-16'),
            organizer_id: organizerId
          },
          {
            title: 'Tournament 2',
            description: 'Second tournament',
            entry_fee: '25.50',
            prize_pool: '500.00',
            max_participants: 20,
            status: 'registration_open',
            registration_start: new Date('2024-01-01'),
            registration_end: new Date('2024-12-31'),
            tournament_start: new Date('2024-02-01'),
            tournament_end: new Date('2024-02-02'),
            organizer_id: organizerId
          }
        ])
        .execute();

      const tournaments = await getTournaments();
      
      expect(tournaments).toHaveLength(2);
      
      // Verify first tournament
      expect(tournaments[0].title).toBe('Tournament 1');
      expect(tournaments[0].entry_fee).toBe(10.00);
      expect(tournaments[0].prize_pool).toBe(100.00);
      expect(typeof tournaments[0].entry_fee).toBe('number');
      expect(typeof tournaments[0].prize_pool).toBe('number');
      
      // Verify second tournament
      expect(tournaments[1].title).toBe('Tournament 2');
      expect(tournaments[1].entry_fee).toBe(25.50);
      expect(tournaments[1].prize_pool).toBe(500.00);
      expect(typeof tournaments[1].entry_fee).toBe('number');
      expect(typeof tournaments[1].prize_pool).toBe('number');
    });
  });

  describe('getAvailableTournaments', () => {
    it('should return empty array when no available tournaments exist', async () => {
      const tournaments = await getAvailableTournaments();
      expect(tournaments).toEqual([]);
    });

    it('should only return tournaments open for registration', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);

      await db.insert(tournamentsTable)
        .values([
          {
            title: 'Available Tournament',
            entry_fee: '10.00',
            prize_pool: '100.00',
            max_participants: 10,
            current_participants: 5,
            status: 'registration_open',
            registration_start: new Date('2024-01-01'),
            registration_end: futureDate,
            tournament_start: futureDate,
            tournament_end: futureDate,
            organizer_id: organizerId
          },
          {
            title: 'Closed Tournament',
            entry_fee: '15.00',
            prize_pool: '150.00',
            max_participants: 8,
            current_participants: 3,
            status: 'registration_closed',
            registration_start: new Date('2024-01-01'),
            registration_end: futureDate,
            tournament_start: futureDate,
            tournament_end: futureDate,
            organizer_id: organizerId
          },
          {
            title: 'Upcoming Tournament',
            entry_fee: '20.00',
            prize_pool: '200.00',
            max_participants: 12,
            current_participants: 2,
            status: 'upcoming',
            registration_start: new Date('2024-01-01'),
            registration_end: futureDate,
            tournament_start: futureDate,
            tournament_end: futureDate,
            organizer_id: organizerId
          }
        ])
        .execute();

      const tournaments = await getAvailableTournaments();
      
      expect(tournaments).toHaveLength(1);
      expect(tournaments[0].title).toBe('Available Tournament');
      expect(tournaments[0].status).toBe('registration_open');
      expect(tournaments[0].current_participants).toBeLessThan(tournaments[0].max_participants);
    });

    it('should not return full tournaments', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);

      await db.insert(tournamentsTable)
        .values([
          {
            title: 'Full Tournament',
            entry_fee: '10.00',
            prize_pool: '100.00',
            max_participants: 5,
            current_participants: 5, // Same as max - should not be available
            status: 'registration_open',
            registration_start: new Date('2024-01-01'),
            registration_end: futureDate,
            tournament_start: futureDate,
            tournament_end: futureDate,
            organizer_id: organizerId
          },
          {
            title: 'Available Tournament',
            entry_fee: '15.00',
            prize_pool: '150.00',
            max_participants: 10,
            current_participants: 8, // Less than max - should be available
            status: 'registration_open',
            registration_start: new Date('2024-01-01'),
            registration_end: futureDate,
            tournament_start: futureDate,
            tournament_end: futureDate,
            organizer_id: organizerId
          }
        ])
        .execute();

      const tournaments = await getAvailableTournaments();
      
      expect(tournaments).toHaveLength(1);
      expect(tournaments[0].title).toBe('Available Tournament');
      expect(tournaments[0].current_participants).toBeLessThan(tournaments[0].max_participants);
    });

    it('should not return tournaments with expired registration', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);
      
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);

      await db.insert(tournamentsTable)
        .values([
          {
            title: 'Expired Registration',
            entry_fee: '10.00',
            prize_pool: '100.00',
            max_participants: 10,
            current_participants: 5,
            status: 'registration_open',
            registration_start: new Date('2024-01-01'),
            registration_end: pastDate, // Registration already ended
            tournament_start: futureDate,
            tournament_end: futureDate,
            organizer_id: organizerId
          },
          {
            title: 'Valid Registration',
            entry_fee: '15.00',
            prize_pool: '150.00',
            max_participants: 10,
            current_participants: 5,
            status: 'registration_open',
            registration_start: new Date('2024-01-01'),
            registration_end: futureDate, // Registration still open
            tournament_start: futureDate,
            tournament_end: futureDate,
            organizer_id: organizerId
          }
        ])
        .execute();

      const tournaments = await getAvailableTournaments();
      
      expect(tournaments).toHaveLength(1);
      expect(tournaments[0].title).toBe('Valid Registration');
      expect(tournaments[0].registration_end).toEqual(futureDate);
    });

    it('should convert numeric fields correctly', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);

      await db.insert(tournamentsTable)
        .values({
          title: 'Test Tournament',
          entry_fee: '25.99',
          prize_pool: '1000.50',
          max_participants: 10,
          current_participants: 3,
          status: 'registration_open',
          registration_start: new Date('2024-01-01'),
          registration_end: futureDate,
          tournament_start: futureDate,
          tournament_end: futureDate,
          organizer_id: organizerId
        })
        .execute();

      const tournaments = await getAvailableTournaments();
      
      expect(tournaments).toHaveLength(1);
      expect(tournaments[0].entry_fee).toBe(25.99);
      expect(tournaments[0].prize_pool).toBe(1000.50);
      expect(typeof tournaments[0].entry_fee).toBe('number');
      expect(typeof tournaments[0].prize_pool).toBe('number');
    });
  });

  describe('getTournament', () => {
    it('should return null for non-existent tournament', async () => {
      const tournament = await getTournament(999);
      expect(tournament).toBeNull();
    });

    it('should fetch specific tournament by ID', async () => {
      const insertResult = await db.insert(tournamentsTable)
        .values({
          title: 'Specific Tournament',
          description: 'A specific tournament for testing',
          entry_fee: '35.75',
          prize_pool: '750.25',
          max_participants: 15,
          current_participants: 7,
          status: 'registration_open',
          registration_start: new Date('2024-01-01'),
          registration_end: new Date('2024-12-31'),
          tournament_start: new Date('2024-02-01'),
          tournament_end: new Date('2024-02-02'),
          organizer_id: organizerId
        })
        .returning()
        .execute();

      const tournamentId = insertResult[0].id;
      const tournament = await getTournament(tournamentId);
      
      expect(tournament).not.toBeNull();
      expect(tournament!.id).toBe(tournamentId);
      expect(tournament!.title).toBe('Specific Tournament');
      expect(tournament!.description).toBe('A specific tournament for testing');
      expect(tournament!.entry_fee).toBe(35.75);
      expect(tournament!.prize_pool).toBe(750.25);
      expect(tournament!.max_participants).toBe(15);
      expect(tournament!.current_participants).toBe(7);
      expect(tournament!.status).toBe('registration_open');
      expect(tournament!.organizer_id).toBe(organizerId);
      
      // Verify numeric types are converted correctly
      expect(typeof tournament!.entry_fee).toBe('number');
      expect(typeof tournament!.prize_pool).toBe('number');
      
      // Verify date fields
      expect(tournament!.created_at).toBeInstanceOf(Date);
      expect(tournament!.updated_at).toBeInstanceOf(Date);
      expect(tournament!.registration_start).toBeInstanceOf(Date);
      expect(tournament!.registration_end).toBeInstanceOf(Date);
      expect(tournament!.tournament_start).toBeInstanceOf(Date);
      expect(tournament!.tournament_end).toBeInstanceOf(Date);
    });

    it('should handle tournaments with null description', async () => {
      const insertResult = await db.insert(tournamentsTable)
        .values({
          title: 'No Description Tournament',
          description: null,
          entry_fee: '20.00',
          prize_pool: '200.00',
          max_participants: 8,
          status: 'upcoming',
          registration_start: new Date('2024-01-01'),
          registration_end: new Date('2024-01-10'),
          tournament_start: new Date('2024-01-15'),
          tournament_end: new Date('2024-01-16'),
          organizer_id: organizerId
        })
        .returning()
        .execute();

      const tournament = await getTournament(insertResult[0].id);
      
      expect(tournament).not.toBeNull();
      expect(tournament!.title).toBe('No Description Tournament');
      expect(tournament!.description).toBeNull();
    });
  });
});