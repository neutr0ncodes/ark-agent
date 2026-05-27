"use client";

import { useEffect, useState } from "react";
import {
  connectSession,
  disconnectSession,
  fetchAgentWallet,
  fetchSession,
} from "@/lib/api/research";
import { walletErrorMessage } from "@/lib/wallet-error";
import { useResearchStore } from "@/store/research-store";

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function WalletBar() {
  const { userAddress, sessionReady, agentWallet, setUserAddress, setSessionReady, setAgentWallet } =
    useResearchStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSession()
      .then((session) => setUserAddress(session.address))
      .catch(() => setUserAddress(null))
      .finally(() => setSessionReady(true));
  }, [setUserAddress, setSessionReady]);

  // Keep the agent wallet loaded so the navbar can link to it on the explorer.
  useEffect(() => {
    if (!userAddress || agentWallet) {
      return;
    }
    fetchAgentWallet()
      .then(setAgentWallet)
      .catch(() => {});
  }, [userAddress, agentWallet, setAgentWallet]);

  async function connect() {
    setError(null);

    if (typeof window === "undefined" || !window.ethereum) {
      setError("No browser wallet found. Install MetaMask to connect.");
      return;
    }

    setBusy(true);
    try {
      const accounts = (await window.ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];
      const address = accounts?.[0];
      if (!address) {
        throw new Error("No account returned by wallet.");
      }
      const session = await connectSession(address);
      setUserAddress(session.address);
    } catch (caught) {
      setError(walletErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await disconnectSession();
      setUserAddress(null);
    } finally {
      setBusy(false);
    }
  }

  if (!sessionReady) {
    return (
      <span className="border border-slate-300 bg-white/60 px-3 py-1.5 text-xs font-medium text-slate-500">
        Checking session…
      </span>
    );
  }

  if (userAddress) {
    const agentExplorerHref =
      agentWallet && agentWallet.chain.explorerUrl
        ? `${agentWallet.chain.explorerUrl}/address/${agentWallet.address}?tab=txs`
        : null;

    return (
      <div className="flex items-center gap-2">
        {agentWallet ? (
          agentExplorerHref ? (
            <a
              className="flex items-center gap-1 border border-slate-300 bg-white px-3 py-1.5 font-[family:var(--font-mono)] text-xs font-medium text-slate-700 hover:border-slate-400"
              href={agentExplorerHref}
              rel="noreferrer"
              target="_blank"
              title={`Agent wallet ${agentWallet.address} — open in explorer`}
            >
              <span className="font-[family:var(--font-heading)] not-italic text-slate-400">
                Agent
              </span>
              {shortAddress(agentWallet.address)}
              <span aria-hidden>↗</span>
            </a>
          ) : (
            <span
              className="border border-slate-300 bg-white px-3 py-1.5 font-[family:var(--font-mono)] text-xs font-medium text-slate-700"
              title={`Agent wallet ${agentWallet.address}`}
            >
              Agent {shortAddress(agentWallet.address)}
            </span>
          )
        ) : null}
        <span
          className="border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-[family:var(--font-mono)] text-xs font-medium text-emerald-800"
          title={userAddress}
        >
          {shortAddress(userAddress)}
        </span>
        <button
          className="border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 disabled:opacity-50"
          disabled={busy}
          onClick={disconnect}
          type="button"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        className="bg-[var(--accent-strong)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        disabled={busy}
        onClick={connect}
        type="button"
      >
        {busy ? "Connecting…" : "Connect Wallet"}
      </button>
      {error ? <span className="max-w-[240px] text-right text-xs text-red-600">{error}</span> : null}
    </div>
  );
}
