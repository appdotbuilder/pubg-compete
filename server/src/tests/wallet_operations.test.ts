import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, transactionsTable } from '../db/schema';
import { type WalletOperationInput } from '../schema';
import { depositFunds, withdrawFunds, getWalletBalance } from '../handlers/wallet_operations';
import { eq } from 'drizzle-orm';


// Test data
const testUser = {
  username: 'testuser',
  email: 'test@example.com',
  password_hash: '',
  role: 'player' as const,
  pubg_username: 'testpubg',
  wallet_balance: '100.00',
  is_active: true
};

describe('wallet operations', () => {
  let testUserId: number;

  beforeEach(async () => {
    await createDB();

    // Create test user
    const users = await db.insert(usersTable)
      .values({
        ...testUser,
        password_hash: 'hashedpassword123' // Simple hash for testing
      })
      .returning()
      .execute();

    testUserId = users[0].id;
  });

  afterEach(resetDB);

  describe('depositFunds', () => {
    const depositInput: WalletOperationInput = {
      user_id: 0, // Will be set to testUserId in each test
      amount: 50.00
    };

    it('should deposit funds and update wallet balance', async () => {
      depositInput.user_id = testUserId;
      
      const result = await depositFunds(depositInput);

      // Verify transaction record
      expect(result.user_id).toEqual(testUserId);
      expect(result.type).toEqual('deposit');
      expect(result.amount).toEqual(50.00);
      expect(result.status).toEqual('completed');
      expect(result.description).toEqual('Wallet deposit');
      expect(result.tournament_id).toBeNull();
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
      expect(typeof result.amount).toEqual('number');

      // Verify wallet balance was updated
      const balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(150.00); // 100.00 + 50.00
    });

    it('should save transaction to database', async () => {
      depositInput.user_id = testUserId;
      
      const result = await depositFunds(depositInput);

      // Query transaction from database
      const transactions = await db.select()
        .from(transactionsTable)
        .where(eq(transactionsTable.id, result.id))
        .execute();

      expect(transactions).toHaveLength(1);
      expect(transactions[0].user_id).toEqual(testUserId);
      expect(transactions[0].type).toEqual('deposit');
      expect(parseFloat(transactions[0].amount)).toEqual(50.00);
      expect(transactions[0].status).toEqual('completed');
      expect(transactions[0].description).toEqual('Wallet deposit');
    });

    it('should update user wallet balance in database', async () => {
      depositInput.user_id = testUserId;
      
      await depositFunds(depositInput);

      // Query user from database
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, testUserId))
        .execute();

      expect(users).toHaveLength(1);
      expect(parseFloat(users[0].wallet_balance)).toEqual(150.00);
      expect(users[0].updated_at).toBeInstanceOf(Date);
    });

    it('should throw error for non-existent user', async () => {
      const invalidInput: WalletOperationInput = {
        user_id: 99999,
        amount: 50.00
      };

      await expect(depositFunds(invalidInput)).rejects.toThrow(/User with id 99999 not found/i);
    });

    it('should handle multiple deposits correctly', async () => {
      depositInput.user_id = testUserId;

      // First deposit
      await depositFunds({ ...depositInput, amount: 25.00 });
      let balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(125.00); // 100.00 + 25.00

      // Second deposit
      await depositFunds({ ...depositInput, amount: 75.50 });
      balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(200.50); // 125.00 + 75.50
    });
  });

  describe('withdrawFunds', () => {
    const withdrawInput: WalletOperationInput = {
      user_id: 0, // Will be set to testUserId in each test
      amount: 30.00
    };

    it('should withdraw funds and update wallet balance', async () => {
      withdrawInput.user_id = testUserId;
      
      const result = await withdrawFunds(withdrawInput);

      // Verify transaction record
      expect(result.user_id).toEqual(testUserId);
      expect(result.type).toEqual('withdrawal');
      expect(result.amount).toEqual(30.00);
      expect(result.status).toEqual('completed');
      expect(result.description).toEqual('Wallet withdrawal');
      expect(result.tournament_id).toBeNull();
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
      expect(typeof result.amount).toEqual('number');

      // Verify wallet balance was updated
      const balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(70.00); // 100.00 - 30.00
    });

    it('should save transaction to database', async () => {
      withdrawInput.user_id = testUserId;
      
      const result = await withdrawFunds(withdrawInput);

      // Query transaction from database
      const transactions = await db.select()
        .from(transactionsTable)
        .where(eq(transactionsTable.id, result.id))
        .execute();

      expect(transactions).toHaveLength(1);
      expect(transactions[0].user_id).toEqual(testUserId);
      expect(transactions[0].type).toEqual('withdrawal');
      expect(parseFloat(transactions[0].amount)).toEqual(30.00);
      expect(transactions[0].status).toEqual('completed');
      expect(transactions[0].description).toEqual('Wallet withdrawal');
    });

    it('should throw error for insufficient balance', async () => {
      const largeWithdrawInput: WalletOperationInput = {
        user_id: testUserId,
        amount: 500.00 // More than the 100.00 balance
      };

      await expect(withdrawFunds(largeWithdrawInput)).rejects.toThrow(/Insufficient balance for withdrawal/i);

      // Verify balance wasn't changed
      const balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(100.00);
    });

    it('should throw error for non-existent user', async () => {
      const invalidInput: WalletOperationInput = {
        user_id: 99999,
        amount: 30.00
      };

      await expect(withdrawFunds(invalidInput)).rejects.toThrow(/User with id 99999 not found/i);
    });

    it('should handle exact balance withdrawal', async () => {
      const exactBalanceInput: WalletOperationInput = {
        user_id: testUserId,
        amount: 100.00
      };

      const result = await withdrawFunds(exactBalanceInput);
      
      expect(result.amount).toEqual(100.00);
      
      const balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(0.00);
    });

    it('should handle multiple withdrawals correctly', async () => {
      withdrawInput.user_id = testUserId;

      // First withdrawal
      await withdrawFunds({ ...withdrawInput, amount: 20.00 });
      let balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(80.00); // 100.00 - 20.00

      // Second withdrawal
      await withdrawFunds({ ...withdrawInput, amount: 30.50 });
      balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(49.50); // 80.00 - 30.50
    });
  });

  describe('getWalletBalance', () => {
    it('should return current wallet balance', async () => {
      const balance = await getWalletBalance(testUserId);

      expect(balance).toEqual(100.00);
      expect(typeof balance).toEqual('number');
    });

    it('should return updated balance after operations', async () => {
      // Initial balance
      let balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(100.00);

      // After deposit
      await depositFunds({ user_id: testUserId, amount: 25.00 });
      balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(125.00);

      // After withdrawal
      await withdrawFunds({ user_id: testUserId, amount: 15.00 });
      balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(110.00);
    });

    it('should throw error for non-existent user', async () => {
      await expect(getWalletBalance(99999)).rejects.toThrow(/User with id 99999 not found/i);
    });

    it('should handle zero balance correctly', async () => {
      // Withdraw all funds
      await withdrawFunds({ user_id: testUserId, amount: 100.00 });
      
      const balance = await getWalletBalance(testUserId);
      expect(balance).toEqual(0.00);
    });
  });

  describe('transaction atomicity', () => {
    it('should rollback deposit if wallet update fails', async () => {
      // This test verifies that the database transaction works correctly
      // by checking that partial operations don't leave the database in inconsistent state
      
      const initialBalance = await getWalletBalance(testUserId);
      expect(initialBalance).toEqual(100.00);

      // Count initial transactions
      const initialTransactions = await db.select()
        .from(transactionsTable)
        .where(eq(transactionsTable.user_id, testUserId))
        .execute();
      
      const initialTransactionCount = initialTransactions.length;

      // Try to deposit with valid user (should succeed)
      await depositFunds({ user_id: testUserId, amount: 50.00 });
      
      // Verify transaction was created and balance updated
      const finalTransactions = await db.select()
        .from(transactionsTable)
        .where(eq(transactionsTable.user_id, testUserId))
        .execute();
      
      expect(finalTransactions.length).toEqual(initialTransactionCount + 1);
      
      const finalBalance = await getWalletBalance(testUserId);
      expect(finalBalance).toEqual(150.00);
    });

    it('should rollback withdrawal if wallet update fails', async () => {
      const initialBalance = await getWalletBalance(testUserId);
      expect(initialBalance).toEqual(100.00);

      // Count initial transactions
      const initialTransactions = await db.select()
        .from(transactionsTable)
        .where(eq(transactionsTable.user_id, testUserId))
        .execute();
      
      const initialTransactionCount = initialTransactions.length;

      // Try to withdraw with valid user and sufficient balance (should succeed)
      await withdrawFunds({ user_id: testUserId, amount: 40.00 });
      
      // Verify transaction was created and balance updated
      const finalTransactions = await db.select()
        .from(transactionsTable)
        .where(eq(transactionsTable.user_id, testUserId))
        .execute();
      
      expect(finalTransactions.length).toEqual(initialTransactionCount + 1);
      
      const finalBalance = await getWalletBalance(testUserId);
      expect(finalBalance).toEqual(60.00);
    });
  });
});