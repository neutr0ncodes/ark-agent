import { AsyncLocalStorage } from "node:async_hooks";

// Request-scoped identity. The trusted server key signs and pays for every Arkiv
// write, but each entity is tagged with — and every read is filtered by — the
// connected user's wallet address held here. This isolates per-user data without
// the user ever signing a transaction.
type UserContext = {
  userAddress: string;
};

const store = new AsyncLocalStorage<UserContext>();

export function runWithUser<T>(userAddress: string, fn: () => T): T {
  return store.run({ userAddress }, fn);
}

export function getCurrentUserAddress(): string {
  const context = store.getStore();
  if (!context?.userAddress) {
    throw new Error("No authenticated user in context. This call must run inside runWithUser().");
  }
  return context.userAddress;
}
