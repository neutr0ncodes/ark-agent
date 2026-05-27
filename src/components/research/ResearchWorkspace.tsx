"use client";

import { useEffect, useState } from "react";
import {
  createConversationRequest,
  deleteConversationRequest,
  fetchAgentWallet,
  fetchConversationDetail,
  fetchConversations,
  fetchHealth,
  patchTask,
  streamChat,
} from "@/lib/api/research";
import { useResearchStore } from "@/store/research-store";
import { AlertBanner } from "@/components/ui/primitives";
import { AgentWalletGate } from "@/components/research/AgentWalletGate";
import { ConversationSidebar } from "@/components/research/ConversationSidebar";
import { InspectorTabs } from "@/components/research/InspectorTabs";
import { ResearchChatPanel } from "@/components/research/ResearchChatPanel";

export function ResearchWorkspace() {
  const [booting, setBooting] = useState(true);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [sidebarLoading, setSidebarLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);
  const {
    activeTab,
    activeTask,
    conversations,
    isStreaming,
    memories,
    messages,
    selectedConversationKey,
    sources,
    warnings,
    workingMemories,
    reflections,
    userAddress,
    sessionReady,
    agentWallet,
    selectConversation,
    setActiveTab,
    setActiveTask,
    setAgentWallet,
    setConversations,
    setMemories,
    setMessages,
    setSources,
    setStreaming,
    setWarnings,
    appendOptimisticUserMessage,
    setOptimisticAssistantContent,
    clearOptimisticMessages,
    pushWarning,
    setWorkingMemories,
    setReflections,
  } = useResearchStore();

  useEffect(() => {
    if (!userAddress) {
      return;
    }

    let cancelled = false;

    async function boot() {
      setBooting(true);
      setSidebarLoading(true);
      setSetupError(null);
      try {
        const health = await fetchHealth();
        if (!health.ok) {
          setSetupError(
            health.missing?.length
              ? `Missing setup: ${health.missing.join(", ")}`
              : health.error ?? "Health check failed.",
          );
          return;
        }

        const [conversationResult, wallet] = await Promise.all([
          fetchConversations(),
          fetchAgentWallet(),
        ]);
        if (cancelled) return;
        setAgentWallet(wallet);
        setConversations(conversationResult.items);
        const firstConversation = conversationResult.items[0];
        if (firstConversation) {
          selectConversation(firstConversation.arkivEntityKey);
        }
      } catch (error) {
        if (!cancelled) {
          setSetupError(error instanceof Error ? error.message : String(error));
        }
      } finally {
        if (!cancelled) {
          setBooting(false);
          setSidebarLoading(false);
        }
      }
    }

    void boot();

    return () => {
      cancelled = true;
    };
  }, [userAddress, selectConversation, setConversations, setAgentWallet]);

  useEffect(() => {
    if (!selectedConversationKey) return;
    const conversationKey = selectedConversationKey;
    let cancelled = false;

    async function loadConversation() {
      setChatLoading(true);
      try {
        const detail = await fetchConversationDetail(conversationKey);
        if (cancelled) return;
        setMessages(detail.messages.items);
        setActiveTask(detail.activeTask);
        setSources(detail.sources.items);
        setMemories(detail.memories.items);
        setWorkingMemories(detail.workingMemories.items);
        setReflections(detail.reflections.items);
      } catch (error) {
        if (!cancelled) {
          pushWarning(error instanceof Error ? error.message : String(error));
        }
      } finally {
        if (!cancelled) {
          setChatLoading(false);
        }
      }
    }

    void loadConversation();

    return () => {
      cancelled = true;
    };
  }, [
    selectedConversationKey,
    setActiveTask,
    setMemories,
    setMessages,
    setReflections,
    setSources,
    setWorkingMemories,
  ]);

  if (!sessionReady) {
    return <div className="px-8 py-10 text-slate-600">Checking your session…</div>;
  }

  if (!userAddress) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
        <h2 className="text-2xl font-semibold text-slate-950">Connect your wallet to start</h2>
        <p className="mt-3 text-slate-600">
          Use the <span className="font-medium">Connect Wallet</span> button in the top-right. Your
          research history is private to your wallet. You fund a dedicated agent wallet once, and
          after that it signs everything for you with no more popups.
        </p>
      </div>
    );
  }

  if (booting) {
    return <div className="px-8 py-10 text-slate-600">Loading workspace...</div>;
  }

  if (setupError) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <AlertBanner>{setupError}</AlertBanner>
      </div>
    );
  }

  if (agentWallet && !agentWallet.funded) {
    return <AgentWalletGate />;
  }

  return (
    <div className="grid h-full min-h-0 w-full gap-5 px-4 pb-6 lg:grid-cols-[280px_minmax(0,1fr)_340px]">
      <ConversationSidebar
        conversations={conversations}
        loading={sidebarLoading}
        onCreate={async () => {
          const conversation = await createConversationRequest("Fresh research thread");
          setConversations([conversation, ...conversations]);
          selectConversation(conversation.arkivEntityKey);
        }}
        onSelect={selectConversation}
        onDelete={async (conversationKey) => {
          try {
            await deleteConversationRequest(conversationKey);
            const remaining = conversations.filter(
              (conversation) => conversation.arkivEntityKey !== conversationKey,
            );
            setConversations(remaining);
            if (selectedConversationKey === conversationKey) {
              const next = remaining[0]?.arkivEntityKey ?? null;
              selectConversation(next);
              if (!next) {
                setMessages([]);
                setSources([]);
                setActiveTask(null);
              }
            }
          } catch (error) {
            pushWarning(error instanceof Error ? error.message : String(error));
          }
        }}
        selectedConversationKey={selectedConversationKey}
      />
      <ResearchChatPanel
        isStreaming={isStreaming}
        loading={chatLoading}
        messages={messages}
        onSubmit={async (message) => {
          setWarnings([]);
          clearOptimisticMessages();
          appendOptimisticUserMessage(message);
          setStreaming(true);

          // Typewriter: tokens accumulate into `target`, while a steady timer
          // reveals `shown` characters at a human-like pace. This keeps the
          // chat looking like it streams even when tokens arrive in bursts.
          let target = "";
          let shown = 0;
          let streamFinished = false;
          let onDrained: (() => void) | null = null;

          const reveal = setInterval(() => {
            if (shown < target.length) {
              const step = Math.max(2, Math.ceil(target.length / 200));
              shown = Math.min(target.length, shown + step);
              setOptimisticAssistantContent(target.slice(0, shown));
            } else if (streamFinished) {
              clearInterval(reveal);
              onDrained?.();
            }
          }, 16);

          const waitForReveal = () =>
            new Promise<void>((resolve) => {
              streamFinished = true;
              if (shown >= target.length) {
                clearInterval(reveal);
                resolve();
              } else {
                onDrained = resolve;
              }
            });

          try {
            await streamChat(
              {
                conversationKey: selectedConversationKey,
                taskKey: activeTask?.arkivEntityKey,
                message,
              },
              {
                onToken(token) {
                  target += token;
                },
                async onDone(payload) {
                  await waitForReveal();
                  setStreaming(false);
                  clearOptimisticMessages();
                  selectConversation(payload.conversationKey);
                  if (payload.memoryWarnings.length > 0) {
                    setWarnings(payload.memoryWarnings);
                  }
                  const detail = await fetchConversationDetail(payload.conversationKey);
                  setMessages(detail.messages.items);
                  setActiveTask(detail.activeTask);
                  setSources(detail.sources.items);
                  setMemories(detail.memories.items);
                  setWorkingMemories(detail.workingMemories.items);
                  setReflections(detail.reflections.items);
                  const latestConversations = await fetchConversations();
                  setConversations(latestConversations.items);
                },
                onError(error) {
                  clearInterval(reveal);
                  setStreaming(false);
                  clearOptimisticMessages();
                  pushWarning(error);
                  // The agent wallet may have run out of gas — re-check so the
                  // funding screen can reappear for a top-up.
                  void fetchAgentWallet().then(setAgentWallet).catch(() => {});
                },
              },
            );
          } catch (error) {
            clearInterval(reveal);
            setStreaming(false);
            clearOptimisticMessages();
            pushWarning(error instanceof Error ? error.message : String(error));
          }
        }}
        sources={sources}
        warning={warnings[0]}
      />
      <InspectorTabs
        activeTab={activeTab}
        memories={memories}
        onStatusChange={async (status) => {
          if (!activeTask) return;
          await patchTask(activeTask.arkivEntityKey, { status });
          if (selectedConversationKey) {
            const detail = await fetchConversationDetail(selectedConversationKey);
            setMessages(detail.messages.items);
            setActiveTask(detail.activeTask);
            setSources(detail.sources.items);
            setMemories(detail.memories.items);
            setWorkingMemories(detail.workingMemories.items);
            setReflections(detail.reflections.items);
          }
        }}
        onTabChange={setActiveTab}
        reflections={reflections}
        sources={sources}
        task={activeTask}
        workingMemories={workingMemories}
      />
    </div>
  );
}
