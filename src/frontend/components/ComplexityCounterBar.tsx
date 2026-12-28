import React from "react";
import type { ComplexityCounters } from "@/frontend/types";
import { Activity, ArrowRightLeft, GitMerge, List } from "lucide-react";

export const ComplexityCounterBar = React.memo(({ counters }: { counters?: ComplexityCounters, history?: ComplexityCounters[] }) => {
  if (!counters) return null;

  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center min-h-[38px] gap-x-3 gap-y-1 rounded-xl border border-white/10 bg-[#010409]/60 px-3 sm:px-4 py-1.5 text-[11px] backdrop-blur-xl shadow-[0_4px_20px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.05)] w-full sm:w-auto">
      <div className="flex items-center gap-1.5 text-white/70 whitespace-nowrap">
        <Activity size={13} className="text-accentBlue shrink-0" />
        <span className="font-mono font-medium text-white/90">{counters.comparisons}</span> comparisons
      </div>
      <div className="hidden sm:block h-3 w-px bg-white/10" />
      <div className="flex items-center gap-1.5 text-white/70 whitespace-nowrap">
        <ArrowRightLeft size={13} className="text-accentYellow shrink-0" />
        <span className="font-mono font-medium text-white/90">{counters.swaps}</span> swaps
      </div>
      <div className="hidden sm:block h-3 w-px bg-white/10" />
      <div className="flex items-center gap-1.5 text-white/70 whitespace-nowrap">
        <GitMerge size={13} className="text-accentGreen shrink-0" />
        <span className="font-mono font-medium text-white/90">{counters.recursiveCalls}</span> calls
      </div>
      <div className="hidden sm:block h-3 w-px bg-white/10" />
      <div className="flex items-center gap-1.5 text-white/70 whitespace-nowrap">
        <List size={13} className="text-accentRed shrink-0" />
        <span className="font-mono font-medium text-white/90">{counters.arrayAccesses}</span> accesses
      </div>
    </div>
  );
});
ComplexityCounterBar.displayName = "ComplexityCounterBar";
