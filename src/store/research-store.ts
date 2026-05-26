"use client";

import { create } from "zustand";
import type {
  Conversation,
  LongTermMemory,
  Message,
  ResearchSource,
  Task,
  WorkingMemory,
  Reflection,
} from "@/lib/arkiv/types";
import type { AgentWalletStatus } from "@/lib/api/research";

export type InspectorTab = "memory" | "task" | "sources";

type ResearchState = {
  conversations: Conversation[];
  selectedConversationKey: string | null;
  messages: Message[];
  activeTask: Task | null;
  memories: LongTermMemory[];
  sources: ResearchSource[];
  workingMemories: WorkingMemory[];
  reflections: Reflection[];
  warnings: string[];
  isStreaming: boolean;
  activeTab: InspectorTab;
  userAddress: string | null;
  sessionReady: boolean;
  agentWallet: AgentWalletStatus | null;
  setUserAddress: (userAddress: string | null) => void;
  setSessionReady: (ready: boolean) => void;
  setAgentWallet: (agentWallet: AgentWalletStatus | null) => void;
  setConversations: (conversations: Conversation[]) => void;
  selectConversation: (conversationKey: string | null) => void;
  setMessages: (messages: Message[]) => void;
  appendOptimisticUserMessage: (message: string) => void;
  setOptimisticAssistantContent: (content: string) => void;
  clearOptimisticMessages: () => void;
  setActiveTask: (task: Task | null) => void;
  setMemories: (memories: LongTermMemory[]) => void;
  setSources: (sources: ResearchSource[]) => void;
  setWorkingMemories: (workingMemories: WorkingMemory[]) => void;
  setReflections: (reflections: Reflection[]) => void;
  setWarnings: (warnings: string[]) => void;
  pushWarning: (warning: string) => void;
  setStreaming: (value: boolean) => void;
  setActiveTab: (tab: InspectorTab) => void;
};

const optimisticAssistantKey = "__optimistic_assistant__";
const optimisticUserKey = "__optimistic_user__";

export const useResearchStore = create<ResearchState>((set, get) => ({
  conversations: [],
  selectedConversationKey: null,
  messages: [],
  activeTask: null,
  memories: [],
  sources: [],
  workingMemories: [],
  reflections: [],
  warnings: [],
  isStreaming: false,
  activeTab: "memory",
  userAddress: null,
  sessionReady: false,
  agentWallet: null,
  setUserAddress: (userAddress) => {
    // Switching or clearing the wallet must not leak the previous user's data.
    if (userAddress !== get().userAddress) {
      set({
        conversations: [],
        selectedConversationKey: null,
        messages: [],
        activeTask: null,
        memories: [],
        sources: [],
        workingMemories: [],
        reflections: [],
        warnings: [],
        agentWallet: null,
      });
    }
    set({ userAddress });
  },
  setSessionReady: (sessionReady) => set({ sessionReady }),
  setAgentWallet: (agentWallet) => set({ agentWallet }),
  setConversations: (conversations) => set({ conversations }),
  selectConversation: (selectedConversationKey) => set({ selectedConversationKey }),
  setMessages: (messages) => set({ messages }),
  appendOptimisticUserMessage: (content) => {
    const messages = get().messages.filter(
      (message) => message.arkivEntityKey !== optimisticUserKey,
    );

    messages.push({
      arkivEntityKey: optimisticUserKey,
      entityType: "message",
      projectAttribute: "",
      creator: null,
      owner: null,
      createdAtBlock: null,
      lastModifiedAtBlock: null,
      expiresAtBlock: null,
      conversationKey: get().selectedConversationKey ?? "",
      authorKey: "",
      role: "user",
      sequence: messages.length + 1,
      createdAt: Date.now(),
      content,
    });

    set({ messages });
  },
  setOptimisticAssistantContent: (content) => {
    const messages = get().messages;
    const existing = messages.find((message) => message.arkivEntityKey === optimisticAssistantKey);

    if (existing) {
      set({
        messages: messages.map((message) =>
          message.arkivEntityKey === optimisticAssistantKey ? { ...message, content } : message,
        ),
      });
      return;
    }

    set({
      messages: [
        ...messages,
        {
          arkivEntityKey: optimisticAssistantKey,
          entityType: "message",
          projectAttribute: "",
          creator: null,
          owner: null,
          createdAtBlock: null,
          lastModifiedAtBlock: null,
          expiresAtBlock: null,
          conversationKey: get().selectedConversationKey ?? "",
          authorKey: "",
          role: "assistant",
          sequence: messages.length + 1,
          createdAt: Date.now(),
          content,
        },
      ],
    });
  },
  clearOptimisticMessages: () =>
    set({
      messages: get().messages.filter(
        (message) =>
          message.arkivEntityKey !== optimisticAssistantKey &&
          message.arkivEntityKey !== optimisticUserKey,
      ),
    }),
  setActiveTask: (activeTask) => set({ activeTask }),
  setMemories: (memories) => set({ memories }),
  setSources: (sources) => set({ sources }),
  setWorkingMemories: (workingMemories) => set({ workingMemories }),
  setReflections: (reflections) => set({ reflections }),
  setWarnings: (warnings) => set({ warnings }),
  pushWarning: (warning) => set({ warnings: [...get().warnings, warning] }),
  setStreaming: (isStreaming) => set({ isStreaming }),
  setActiveTab: (activeTab) => set({ activeTab }),
}));
