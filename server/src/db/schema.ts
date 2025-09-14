import { serial, text, pgTable, timestamp, numeric, integer, boolean, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Define enums
export const userRoleEnum = pgEnum('user_role', ['player', 'admin', 'organizer']);
export const tournamentStatusEnum = pgEnum('tournament_status', ['upcoming', 'registration_open', 'registration_closed', 'active', 'completed', 'cancelled']);
export const transactionTypeEnum = pgEnum('transaction_type', ['deposit', 'withdrawal', 'tournament_fee', 'prize_payout', 'refund']);
export const transactionStatusEnum = pgEnum('transaction_status', ['pending', 'completed', 'failed', 'cancelled']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull().default('player'),
  pubg_username: text('pubg_username'),
  wallet_balance: numeric('wallet_balance', { precision: 10, scale: 2 }).notNull().default('0.00'),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Tournaments table
export const tournamentsTable = pgTable('tournaments', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  entry_fee: numeric('entry_fee', { precision: 10, scale: 2 }).notNull(),
  prize_pool: numeric('prize_pool', { precision: 10, scale: 2 }).notNull(),
  max_participants: integer('max_participants').notNull(),
  current_participants: integer('current_participants').notNull().default(0),
  status: tournamentStatusEnum('status').notNull().default('upcoming'),
  registration_start: timestamp('registration_start').notNull(),
  registration_end: timestamp('registration_end').notNull(),
  tournament_start: timestamp('tournament_start').notNull(),
  tournament_end: timestamp('tournament_end').notNull(),
  organizer_id: integer('organizer_id').notNull().references(() => usersTable.id),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Tournament registrations table
export const tournamentRegistrationsTable = pgTable('tournament_registrations', {
  id: serial('id').primaryKey(),
  tournament_id: integer('tournament_id').notNull().references(() => tournamentsTable.id),
  user_id: integer('user_id').notNull().references(() => usersTable.id),
  registration_date: timestamp('registration_date').defaultNow().notNull(),
  is_active: boolean('is_active').notNull().default(true)
});

// Transactions table
export const transactionsTable = pgTable('transactions', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id),
  type: transactionTypeEnum('type').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  status: transactionStatusEnum('status').notNull().default('pending'),
  description: text('description'),
  tournament_id: integer('tournament_id').references(() => tournamentsTable.id),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Define relations
export const usersRelations = relations(usersTable, ({ many }) => ({
  organizedTournaments: many(tournamentsTable),
  tournamentRegistrations: many(tournamentRegistrationsTable),
  transactions: many(transactionsTable)
}));

export const tournamentsRelations = relations(tournamentsTable, ({ one, many }) => ({
  organizer: one(usersTable, {
    fields: [tournamentsTable.organizer_id],
    references: [usersTable.id]
  }),
  registrations: many(tournamentRegistrationsTable),
  transactions: many(transactionsTable)
}));

export const tournamentRegistrationsRelations = relations(tournamentRegistrationsTable, ({ one }) => ({
  tournament: one(tournamentsTable, {
    fields: [tournamentRegistrationsTable.tournament_id],
    references: [tournamentsTable.id]
  }),
  user: one(usersTable, {
    fields: [tournamentRegistrationsTable.user_id],
    references: [usersTable.id]
  })
}));

export const transactionsRelations = relations(transactionsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [transactionsTable.user_id],
    references: [usersTable.id]
  }),
  tournament: one(tournamentsTable, {
    fields: [transactionsTable.tournament_id],
    references: [tournamentsTable.id]
  })
}));

// TypeScript types for the table schemas
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;
export type Tournament = typeof tournamentsTable.$inferSelect;
export type NewTournament = typeof tournamentsTable.$inferInsert;
export type TournamentRegistration = typeof tournamentRegistrationsTable.$inferSelect;
export type NewTournamentRegistration = typeof tournamentRegistrationsTable.$inferInsert;
export type Transaction = typeof transactionsTable.$inferSelect;
export type NewTransaction = typeof transactionsTable.$inferInsert;

// Export all tables for proper query building
export const tables = {
  users: usersTable,
  tournaments: tournamentsTable,
  tournamentRegistrations: tournamentRegistrationsTable,
  transactions: transactionsTable
};