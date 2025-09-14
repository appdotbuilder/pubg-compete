import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, tournamentsTable, tournamentRegistrationsTable } from '../db/schema';
import { getUserRegisteredTournaments, getUserTournamentRegistrations } from '../handlers/get_user_tournaments';
import type { CreateUserInput, CreateTournamentInput } from '../schema';

describe('getUserRegisteredTournaments and getUserTournamentRegistrations', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when user has no tournament registrations', async () => {
    // Create a user with no registrations
    const userInput: CreateUserInput = {
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123',
      role: 'player',
      pubg_username: 'testpubg'
    };

    const userResult = await db.insert(usersTable)
      .values({
        ...userInput,
        password_hash: 'dummy_hash_' + userInput.password
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Test both functions
    const tournaments = await getUserRegisteredTournaments(userId);
    const registrations = await getUserTournamentRegistrations(userId);

    expect(tournaments).toHaveLength(0);
    expect(registrations).toHaveLength(0);
  });

  it('should return tournaments the user is registered for', async () => {
    // Create organizer user
    const organizerInput: CreateUserInput = {
      username: 'organizer',
      email: 'organizer@example.com',
      password: 'password123',
      role: 'organizer',
      pubg_username: null
    };

    const organizerResult = await db.insert(usersTable)
      .values({
        ...organizerInput,
        password_hash: 'dummy_hash_' + organizerInput.password
      })
      .returning()
      .execute();

    const organizerId = organizerResult[0].id;

    // Create player user
    const playerInput: CreateUserInput = {
      username: 'player',
      email: 'player@example.com',
      password: 'password123',
      role: 'player',
      pubg_username: 'playerpubg'
    };

    const playerResult = await db.insert(usersTable)
      .values({
        ...playerInput,
        password_hash: 'dummy_hash_' + playerInput.password
      })
      .returning()
      .execute();

    const playerId = playerResult[0].id;

    // Create tournament
    const tournamentInput: CreateTournamentInput = {
      title: 'Test Tournament',
      description: 'A test tournament',
      entry_fee: 50.00,
      prize_pool: 1000.00,
      max_participants: 32,
      registration_start: new Date('2024-01-01'),
      registration_end: new Date('2024-01-15'),
      tournament_start: new Date('2024-02-01'),
      tournament_end: new Date('2024-02-02'),
      organizer_id: organizerId
    };

    const tournamentResult = await db.insert(tournamentsTable)
      .values({
        ...tournamentInput,
        entry_fee: tournamentInput.entry_fee.toString(),
        prize_pool: tournamentInput.prize_pool.toString()
      })
      .returning()
      .execute();

    const tournamentId = tournamentResult[0].id;

    // Register player for tournament
    await db.insert(tournamentRegistrationsTable)
      .values({
        tournament_id: tournamentId,
        user_id: playerId
      })
      .execute();

    // Test getUserRegisteredTournaments
    const tournaments = await getUserRegisteredTournaments(playerId);
    
    expect(tournaments).toHaveLength(1);
    expect(tournaments[0].id).toBe(tournamentId);
    expect(tournaments[0].title).toBe('Test Tournament');
    expect(tournaments[0].description).toBe('A test tournament');
    expect(typeof tournaments[0].entry_fee).toBe('number');
    expect(tournaments[0].entry_fee).toBe(50.00);
    expect(typeof tournaments[0].prize_pool).toBe('number');
    expect(tournaments[0].prize_pool).toBe(1000.00);
    expect(tournaments[0].max_participants).toBe(32);
    expect(tournaments[0].organizer_id).toBe(organizerId);

    // Test getUserTournamentRegistrations
    const registrations = await getUserTournamentRegistrations(playerId);
    
    expect(registrations).toHaveLength(1);
    expect(registrations[0].tournament_id).toBe(tournamentId);
    expect(registrations[0].user_id).toBe(playerId);
    expect(registrations[0].is_active).toBe(true);
    expect(registrations[0].registration_date).toBeInstanceOf(Date);
  });

  it('should only return active registrations for getUserRegisteredTournaments', async () => {
    // Create organizer user
    const organizerResult = await db.insert(usersTable)
      .values({
        username: 'organizer',
        email: 'organizer@example.com',
        password_hash: 'dummy_hash_password123',
        role: 'organizer'
      })
      .returning()
      .execute();

    const organizerId = organizerResult[0].id;

    // Create player user
    const playerResult = await db.insert(usersTable)
      .values({
        username: 'player',
        email: 'player@example.com',
        password_hash: 'dummy_hash_password123',
        role: 'player',
        pubg_username: 'playerpubg'
      })
      .returning()
      .execute();

    const playerId = playerResult[0].id;

    // Create two tournaments
    const tournament1Result = await db.insert(tournamentsTable)
      .values({
        title: 'Active Tournament',
        description: 'Active tournament registration',
        entry_fee: '25.00',
        prize_pool: '500.00',
        max_participants: 16,
        registration_start: new Date('2024-01-01'),
        registration_end: new Date('2024-01-15'),
        tournament_start: new Date('2024-02-01'),
        tournament_end: new Date('2024-02-02'),
        organizer_id: organizerId
      })
      .returning()
      .execute();

    const tournament2Result = await db.insert(tournamentsTable)
      .values({
        title: 'Inactive Tournament',
        description: 'Inactive tournament registration',
        entry_fee: '35.00',
        prize_pool: '700.00',
        max_participants: 20,
        registration_start: new Date('2024-01-01'),
        registration_end: new Date('2024-01-15'),
        tournament_start: new Date('2024-02-01'),
        tournament_end: new Date('2024-02-02'),
        organizer_id: organizerId
      })
      .returning()
      .execute();

    const tournament1Id = tournament1Result[0].id;
    const tournament2Id = tournament2Result[0].id;

    // Register player for both tournaments, but make one inactive
    await db.insert(tournamentRegistrationsTable)
      .values([
        {
          tournament_id: tournament1Id,
          user_id: playerId,
          is_active: true
        },
        {
          tournament_id: tournament2Id,
          user_id: playerId,
          is_active: false
        }
      ])
      .execute();

    // getUserRegisteredTournaments should only return active registrations
    const tournaments = await getUserRegisteredTournaments(playerId);
    expect(tournaments).toHaveLength(1);
    expect(tournaments[0].title).toBe('Active Tournament');

    // getUserTournamentRegistrations should return all registrations (active and inactive)
    const registrations = await getUserTournamentRegistrations(playerId);
    expect(registrations).toHaveLength(2);
  });

  it('should return multiple tournaments when user is registered for multiple', async () => {
    // Create organizer
    const organizerResult = await db.insert(usersTable)
      .values({
        username: 'organizer',
        email: 'organizer@example.com',
        password_hash: 'dummy_hash_password123',
        role: 'organizer'
      })
      .returning()
      .execute();

    const organizerId = organizerResult[0].id;

    // Create player
    const playerResult = await db.insert(usersTable)
      .values({
        username: 'player',
        email: 'player@example.com',
        password_hash: 'dummy_hash_password123',
        role: 'player',
        pubg_username: 'playerpubg'
      })
      .returning()
      .execute();

    const playerId = playerResult[0].id;

    // Create multiple tournaments
    const tournament1Result = await db.insert(tournamentsTable)
      .values({
        title: 'Tournament 1',
        description: 'First tournament',
        entry_fee: '10.00',
        prize_pool: '200.00',
        max_participants: 8,
        registration_start: new Date('2024-01-01'),
        registration_end: new Date('2024-01-15'),
        tournament_start: new Date('2024-02-01'),
        tournament_end: new Date('2024-02-02'),
        organizer_id: organizerId
      })
      .returning()
      .execute();

    const tournament2Result = await db.insert(tournamentsTable)
      .values({
        title: 'Tournament 2',
        description: 'Second tournament',
        entry_fee: '20.00',
        prize_pool: '400.00',
        max_participants: 12,
        registration_start: new Date('2024-01-01'),
        registration_end: new Date('2024-01-15'),
        tournament_start: new Date('2024-02-01'),
        tournament_end: new Date('2024-02-02'),
        organizer_id: organizerId
      })
      .returning()
      .execute();

    const tournament1Id = tournament1Result[0].id;
    const tournament2Id = tournament2Result[0].id;

    // Register player for both tournaments
    await db.insert(tournamentRegistrationsTable)
      .values([
        {
          tournament_id: tournament1Id,
          user_id: playerId
        },
        {
          tournament_id: tournament2Id,
          user_id: playerId
        }
      ])
      .execute();

    // Test results
    const tournaments = await getUserRegisteredTournaments(playerId);
    const registrations = await getUserTournamentRegistrations(playerId);

    expect(tournaments).toHaveLength(2);
    expect(registrations).toHaveLength(2);

    // Verify tournament data is properly converted
    const tournamentTitles = tournaments.map(t => t.title).sort();
    expect(tournamentTitles).toEqual(['Tournament 1', 'Tournament 2']);

    tournaments.forEach(tournament => {
      expect(typeof tournament.entry_fee).toBe('number');
      expect(typeof tournament.prize_pool).toBe('number');
    });
  });

  it('should not return tournaments from other users registrations', async () => {
    // Create organizer
    const organizerResult = await db.insert(usersTable)
      .values({
        username: 'organizer',
        email: 'organizer@example.com',
        password_hash: 'dummy_hash_password123',
        role: 'organizer'
      })
      .returning()
      .execute();

    const organizerId = organizerResult[0].id;

    // Create two players
    const player1Result = await db.insert(usersTable)
      .values({
        username: 'player1',
        email: 'player1@example.com',
        password_hash: 'dummy_hash_password123',
        role: 'player',
        pubg_username: 'player1pubg'
      })
      .returning()
      .execute();

    const player2Result = await db.insert(usersTable)
      .values({
        username: 'player2',
        email: 'player2@example.com',
        password_hash: 'dummy_hash_password123',
        role: 'player',
        pubg_username: 'player2pubg'
      })
      .returning()
      .execute();

    const player1Id = player1Result[0].id;
    const player2Id = player2Result[0].id;

    // Create tournament
    const tournamentResult = await db.insert(tournamentsTable)
      .values({
        title: 'Exclusive Tournament',
        description: 'Tournament for one player only',
        entry_fee: '15.00',
        prize_pool: '300.00',
        max_participants: 10,
        registration_start: new Date('2024-01-01'),
        registration_end: new Date('2024-01-15'),
        tournament_start: new Date('2024-02-01'),
        tournament_end: new Date('2024-02-02'),
        organizer_id: organizerId
      })
      .returning()
      .execute();

    const tournamentId = tournamentResult[0].id;

    // Register only player1
    await db.insert(tournamentRegistrationsTable)
      .values({
        tournament_id: tournamentId,
        user_id: player1Id
      })
      .execute();

    // Player1 should see the tournament
    const player1Tournaments = await getUserRegisteredTournaments(player1Id);
    const player1Registrations = await getUserTournamentRegistrations(player1Id);

    expect(player1Tournaments).toHaveLength(1);
    expect(player1Registrations).toHaveLength(1);

    // Player2 should see no tournaments
    const player2Tournaments = await getUserRegisteredTournaments(player2Id);
    const player2Registrations = await getUserTournamentRegistrations(player2Id);

    expect(player2Tournaments).toHaveLength(0);
    expect(player2Registrations).toHaveLength(0);
  });
});