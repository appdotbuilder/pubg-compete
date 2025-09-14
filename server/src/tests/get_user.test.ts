import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { getUser, getUserByEmail } from '../handlers/get_user';

// Test user data
const testUserData = {
  username: 'testuser',
  email: 'test@example.com',
  password_hash: '$2b$10$hashedpassword',
  role: 'player' as const,
  pubg_username: 'testpubg',
  wallet_balance: '150.75',
  is_active: true
};

const testUserData2 = {
  username: 'testuser2',
  email: 'test2@example.com',
  password_hash: '$2b$10$hashedpassword2',
  role: 'admin' as const,
  pubg_username: null,
  wallet_balance: '0.00',
  is_active: false
};

describe('getUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return user by ID', async () => {
    // Insert test user
    const insertResult = await db.insert(usersTable)
      .values(testUserData)
      .returning()
      .execute();
    
    const insertedUser = insertResult[0];

    // Test the handler
    const result = await getUser(insertedUser.id);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(insertedUser.id);
    expect(result!.username).toEqual('testuser');
    expect(result!.email).toEqual('test@example.com');
    expect(result!.role).toEqual('player');
    expect(result!.pubg_username).toEqual('testpubg');
    expect(result!.wallet_balance).toEqual(150.75);
    expect(typeof result!.wallet_balance).toEqual('number');
    expect(result!.is_active).toBe(true);
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return null for non-existent user ID', async () => {
    const result = await getUser(99999);
    expect(result).toBeNull();
  });

  it('should handle users with null pubg_username', async () => {
    // Insert user without pubg_username
    const insertResult = await db.insert(usersTable)
      .values(testUserData2)
      .returning()
      .execute();
    
    const insertedUser = insertResult[0];

    const result = await getUser(insertedUser.id);

    expect(result).not.toBeNull();
    expect(result!.pubg_username).toBeNull();
    expect(result!.role).toEqual('admin');
    expect(result!.wallet_balance).toEqual(0);
    expect(result!.is_active).toBe(false);
  });

  it('should handle zero wallet balance correctly', async () => {
    const insertResult = await db.insert(usersTable)
      .values(testUserData2)
      .returning()
      .execute();
    
    const insertedUser = insertResult[0];
    const result = await getUser(insertedUser.id);

    expect(result).not.toBeNull();
    expect(result!.wallet_balance).toEqual(0);
    expect(typeof result!.wallet_balance).toEqual('number');
  });
});

describe('getUserByEmail', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return user by email', async () => {
    // Insert test user
    const insertResult = await db.insert(usersTable)
      .values(testUserData)
      .returning()
      .execute();
    
    const insertedUser = insertResult[0];

    // Test the handler
    const result = await getUserByEmail('test@example.com');

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(insertedUser.id);
    expect(result!.username).toEqual('testuser');
    expect(result!.email).toEqual('test@example.com');
    expect(result!.role).toEqual('player');
    expect(result!.pubg_username).toEqual('testpubg');
    expect(result!.wallet_balance).toEqual(150.75);
    expect(typeof result!.wallet_balance).toEqual('number');
    expect(result!.is_active).toBe(true);
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return null for non-existent email', async () => {
    const result = await getUserByEmail('nonexistent@example.com');
    expect(result).toBeNull();
  });

  it('should be case sensitive for email lookup', async () => {
    // Insert test user
    await db.insert(usersTable)
      .values(testUserData)
      .returning()
      .execute();

    // Test with different case
    const result = await getUserByEmail('TEST@EXAMPLE.COM');
    expect(result).toBeNull();
  });

  it('should handle users with different roles', async () => {
    // Insert admin user
    const insertResult = await db.insert(usersTable)
      .values(testUserData2)
      .returning()
      .execute();
    
    const insertedUser = insertResult[0];

    const result = await getUserByEmail('test2@example.com');

    expect(result).not.toBeNull();
    expect(result!.role).toEqual('admin');
    expect(result!.pubg_username).toBeNull();
    expect(result!.wallet_balance).toEqual(0);
    expect(result!.is_active).toBe(false);
  });

  it('should return the correct user when multiple users exist', async () => {
    // Insert multiple users
    await db.insert(usersTable)
      .values([testUserData, testUserData2])
      .execute();

    // Test retrieving specific user by email
    const result1 = await getUserByEmail('test@example.com');
    const result2 = await getUserByEmail('test2@example.com');

    expect(result1).not.toBeNull();
    expect(result2).not.toBeNull();
    expect(result1!.username).toEqual('testuser');
    expect(result2!.username).toEqual('testuser2');
    expect(result1!.role).toEqual('player');
    expect(result2!.role).toEqual('admin');
  });
});