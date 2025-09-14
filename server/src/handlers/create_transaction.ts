import { db } from '../db';
import { transactionsTable, usersTable, tournamentsTable } from '../db/schema';
import { type CreateTransactionInput, type Transaction } from '../schema';
import { eq } from 'drizzle-orm';

export async function createTransaction(input: CreateTransactionInput): Promise<Transaction> {
  try {
    // Verify user exists
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (users.length === 0) {
      throw new Error(`User with ID ${input.user_id} not found`);
    }

    // If tournament_id is provided, verify tournament exists
    if (input.tournament_id) {
      const tournaments = await db.select()
        .from(tournamentsTable)
        .where(eq(tournamentsTable.id, input.tournament_id))
        .execute();

      if (tournaments.length === 0) {
        throw new Error(`Tournament with ID ${input.tournament_id} not found`);
      }
    }

    // Create transaction record
    const result = await db.insert(transactionsTable)
      .values({
        user_id: input.user_id,
        type: input.type,
        amount: input.amount.toString(), // Convert number to string for numeric column
        description: input.description,
        tournament_id: input.tournament_id,
        status: 'pending' // Default status
      })
      .returning()
      .execute();

    const transaction = result[0];

    // Update wallet balance based on transaction type
    const user = users[0];
    const currentBalance = parseFloat(user.wallet_balance);
    let newBalance: number;

    switch (input.type) {
      case 'deposit':
      case 'prize_payout':
      case 'refund':
        // These transaction types increase wallet balance
        newBalance = currentBalance + input.amount;
        break;
      case 'withdrawal':
      case 'tournament_fee':
        // These transaction types decrease wallet balance
        newBalance = currentBalance - input.amount;
        // Ensure sufficient balance for withdrawal/fee transactions
        if (newBalance < 0) {
          throw new Error('Insufficient wallet balance for this transaction');
        }
        break;
      default:
        throw new Error(`Unknown transaction type: ${input.type}`);
    }

    // Update user's wallet balance
    await db.update(usersTable)
      .set({
        wallet_balance: newBalance.toString(),
        updated_at: new Date()
      })
      .where(eq(usersTable.id, input.user_id))
      .execute();

    // Update transaction status to completed
    const updatedTransactionResult = await db.update(transactionsTable)
      .set({
        status: 'completed',
        updated_at: new Date()
      })
      .where(eq(transactionsTable.id, transaction.id))
      .returning()
      .execute();

    const updatedTransaction = updatedTransactionResult[0];

    // Return transaction with numeric fields converted
    return {
      ...updatedTransaction,
      amount: parseFloat(updatedTransaction.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Transaction creation failed:', error);
    throw error;
  }
}