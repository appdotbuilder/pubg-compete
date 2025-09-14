import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { tournamentsTable, usersTable } from '../db/schema';
import { type CreateTournamentInput } from '../schema';
import { createTournament } from '../handlers/create_tournament';
import { eq } from 'drizzle-orm';

describe('createTournament', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create organizer user
  const createOrganizer = async () => {
    const organizerResult = await db.insert(usersTable)
      .values({
        username: 'organizer1',
        email: 'organizer@example.com',
        password_hash: 'hashed_password',
        role: 'organizer',
        pubg_username: 'org_pubg'
      })
      .returning()
      .execute();
    return organizerResult[0];
  };

  // Helper function to create admin user
  const createAdmin = async () => {
    const adminResult = await db.insert(usersTable)
      .values({
        username: 'admin1',
        email: 'admin@example.com',
        password_hash: 'hashed_password',
        role: 'admin',
        pubg_username: 'admin_pubg'
      })
      .returning()
      .execute();
    return adminResult[0];
  };

  // Helper function to create regular player
  const createPlayer = async () => {
    const playerResult = await db.insert(usersTable)
      .values({
        username: 'player1',
        email: 'player@example.com',
        password_hash: 'hashed_password',
        role: 'player',
        pubg_username: 'player_pubg'
      })
      .returning()
      .execute();
    return playerResult[0];
  };

  it('should create a tournament with organizer role', async () => {
    const organizer = await createOrganizer();
    
    const testInput: CreateTournamentInput = {
      title: 'Test Tournament',
      description: 'A tournament for testing',
      entry_fee: 50.00,
      prize_pool: 1000.00,
      max_participants: 32,
      registration_start: new Date('2024-01-01T10:00:00Z'),
      registration_end: new Date('2024-01-15T10:00:00Z'),
      tournament_start: new Date('2024-01-20T10:00:00Z'),
      tournament_end: new Date('2024-01-20T18:00:00Z'),
      organizer_id: organizer.id
    };

    const result = await createTournament(testInput);

    // Basic field validation
    expect(result.title).toEqual('Test Tournament');
    expect(result.description).toEqual('A tournament for testing');
    expect(result.entry_fee).toEqual(50.00);
    expect(result.prize_pool).toEqual(1000.00);
    expect(result.max_participants).toEqual(32);
    expect(result.current_participants).toEqual(0);
    expect(result.status).toEqual('upcoming');
    expect(result.organizer_id).toEqual(organizer.id);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify date fields
    expect(result.registration_start).toEqual(testInput.registration_start);
    expect(result.registration_end).toEqual(testInput.registration_end);
    expect(result.tournament_start).toEqual(testInput.tournament_start);
    expect(result.tournament_end).toEqual(testInput.tournament_end);

    // Verify numeric types
    expect(typeof result.entry_fee).toBe('number');
    expect(typeof result.prize_pool).toBe('number');
  });

  it('should create a tournament with admin role', async () => {
    const admin = await createAdmin();
    
    const testInput: CreateTournamentInput = {
      title: 'Admin Tournament',
      description: null,
      entry_fee: 25.50,
      prize_pool: 500.75,
      max_participants: 16,
      registration_start: new Date('2024-02-01T10:00:00Z'),
      registration_end: new Date('2024-02-15T10:00:00Z'),
      tournament_start: new Date('2024-02-20T10:00:00Z'),
      tournament_end: new Date('2024-02-20T16:00:00Z'),
      organizer_id: admin.id
    };

    const result = await createTournament(testInput);

    expect(result.title).toEqual('Admin Tournament');
    expect(result.description).toBeNull();
    expect(result.entry_fee).toEqual(25.50);
    expect(result.prize_pool).toEqual(500.75);
    expect(result.organizer_id).toEqual(admin.id);
    expect(result.id).toBeDefined();
  });

  it('should save tournament to database', async () => {
    const organizer = await createOrganizer();
    
    const testInput: CreateTournamentInput = {
      title: 'Database Test Tournament',
      description: 'Testing database persistence',
      entry_fee: 75.25,
      prize_pool: 1500.50,
      max_participants: 64,
      registration_start: new Date('2024-03-01T10:00:00Z'),
      registration_end: new Date('2024-03-15T10:00:00Z'),
      tournament_start: new Date('2024-03-20T10:00:00Z'),
      tournament_end: new Date('2024-03-20T20:00:00Z'),
      organizer_id: organizer.id
    };

    const result = await createTournament(testInput);

    // Query tournament from database
    const tournaments = await db.select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, result.id))
      .execute();

    expect(tournaments).toHaveLength(1);
    expect(tournaments[0].title).toEqual('Database Test Tournament');
    expect(tournaments[0].description).toEqual('Testing database persistence');
    expect(parseFloat(tournaments[0].entry_fee)).toEqual(75.25);
    expect(parseFloat(tournaments[0].prize_pool)).toEqual(1500.50);
    expect(tournaments[0].max_participants).toEqual(64);
    expect(tournaments[0].current_participants).toEqual(0);
    expect(tournaments[0].status).toEqual('upcoming');
    expect(tournaments[0].organizer_id).toEqual(organizer.id);
    expect(tournaments[0].created_at).toBeInstanceOf(Date);
    expect(tournaments[0].updated_at).toBeInstanceOf(Date);
  });

  it('should reject tournament creation with non-existent organizer', async () => {
    const testInput: CreateTournamentInput = {
      title: 'Invalid Organizer Tournament',
      description: 'This should fail',
      entry_fee: 50.00,
      prize_pool: 1000.00,
      max_participants: 32,
      registration_start: new Date('2024-01-01T10:00:00Z'),
      registration_end: new Date('2024-01-15T10:00:00Z'),
      tournament_start: new Date('2024-01-20T10:00:00Z'),
      tournament_end: new Date('2024-01-20T18:00:00Z'),
      organizer_id: 99999 // Non-existent user ID
    };

    await expect(createTournament(testInput)).rejects.toThrow(/organizer not found/i);
  });

  it('should reject tournament creation with player role', async () => {
    const player = await createPlayer();
    
    const testInput: CreateTournamentInput = {
      title: 'Player Tournament Attempt',
      description: 'This should fail due to insufficient permissions',
      entry_fee: 50.00,
      prize_pool: 1000.00,
      max_participants: 32,
      registration_start: new Date('2024-01-01T10:00:00Z'),
      registration_end: new Date('2024-01-15T10:00:00Z'),
      tournament_start: new Date('2024-01-20T10:00:00Z'),
      tournament_end: new Date('2024-01-20T18:00:00Z'),
      organizer_id: player.id
    };

    await expect(createTournament(testInput)).rejects.toThrow(/does not have organizer permissions/i);
  });

  it('should create tournament with zero fees and prizes', async () => {
    const organizer = await createOrganizer();
    
    const testInput: CreateTournamentInput = {
      title: 'Free Tournament',
      description: 'No entry fee tournament',
      entry_fee: 0,
      prize_pool: 0,
      max_participants: 8,
      registration_start: new Date('2024-04-01T10:00:00Z'),
      registration_end: new Date('2024-04-15T10:00:00Z'),
      tournament_start: new Date('2024-04-20T10:00:00Z'),
      tournament_end: new Date('2024-04-20T14:00:00Z'),
      organizer_id: organizer.id
    };

    const result = await createTournament(testInput);

    expect(result.entry_fee).toEqual(0);
    expect(result.prize_pool).toEqual(0);
    expect(result.title).toEqual('Free Tournament');
    expect(result.max_participants).toEqual(8);
  });

  it('should handle tournaments with large monetary values', async () => {
    const organizer = await createOrganizer();
    
    const testInput: CreateTournamentInput = {
      title: 'High Stakes Tournament',
      description: 'Tournament with large monetary values',
      entry_fee: 999.99,
      prize_pool: 50000.50,
      max_participants: 100,
      registration_start: new Date('2024-05-01T10:00:00Z'),
      registration_end: new Date('2024-05-15T10:00:00Z'),
      tournament_start: new Date('2024-05-20T10:00:00Z'),
      tournament_end: new Date('2024-05-22T18:00:00Z'),
      organizer_id: organizer.id
    };

    const result = await createTournament(testInput);

    expect(result.entry_fee).toEqual(999.99);
    expect(result.prize_pool).toEqual(50000.50);
    expect(typeof result.entry_fee).toBe('number');
    expect(typeof result.prize_pool).toBe('number');
  });
});