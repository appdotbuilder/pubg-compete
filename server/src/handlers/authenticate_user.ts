import { db } from '../db';
import { usersTable } from '../db/schema';
import { type UserAuthInput, type User } from '../schema';
import { eq } from 'drizzle-orm';

export async function authenticateUser(input: UserAuthInput): Promise<User | null> {
  try {
    // Find user by email
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (users.length === 0) {
      return null; // User not found
    }

    const user = users[0];

    // Check if user is active
    if (!user.is_active) {
      return null; // Inactive user cannot authenticate
    }

    // Verify password using Bun's built-in password verification
    const isValidPassword = await Bun.password.verify(input.password, user.password_hash);
    
    if (!isValidPassword) {
      return null; // Invalid password
    }

    // Return user with numeric conversions for wallet_balance
    return {
      ...user,
      wallet_balance: parseFloat(user.wallet_balance)
    };
  } catch (error) {
    console.error('User authentication failed:', error);
    throw error;
  }
}