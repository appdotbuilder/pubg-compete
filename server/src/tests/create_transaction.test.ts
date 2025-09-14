import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, transactionsTable, tournamentsTable } from '../db/schema';
import { type CreateTransactionInput } from '../schema';
import { createTransaction } from '../handlers/create_transaction';
import { eq } from 'drizzle-orm';

// Test user data
const testUser = {
  username: 'testuser',
  email: 'test@example.com',
  password_hash: 'hashed_password',
  role: 'player' as const,
  pubg_username: 'test_pubg',
  wallet_balance: '100.00'
};

// Test tournament data
const testTournament = {
  title: 'Test Tournament',
  description: 'A test tournament',
  entry_fee: '25.00',
  prize_pool: '1000.00',
  max_participants: 100,
  registration_start: new Date(),
  registration_end: new Date(Date.now() + 24 * 60 * 60 * 1000),
  tournament_start: new Date(Date.now() + 48 * 60 * 60 * 1000),
  tournament_end: new Date(Date.now() + 72 * 60 * 60 * 1000),
  organizer_id: 1 // Will be set after user creation
};

describe('createTransaction', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a deposit transaction and increase wallet balance', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    const input: CreateTransactionInput = {
      user_id: user.id,
      type: 'deposit',
      amount: 50.0,
      description: 'Test deposit',
      tournament_id: null
    };

    const result = await createTransaction(input);

    // Verify transaction was created
    expect(result.user_id).toEqual(user.id);
    expect(result.type).toEqual('deposit');
    expect(result.amount).toEqual(50.0);
    expect(result.status).toEqual('completed');
    expect(result.description).toEqual('Test deposit');
    expect(result.tournament_id).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify wallet balance was updated
    const updatedUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(parseFloat(updatedUsers[0].wallet_balance)).toEqual(150.0); // 100 + 50
  });

  it('should create a withdrawal transaction and decrease wallet balance', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    const input: CreateTransactionInput = {
      user_id: user.id,
      type: 'withdrawal',
      amount: 30.0,
      description: 'Test withdrawal',
      tournament_id: null
    };

    const result = await createTransaction(input);

    // Verify transaction was created
    expect(result.type).toEqual('withdrawal');
    expect(result.amount).toEqual(30.0);
    expect(result.status).toEqual('completed');

    // Verify wallet balance was updated
    const updatedUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(parseFloat(updatedUsers[0].wallet_balance)).toEqual(70.0); // 100 - 30
  });

  it('should create a tournament fee transaction with tournament reference', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    // Create test tournament with the created user as organizer
    const tournamentData = { ...testTournament, organizer_id: user.id };
    const tournamentResult = await db.insert(tournamentsTable)
      .values(tournamentData)
      .returning()
      .execute();
    const tournament = tournamentResult[0];

    const input: CreateTransactionInput = {
      user_id: user.id,
      type: 'tournament_fee',
      amount: 25.0,
      description: 'Tournament entry fee',
      tournament_id: tournament.id
    };

    const result = await createTransaction(input);

    // Verify transaction was created
    expect(result.type).toEqual('tournament_fee');
    expect(result.amount).toEqual(25.0);
    expect(result.tournament_id).toEqual(tournament.id);
    expect(result.status).toEqual('completed');

    // Verify wallet balance was updated
    const updatedUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(parseFloat(updatedUsers[0].wallet_balance)).toEqual(75.0); // 100 - 25
  });

  it('should create a prize payout transaction and increase wallet balance', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    const input: CreateTransactionInput = {
      user_id: user.id,
      type: 'prize_payout',
      amount: 200.0,
      description: 'Tournament prize',
      tournament_id: null
    };

    const result = await createTransaction(input);

    // Verify transaction was created
    expect(result.type).toEqual('prize_payout');
    expect(result.amount).toEqual(200.0);
    expect(result.status).toEqual('completed');

    // Verify wallet balance was updated
    const updatedUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(parseFloat(updatedUsers[0].wallet_balance)).toEqual(300.0); // 100 + 200
  });

  it('should create a refund transaction and increase wallet balance', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    const input: CreateTransactionInput = {
      user_id: user.id,
      type: 'refund',
      amount: 15.0,
      description: 'Tournament refund',
      tournament_id: null
    };

    const result = await createTransaction(input);

    // Verify transaction was created
    expect(result.type).toEqual('refund');
    expect(result.amount).toEqual(15.0);
    expect(result.status).toEqual('completed');

    // Verify wallet balance was updated
    const updatedUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(parseFloat(updatedUsers[0].wallet_balance)).toEqual(115.0); // 100 + 15
  });

  it('should save transaction to database with correct data types', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    const input: CreateTransactionInput = {
      user_id: user.id,
      type: 'deposit',
      amount: 75.50,
      description: 'Test database save',
      tournament_id: null
    };

    const result = await createTransaction(input);

    // Query database directly to verify data was saved correctly
    const transactions = await db.select()
      .from(transactionsTable)
      .where(eq(transactionsTable.id, result.id))
      .execute();

    expect(transactions).toHaveLength(1);
    const savedTransaction = transactions[0];
    expect(savedTransaction.user_id).toEqual(user.id);
    expect(savedTransaction.type).toEqual('deposit');
    expect(parseFloat(savedTransaction.amount)).toEqual(75.50);
    expect(savedTransaction.status).toEqual('completed');
    expect(savedTransaction.description).toEqual('Test database save');
    expect(savedTransaction.tournament_id).toBeNull();
    expect(savedTransaction.created_at).toBeInstanceOf(Date);
    expect(savedTransaction.updated_at).toBeInstanceOf(Date);
  });

  it('should reject transaction with insufficient wallet balance', async () => {
    // Create test user with low balance
    const lowBalanceUser = { ...testUser, wallet_balance: '10.00' };
    const userResult = await db.insert(usersTable)
      .values(lowBalanceUser)
      .returning()
      .execute();
    const user = userResult[0];

    const input: CreateTransactionInput = {
      user_id: user.id,
      type: 'withdrawal',
      amount: 50.0,
      description: 'Test insufficient balance',
      tournament_id: null
    };

    await expect(createTransaction(input)).rejects.toThrow(/insufficient wallet balance/i);

    // Verify wallet balance was not changed
    const updatedUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(parseFloat(updatedUsers[0].wallet_balance)).toEqual(10.0);
  });

  it('should reject transaction for non-existent user', async () => {
    const input: CreateTransactionInput = {
      user_id: 99999,
      type: 'deposit',
      amount: 50.0,
      description: 'Test non-existent user',
      tournament_id: null
    };

    await expect(createTransaction(input)).rejects.toThrow(/user with id 99999 not found/i);
  });

  it('should reject transaction with non-existent tournament reference', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    const input: CreateTransactionInput = {
      user_id: user.id,
      type: 'tournament_fee',
      amount: 25.0,
      description: 'Test non-existent tournament',
      tournament_id: 99999
    };

    await expect(createTransaction(input)).rejects.toThrow(/tournament with id 99999 not found/i);
  });

  it('should handle numeric conversion correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user = userResult[0];

    const input: CreateTransactionInput = {
      user_id: user.id,
      type: 'deposit',
      amount: 99.99,
      description: 'Numeric conversion test',
      tournament_id: null
    };

    const result = await createTransaction(input);

    // Verify amount is returned as number
    expect(typeof result.amount).toBe('number');
    expect(result.amount).toEqual(99.99);

    // Verify wallet balance calculation is correct
    const updatedUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(parseFloat(updatedUsers[0].wallet_balance)).toEqual(199.99); // 100 + 99.99
  });
});