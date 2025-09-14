import { db } from '../db';
import { usersTable, transactionsTable } from '../db/schema';
import { type WalletOperationInput, type Transaction } from '../schema';
import { eq } from 'drizzle-orm';

export async function depositFunds(input: WalletOperationInput): Promise<Transaction> {
  try {
    // Start a transaction to ensure atomicity
    return await db.transaction(async (tx) => {
      // Verify user exists
      const user = await tx.select()
        .from(usersTable)
        .where(eq(usersTable.id, input.user_id))
        .execute();

      if (user.length === 0) {
        throw new Error(`User with id ${input.user_id} not found`);
      }

      // Create transaction record
      const transactionResult = await tx.insert(transactionsTable)
        .values({
          user_id: input.user_id,
          type: 'deposit',
          amount: input.amount.toString(), // Convert number to string for numeric column
          status: 'completed',
          description: 'Wallet deposit'
        })
        .returning()
        .execute();

      // Update user's wallet balance
      const currentBalance = parseFloat(user[0].wallet_balance);
      const newBalance = currentBalance + input.amount;

      await tx.update(usersTable)
        .set({
          wallet_balance: newBalance.toString(),
          updated_at: new Date()
        })
        .where(eq(usersTable.id, input.user_id))
        .execute();

      // Convert numeric fields back to numbers before returning
      const transaction = transactionResult[0];
      return {
        ...transaction,
        amount: parseFloat(transaction.amount) // Convert string back to number
      };
    });
  } catch (error) {
    console.error('Deposit funds failed:', error);
    throw error;
  }
}

export async function withdrawFunds(input: WalletOperationInput): Promise<Transaction> {
  try {
    // Start a transaction to ensure atomicity
    return await db.transaction(async (tx) => {
      // Verify user exists and get current balance
      const user = await tx.select()
        .from(usersTable)
        .where(eq(usersTable.id, input.user_id))
        .execute();

      if (user.length === 0) {
        throw new Error(`User with id ${input.user_id} not found`);
      }

      const currentBalance = parseFloat(user[0].wallet_balance);

      // Check if user has sufficient balance
      if (currentBalance < input.amount) {
        throw new Error('Insufficient balance for withdrawal');
      }

      // Create transaction record
      const transactionResult = await tx.insert(transactionsTable)
        .values({
          user_id: input.user_id,
          type: 'withdrawal',
          amount: input.amount.toString(), // Convert number to string for numeric column
          status: 'completed',
          description: 'Wallet withdrawal'
        })
        .returning()
        .execute();

      // Update user's wallet balance
      const newBalance = currentBalance - input.amount;

      await tx.update(usersTable)
        .set({
          wallet_balance: newBalance.toString(),
          updated_at: new Date()
        })
        .where(eq(usersTable.id, input.user_id))
        .execute();

      // Convert numeric fields back to numbers before returning
      const transaction = transactionResult[0];
      return {
        ...transaction,
        amount: parseFloat(transaction.amount) // Convert string back to number
      };
    });
  } catch (error) {
    console.error('Withdraw funds failed:', error);
    throw error;
  }
}

export async function getWalletBalance(userId: number): Promise<number> {
  try {
    // Get user's current wallet balance
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    if (user.length === 0) {
      throw new Error(`User with id ${userId} not found`);
    }

    // Convert string balance to number
    return parseFloat(user[0].wallet_balance);
  } catch (error) {
    console.error('Get wallet balance failed:', error);
    throw error;
  }
}