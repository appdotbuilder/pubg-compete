import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, transactionsTable, tournamentsTable } from '../db/schema';
import { getUserTransactions, getTransaction } from '../handlers/get_transactions';

describe('getUserTransactions', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array for user with no transactions', async () => {
    // Create a user first
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'player'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;
    const transactions = await getUserTransactions(userId);

    expect(transactions).toEqual([]);
  });

  it('should return user transactions ordered by created_at desc', async () => {
    // Create a user first
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'player'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create multiple transactions with different timestamps
    const transaction1 = await db.insert(transactionsTable)
      .values({
        user_id: userId,
        type: 'deposit',
        amount: '100.50',
        status: 'completed',
        description: 'First deposit'
      })
      .returning()
      .execute();

    // Wait a bit to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));

    const transaction2 = await db.insert(transactionsTable)
      .values({
        user_id: userId,
        type: 'withdrawal',
        amount: '50.25',
        status: 'pending',
        description: 'Withdrawal request'
      })
      .returning()
      .execute();

    const transactions = await getUserTransactions(userId);

    expect(transactions).toHaveLength(2);
    
    // Should be ordered by created_at desc (most recent first)
    expect(transactions[0].id).toEqual(transaction2[0].id);
    expect(transactions[1].id).toEqual(transaction1[0].id);
    
    // Verify numeric conversion
    expect(typeof transactions[0].amount).toBe('number');
    expect(transactions[0].amount).toEqual(50.25);
    expect(transactions[1].amount).toEqual(100.50);
    
    // Verify other fields
    expect(transactions[0].type).toEqual('withdrawal');
    expect(transactions[0].status).toEqual('pending');
    expect(transactions[0].description).toEqual('Withdrawal request');
    expect(transactions[0].user_id).toEqual(userId);
    expect(transactions[0].created_at).toBeInstanceOf(Date);
  });

  it('should only return transactions for the specified user', async () => {
    // Create two users
    const user1Result = await db.insert(usersTable)
      .values({
        username: 'user1',
        email: 'user1@example.com',
        password_hash: 'hashedpassword',
        role: 'player'
      })
      .returning()
      .execute();

    const user2Result = await db.insert(usersTable)
      .values({
        username: 'user2',
        email: 'user2@example.com',
        password_hash: 'hashedpassword',
        role: 'player'
      })
      .returning()
      .execute();

    const user1Id = user1Result[0].id;
    const user2Id = user2Result[0].id;

    // Create transactions for both users
    await db.insert(transactionsTable)
      .values({
        user_id: user1Id,
        type: 'deposit',
        amount: '100.00',
        status: 'completed',
        description: 'User 1 deposit'
      })
      .execute();

    await db.insert(transactionsTable)
      .values({
        user_id: user2Id,
        type: 'deposit',
        amount: '200.00',
        status: 'completed',
        description: 'User 2 deposit'
      })
      .execute();

    // Get transactions for user 1
    const user1Transactions = await getUserTransactions(user1Id);

    expect(user1Transactions).toHaveLength(1);
    expect(user1Transactions[0].user_id).toEqual(user1Id);
    expect(user1Transactions[0].description).toEqual('User 1 deposit');
    expect(user1Transactions[0].amount).toEqual(100.00);
  });

  it('should handle transactions with tournament_id', async () => {
    // Create a user first
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'organizer'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create a tournament
    const tournamentResult = await db.insert(tournamentsTable)
      .values({
        title: 'Test Tournament',
        description: 'A test tournament',
        entry_fee: '10.00',
        prize_pool: '100.00',
        max_participants: 10,
        registration_start: new Date(),
        registration_end: new Date(),
        tournament_start: new Date(),
        tournament_end: new Date(),
        organizer_id: userId
      })
      .returning()
      .execute();

    const tournamentId = tournamentResult[0].id;

    // Create transaction with tournament_id
    await db.insert(transactionsTable)
      .values({
        user_id: userId,
        type: 'tournament_fee',
        amount: '10.00',
        status: 'completed',
        description: 'Tournament entry fee',
        tournament_id: tournamentId
      })
      .execute();

    const transactions = await getUserTransactions(userId);

    expect(transactions).toHaveLength(1);
    expect(transactions[0].tournament_id).toEqual(tournamentId);
    expect(transactions[0].type).toEqual('tournament_fee');
    expect(transactions[0].amount).toEqual(10.00);
  });
});

describe('getTransaction', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return null for non-existent transaction', async () => {
    const transaction = await getTransaction(999);
    expect(transaction).toBeNull();
  });

  it('should return transaction by id with correct numeric conversion', async () => {
    // Create a user first
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'player'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create a transaction
    const transactionResult = await db.insert(transactionsTable)
      .values({
        user_id: userId,
        type: 'deposit',
        amount: '150.75',
        status: 'completed',
        description: 'Test deposit'
      })
      .returning()
      .execute();

    const transactionId = transactionResult[0].id;
    const fetchedTransaction = await getTransaction(transactionId);

    expect(fetchedTransaction).not.toBeNull();
    expect(fetchedTransaction!.id).toEqual(transactionId);
    expect(fetchedTransaction!.user_id).toEqual(userId);
    expect(fetchedTransaction!.type).toEqual('deposit');
    expect(typeof fetchedTransaction!.amount).toBe('number');
    expect(fetchedTransaction!.amount).toEqual(150.75);
    expect(fetchedTransaction!.status).toEqual('completed');
    expect(fetchedTransaction!.description).toEqual('Test deposit');
    expect(fetchedTransaction!.tournament_id).toBeNull();
    expect(fetchedTransaction!.created_at).toBeInstanceOf(Date);
    expect(fetchedTransaction!.updated_at).toBeInstanceOf(Date);
  });

  it('should return transaction with all possible field values', async () => {
    // Create a user first
    const userResult = await db.insert(usersTable)
      .values({
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'organizer'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create a tournament
    const tournamentResult = await db.insert(tournamentsTable)
      .values({
        title: 'Test Tournament',
        description: 'A test tournament',
        entry_fee: '25.00',
        prize_pool: '250.00',
        max_participants: 10,
        registration_start: new Date(),
        registration_end: new Date(),
        tournament_start: new Date(),
        tournament_end: new Date(),
        organizer_id: userId
      })
      .returning()
      .execute();

    const tournamentId = tournamentResult[0].id;

    // Create transaction with all fields populated
    const transactionResult = await db.insert(transactionsTable)
      .values({
        user_id: userId,
        type: 'prize_payout',
        amount: '500.99',
        status: 'pending',
        description: 'Tournament prize payout',
        tournament_id: tournamentId
      })
      .returning()
      .execute();

    const transactionId = transactionResult[0].id;
    const fetchedTransaction = await getTransaction(transactionId);

    expect(fetchedTransaction).not.toBeNull();
    expect(fetchedTransaction!.id).toEqual(transactionId);
    expect(fetchedTransaction!.user_id).toEqual(userId);
    expect(fetchedTransaction!.type).toEqual('prize_payout');
    expect(fetchedTransaction!.amount).toEqual(500.99);
    expect(fetchedTransaction!.status).toEqual('pending');
    expect(fetchedTransaction!.description).toEqual('Tournament prize payout');
    expect(fetchedTransaction!.tournament_id).toEqual(tournamentId);
  });
});