import type { SessionUser } from '@/types/apiContract.js'

// Même forme que `auth.api.getSession({ headers })`, pour brancher Better Auth sans adaptateur.
export type SessionReader = (input: { headers: Headers }) => Promise<{ user: SessionUser } | null>
