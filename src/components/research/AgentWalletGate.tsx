"use client";

import { useState } from "react";
import { formatEther } from "viem";
import { fetchAgentWallet } from "@/lib/api/research";
import { walletErrorMessage } from "@/lib/wallet-error";
import { useResearchStore } from "@/store/research-store";

function formatToken(wei: string, symbol: string) {
  return `${formatEther(BigInt(wei))} ${symbol}`;
}

export function AgentWalletGate() {
  const { userAddress, agentWallet, setAgentWallet } = useResearchStore();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!agentWallet || !userAddress) {
    return null;
  }

  const wallet = agentWallet;
  const identity = userAddress;
  const { chain } = wallet;
  const chainIdHex = `0x${chain.id.toString(16)}`;

  async function pollUntilFunded() {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const next = await fetchAgentWallet();
      setAgentWallet(next);
      if (next.funded) {
        return true;
      }
    }
    return false;
  }

  async function fund() {
    setError(null);
    setStatus(null);

    if (typeof window === "undefined" || !window.ethereum) {
      setError("No browser wallet found. Install MetaMask to fund your agent wallet.");
      return;
    }

    setBusy(true);
    try {
      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: chainIdHex }],
        });
      } catch (switchError) {
        const code = (switchError as { code?: number })?.code;
        if (code === 4902) {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: chainIdHex,
                chainName: chain.name,
                rpcUrls: [chain.rpcUrl],
                nativeCurrency: chain.nativeCurrency,
              },
            ],
          });
        } else {
          throw switchError;
        }
      }

      const valueHex = `0x${BigInt(wallet.suggestedTopUpWei).toString(16)}`;
      setStatus("Confirm the funding transaction in your wallet…");
      await window.ethereum.request({
        method: "eth_sendTransaction",
        params: [{ from: identity, to: wallet.address, value: valueHex }],
      });

      setStatus("Transfer sent. Waiting for it to confirm on-chain…");
      const funded = await pollUntilFunded();
      if (!funded) {
        setError("Funding sent but not confirmed yet. Click Refresh in a moment.");
        setStatus(null);
      }
    } catch (caught) {
      setError(walletErrorMessage(caught));
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    setBusy(true);
    setError(null);
    try {
      setAgentWallet(await fetchAgentWallet());
    } catch (caught) {
      setError(walletErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  const symbol = chain.nativeCurrency.symbol;

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-20 text-center">
      <h2 className="text-2xl font-semibold text-slate-950">Fund your agent wallet</h2>
      <p className="mt-3 text-slate-600">
        Your conversations are saved on-chain by a dedicated <strong>agent wallet</strong> the
        server controls on your behalf. Fund it once with {chain.name} gas and it will sign every
        write for you — no more wallet popups.
      </p>

      <dl className="mt-6 w-full border border-slate-200 bg-white p-5 text-left text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-500">Agent wallet</dt>
          <dd className="font-[family:var(--font-mono)] text-slate-900" title={agentWallet.address}>
            {agentWallet.address}
          </dd>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <dt className="text-slate-500">Current balance</dt>
          <dd className="text-slate-900">{formatToken(agentWallet.balanceWei, symbol)}</dd>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <dt className="text-slate-500">Needs at least</dt>
          <dd className="text-slate-900">{formatToken(agentWallet.minBalanceWei, symbol)}</dd>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <dt className="text-slate-500">Suggested top-up</dt>
          <dd className="text-slate-900">{formatToken(agentWallet.suggestedTopUpWei, symbol)}</dd>
        </div>
      </dl>

      <div className="mt-6 flex items-center gap-3">
        <button
          className="bg-[var(--accent-strong)] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          disabled={busy}
          onClick={fund}
          type="button"
        >
          {busy ? "Working…" : `Fund agent wallet`}
        </button>
        <button
          className="border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:border-slate-400 disabled:opacity-50"
          disabled={busy}
          onClick={refresh}
          type="button"
        >
          Refresh
        </button>
      </div>

      {status ? <p className="mt-4 text-sm text-slate-600">{status}</p> : null}
      {error ? <p className="mt-4 max-w-md text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
