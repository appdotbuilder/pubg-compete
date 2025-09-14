import { z } from 'zod';

// User role enum
export const userRoleSchema = z.enum(['player', 'admin', 'organizer']);
export type UserRole = z.infer<typeof userRoleSchema>;

// Tournament status enum
export const tournamentStatusSchema = z.enum(['upcoming', 'registration_open', 'registration_closed', 'active', 'completed', 'cancelled']);
export type TournamentStatus = z.infer<typeof tournamentStatusSchema>;

// Transaction type enum
export const transactionTypeSchema = z.enum(['deposit', 'withdrawal', 'tournament_fee', 'prize_payout', 'refund']);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

// Transaction status enum
export const transactionStatusSchema = z.enum(['pending', 'completed', 'failed', 'cancelled']);
export type TransactionStatus = z.infer<typeof transactionStatusSchema>;

// User schema
export const userSchema = z.object({
  id: z.number(),
  username: z.string(),
  email: z.string(),
  password_hash: z.string(),
  role: userRoleSchema,
  pubg_username: z.string().nullable(),
  wallet_balance: z.number(),
  is_active: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Tournament schema
export const tournamentSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  entry_fee: z.number(),
  prize_pool: z.number(),
  max_participants: z.number().int(),
  current_participants: z.number().int(),
  status: tournamentStatusSchema,
  registration_start: z.coerce.date(),
  registration_end: z.coerce.date(),
  tournament_start: z.coerce.date(),
  tournament_end: z.coerce.date(),
  organizer_id: z.number(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Tournament = z.infer<typeof tournamentSchema>;

// Tournament registration schema
export const tournamentRegistrationSchema = z.object({
  id: z.number(),
  tournament_id: z.number(),
  user_id: z.number(),
  registration_date: z.coerce.date(),
  is_active: z.boolean()
});

export type TournamentRegistration = z.infer<typeof tournamentRegistrationSchema>;

// Transaction schema
export const transactionSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  type: transactionTypeSchema,
  amount: z.number(),
  status: transactionStatusSchema,
  description: z.string().nullable(),
  tournament_id: z.number().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Transaction = z.infer<typeof transactionSchema>;

// Input schemas for creating/updating data

// Create user input schema
export const createUserInputSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(8),
  role: userRoleSchema,
  pubg_username: z.string().nullable()
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;

// Update user input schema
export const updateUserInputSchema = z.object({
  id: z.number(),
  username: z.string().min(3).max(50).optional(),
  email: z.string().email().optional(),
  pubg_username: z.string().nullable().optional(),
  is_active: z.boolean().optional()
});

export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;

// Create tournament input schema
export const createTournamentInputSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().nullable(),
  entry_fee: z.number().nonnegative(),
  prize_pool: z.number().nonnegative(),
  max_participants: z.number().int().positive(),
  registration_start: z.coerce.date(),
  registration_end: z.coerce.date(),
  tournament_start: z.coerce.date(),
  tournament_end: z.coerce.date(),
  organizer_id: z.number()
});

export type CreateTournamentInput = z.infer<typeof createTournamentInputSchema>;

// Update tournament input schema
export const updateTournamentInputSchema = z.object({
  id: z.number(),
  title: z.string().min(1).max(200).optional(),
  description: z.string().nullable().optional(),
  entry_fee: z.number().nonnegative().optional(),
  prize_pool: z.number().nonnegative().optional(),
  max_participants: z.number().int().positive().optional(),
  status: tournamentStatusSchema.optional(),
  registration_start: z.coerce.date().optional(),
  registration_end: z.coerce.date().optional(),
  tournament_start: z.coerce.date().optional(),
  tournament_end: z.coerce.date().optional()
});

export type UpdateTournamentInput = z.infer<typeof updateTournamentInputSchema>;

// Tournament registration input schema
export const tournamentRegistrationInputSchema = z.object({
  tournament_id: z.number(),
  user_id: z.number()
});

export type TournamentRegistrationInput = z.infer<typeof tournamentRegistrationInputSchema>;

// Create transaction input schema
export const createTransactionInputSchema = z.object({
  user_id: z.number(),
  type: transactionTypeSchema,
  amount: z.number().positive(),
  description: z.string().nullable(),
  tournament_id: z.number().nullable()
});

export type CreateTransactionInput = z.infer<typeof createTransactionInputSchema>;

// Wallet operation input schema
export const walletOperationInputSchema = z.object({
  user_id: z.number(),
  amount: z.number().positive()
});

export type WalletOperationInput = z.infer<typeof walletOperationInputSchema>;

// User authentication input schema
export const userAuthInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

export type UserAuthInput = z.infer<typeof userAuthInputSchema>;