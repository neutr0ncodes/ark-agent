// A tiny pixel dinosaur that "runs" while the agent is working, shown until the
// response starts streaming.
export function AgentRunningPet() {
  return (
    <span className="inline-flex items-end gap-2" aria-label="Agent is working">
      {/* dust kicked up behind the running dino */}
      <span className="flex items-end gap-0.5 pb-0.5">
        <span className="dino-dust h-1 w-1 bg-slate-300" />
        <span className="dino-dust h-1 w-1 bg-slate-300" />
        <span className="dino-dust h-1 w-1 bg-slate-300" />
      </span>

      <svg
        className="dino-bob text-slate-700"
        width="34"
        height="30"
        viewBox="0 0 34 30"
        fill="currentColor"
        aria-hidden
      >
        {/* tail */}
        <path d="M0 16 H6 V12 H9 V20 H6 V18 H0 Z" />
        {/* body + head */}
        <path d="M9 9 H13 V6 H16 V4 H26 V13 H17 V18 H9 Z" />
        {/* snout */}
        <rect x="26" y="10" width="3" height="3" />
        {/* tiny arm */}
        <rect x="16" y="14" width="3" height="2" />
        {/* eye */}
        <rect x="22" y="6" width="2" height="2" fill="#ffffff" />
        {/* legs (alternate to look like running) */}
        <rect className="dino-leg-a" x="10" y="18" width="3" height="6" />
        <rect className="dino-leg-b" x="15" y="18" width="3" height="6" />
      </svg>
    </span>
  );
}
