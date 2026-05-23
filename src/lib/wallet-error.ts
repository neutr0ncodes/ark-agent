// Injected wallets / JSON-RPC return errors as plain objects ({ code, message,
// data: { message } }), not Error instances — so String(err) yields "[object
// Object]". This pulls the most useful human-readable message out of them.
export function walletErrorMessage(error: unknown): string {
  if (typeof error === "string") {
    return error;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (error && typeof error === "object") {
    const candidate = error as {
      message?: unknown;
      reason?: unknown;
      shortMessage?: unknown;
      code?: unknown;
      data?: { message?: unknown };
    };

    const nested =
      candidate.data && typeof candidate.data === "object"
        ? (candidate.data as { message?: unknown }).message
        : undefined;

    const message =
      [candidate.shortMessage, candidate.message, candidate.reason, nested].find(
        (value): value is string => typeof value === "string" && value.length > 0,
      ) ?? "Wallet request failed.";

    const code = candidate.code;
    return typeof code === "number" || typeof code === "string"
      ? `${message} (code ${code})`
      : message;
  }

  return "Wallet request failed.";
}
