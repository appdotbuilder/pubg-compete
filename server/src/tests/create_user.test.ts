import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type CreateUserInput } from '../schema';
import { createUser } from '../handlers/create_user';
import { eq } from 'drizzle-orm';

// Test input with all required fields
const testInput: CreateUserInput = {
  username: 'testuser',
  email: 'test@example.com',
  password: 'securepassword123',
  role: 'player',
  pubg_username: 'pubg_testuser'
};

// Test input with null PUBG username
const testInputNullPubg: CreateUserInput = {
  username: 'testuser2',
  email: 'test2@example.com',
  password: 'securepassword456',
  role: 'organizer',
  pubg_username: null
};

// Test input with admin role
const testInputAdmin: CreateUserInput = {
  username: 'adminuser',
  email: 'admin@example.com',
  password: 'adminpassword789',
  role: 'admin',
  pubg_username: 'admin_pubg'
};

describe('createUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a user with all fields', async () => {
    const result = await createUser(testInput);

    // Basic field validation
    expect(result.username).toEqual('testuser');
    expect(result.email).toEqual('test@example.com');
    expect(result.role).toEqual('player');
    expect(result.pubg_username).toEqual('pubg_testuser');
    expect(result.wallet_balance).toEqual(0);
    expect(result.is_active).toEqual(true);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
    
    // Password should be hashed, not the original
    expect(result.password_hash).toBeDefined();
    expect(result.password_hash).not.toEqual('securepassword123');
    expect(result.password_hash.length).toBeGreaterThan(20); // Hashed passwords are long
  });

  it('should create a user with null pubg_username', async () => {
    const result = await createUser(testInputNullPubg);

    expect(result.username).toEqual('testuser2');
    expect(result.email).toEqual('test2@example.com');
    expect(result.role).toEqual('organizer');
    expect(result.pubg_username).toBeNull();
    expect(result.wallet_balance).toEqual(0);
    expect(result.is_active).toEqual(true);
  });

  it('should create admin user correctly', async () => {
    const result = await createUser(testInputAdmin);

    expect(result.username).toEqual('adminuser');
    expect(result.email).toEqual('admin@example.com');
    expect(result.role).toEqual('admin');
    expect(result.pubg_username).toEqual('admin_pubg');
    expect(result.wallet_balance).toEqual(0);
    expect(result.is_active).toEqual(true);
  });

  it('should save user to database', async () => {
    const result = await createUser(testInput);

    // Query user from database using proper drizzle syntax
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.id))
      .execute();

    expect(users).toHaveLength(1);
    const savedUser = users[0];
    expect(savedUser.username).toEqual('testuser');
    expect(savedUser.email).toEqual('test@example.com');
    expect(savedUser.role).toEqual('player');
    expect(savedUser.pubg_username).toEqual('pubg_testuser');
    expect(parseFloat(savedUser.wallet_balance)).toEqual(0);
    expect(savedUser.is_active).toEqual(true);
    expect(savedUser.created_at).toBeInstanceOf(Date);
    expect(savedUser.updated_at).toBeInstanceOf(Date);
  });

  it('should hash the password correctly', async () => {
    const result = await createUser(testInput);

    // Verify password is hashed using Bun's password verification
    const isValidPassword = await Bun.password.verify('securepassword123', result.password_hash);
    expect(isValidPassword).toBe(true);

    // Verify wrong password fails
    const isWrongPassword = await Bun.password.verify('wrongpassword', result.password_hash);
    expect(isWrongPassword).toBe(false);
  });

  it('should ensure wallet_balance is a number in response', async () => {
    const result = await createUser(testInput);

    expect(typeof result.wallet_balance).toBe('number');
    expect(result.wallet_balance).toEqual(0);
  });

  it('should throw error for duplicate username', async () => {
    // Create first user
    await createUser(testInput);

    // Attempt to create user with same username but different email
    const duplicateUsernameInput: CreateUserInput = {
      ...testInput,
      email: 'different@example.com'
    };

    await expect(createUser(duplicateUsernameInput)).rejects.toThrow(/duplicate/i);
  });

  it('should throw error for duplicate email', async () => {
    // Create first user
    await createUser(testInput);

    // Attempt to create user with same email but different username
    const duplicateEmailInput: CreateUserInput = {
      ...testInput,
      username: 'differentuser'
    };

    await expect(createUser(duplicateEmailInput)).rejects.toThrow(/duplicate/i);
  });

  it('should create multiple users with different credentials', async () => {
    // Create first user
    const user1 = await createUser(testInput);

    // Create second user with different credentials
    const user2 = await createUser(testInputNullPubg);

    // Create third user (admin)
    const user3 = await createUser(testInputAdmin);

    // Verify all users were created with different IDs
    expect(user1.id).not.toEqual(user2.id);
    expect(user2.id).not.toEqual(user3.id);
    expect(user1.id).not.toEqual(user3.id);

    // Verify all users exist in database
    const allUsers = await db.select().from(usersTable).execute();
    expect(allUsers).toHaveLength(3);
  });
});