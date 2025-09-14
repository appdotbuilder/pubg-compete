import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import {
  createUserInputSchema,
  userAuthInputSchema,
  createTournamentInputSchema,
  tournamentRegistrationInputSchema,
  walletOperationInputSchema,
  createTransactionInputSchema
} from './schema';

// Import handlers
import { createUser } from './handlers/create_user';
import { authenticateUser } from './handlers/authenticate_user';
import { getUser, getUserByEmail } from './handlers/get_user';
import { getTournaments, getAvailableTournaments, getTournament } from './handlers/get_tournaments';
import { createTournament } from './handlers/create_tournament';
import { registerForTournament, unregisterFromTournament } from './handlers/register_tournament';
import { getUserRegisteredTournaments, getUserTournamentRegistrations } from './handlers/get_user_tournaments';
import { depositFunds, withdrawFunds, getWalletBalance } from './handlers/wallet_operations';
import { getUserTransactions, getTransaction } from './handlers/get_transactions';
import { createTransaction } from './handlers/create_transaction';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // User management routes
  createUser: publicProcedure
    .input(createUserInputSchema)
    .mutation(({ input }) => createUser(input)),

  authenticateUser: publicProcedure
    .input(userAuthInputSchema)
    .mutation(({ input }) => authenticateUser(input)),

  getUser: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUser(input.userId)),

  getUserByEmail: publicProcedure
    .input(z.object({ email: z.string().email() }))
    .query(({ input }) => getUserByEmail(input.email)),

  // Tournament management routes
  getTournaments: publicProcedure
    .query(() => getTournaments()),

  getAvailableTournaments: publicProcedure
    .query(() => getAvailableTournaments()),

  getTournament: publicProcedure
    .input(z.object({ tournamentId: z.number() }))
    .query(({ input }) => getTournament(input.tournamentId)),

  createTournament: publicProcedure
    .input(createTournamentInputSchema)
    .mutation(({ input }) => createTournament(input)),

  // Tournament registration routes
  registerForTournament: publicProcedure
    .input(tournamentRegistrationInputSchema)
    .mutation(({ input }) => registerForTournament(input)),

  unregisterFromTournament: publicProcedure
    .input(z.object({ tournamentId: z.number(), userId: z.number() }))
    .mutation(({ input }) => unregisterFromTournament(input.tournamentId, input.userId)),

  getUserRegisteredTournaments: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUserRegisteredTournaments(input.userId)),

  getUserTournamentRegistrations: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUserTournamentRegistrations(input.userId)),

  // Wallet management routes
  depositFunds: publicProcedure
    .input(walletOperationInputSchema)
    .mutation(({ input }) => depositFunds(input)),

  withdrawFunds: publicProcedure
    .input(walletOperationInputSchema)
    .mutation(({ input }) => withdrawFunds(input)),

  getWalletBalance: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getWalletBalance(input.userId)),

  // Transaction management routes
  getUserTransactions: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUserTransactions(input.userId)),

  getTransaction: publicProcedure
    .input(z.object({ transactionId: z.number() }))
    .query(({ input }) => getTransaction(input.transactionId)),

  createTransaction: publicProcedure
    .input(createTransactionInputSchema)
    .mutation(({ input }) => createTransaction(input)),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();