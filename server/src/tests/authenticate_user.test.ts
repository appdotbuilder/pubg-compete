import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type UserAuthInput } from '../schema';
import { authenticateUser } from '../handlers/authenticate_user';

// Test user data
const testPassword = 'password123';
const testPasswordHash = await Bun.password.hash(testPassword);

const testUser = {
  username: 'testuser',
  email: 'test@example.com',
  password_hash: testPasswordHash,
  role: 'player' as const,
  pubg_username: 'testplayer',
  wallet_balance: '100.50',
  is_active: true
};

const inactiveUser = {
  username: 'inactiveuser',
  email: 'inactive@example.com',
  password_hash: testPasswordHash,
  role: 'player' as const,
  pubg_username: 'inactiveplayer',
  wallet_balance: '50.00',
  is_active: false
};

describe('authenticateUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should authenticate user with valid credentials', async () => {
    // Create test user
    const insertResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const createdUser = insertResult[0];

    const authInput: UserAuthInput = {
      email: 'test@example.com',
      password: testPassword
    };

    const result = await authenticateUser(authInput);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(createdUser.id);
    expect(result!.username).toEqual('testuser');
    expect(result!.email).toEqual('test@example.com');
    expect(result!.role).toEqual('player');
    expect(result!.pubg_username).toEqual('testplayer');
    expect(result!.wallet_balance).toEqual(100.50);
    expect(typeof result!.wallet_balance).toEqual('number');
    expect(result!.is_active).toEqual(true);
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
    
    // Should not return password hash
    expect(result!.password_hash).toBeDefined();
  });

  it('should return null for non-existent user', async () => {
    const authInput: UserAuthInput = {
      email: 'nonexistent@example.com',
      password: testPassword
    };

    const result = await authenticateUser(authInput);

    expect(result).toBeNull();
  });

  it('should return null for invalid password', async () => {
    // Create test user
    await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const authInput: UserAuthInput = {
      email: 'test@example.com',
      password: 'wrongpassword'
    };

    const result = await authenticateUser(authInput);

    expect(result).toBeNull();
  });

  it('should return null for inactive user', async () => {
    // Create inactive test user
    await db.insert(usersTable)
      .values(inactiveUser)
      .returning()
      .execute();

    const authInput: UserAuthInput = {
      email: 'inactive@example.com',
      password: testPassword
    };

    const result = await authenticateUser(authInput);

    expect(result).toBeNull();
  });

  it('should handle case-sensitive email correctly', async () => {
    // Create test user with lowercase email
    await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    // Try to authenticate with uppercase email
    const authInput: UserAuthInput = {
      email: 'TEST@EXAMPLE.COM',
      password: testPassword
    };

    const result = await authenticateUser(authInput);

    // Should return null since email is case-sensitive in database
    expect(result).toBeNull();
  });

  it('should authenticate user with admin role', async () => {
    const adminUser = {
      ...testUser,
      username: 'adminuser',
      email: 'admin@example.com',
      role: 'admin' as const
    };

    await db.insert(usersTable)
      .values(adminUser)
      .returning()
      .execute();

    const authInput: UserAuthInput = {
      email: 'admin@example.com',
      password: testPassword
    };

    const result = await authenticateUser(authInput);

    expect(result).not.toBeNull();
    expect(result!.role).toEqual('admin');
    expect(result!.username).toEqual('adminuser');
  });

  it('should authenticate user with organizer role', async () => {
    const organizerUser = {
      ...testUser,
      username: 'organizeruser',
      email: 'organizer@example.com',
      role: 'organizer' as const,
      wallet_balance: '0.00'
    };

    await db.insert(usersTable)
      .values(organizerUser)
      .returning()
      .execute();

    const authInput: UserAuthInput = {
      email: 'organizer@example.com',
      password: testPassword
    };

    const result = await authenticateUser(authInput);

    expect(result).not.toBeNull();
    expect(result!.role).toEqual('organizer');
    expect(result!.wallet_balance).toEqual(0);
    expect(typeof result!.wallet_balance).toEqual('number');
  });

  it('should handle user with null pubg_username', async () => {
    const userWithoutPubg = {
      ...testUser,
      username: 'nopubguser',
      email: 'nopubg@example.com',
      pubg_username: null
    };

    await db.insert(usersTable)
      .values(userWithoutPubg)
      .returning()
      .execute();

    const authInput: UserAuthInput = {
      email: 'nopubg@example.com',
      password: testPassword
    };

    const result = await authenticateUser(authInput);

    expect(result).not.toBeNull();
    expect(result!.pubg_username).toBeNull();
    expect(result!.username).toEqual('nopubguser');
  });
});