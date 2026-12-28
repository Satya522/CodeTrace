import type { ExecutionMode } from "@/frontend/types";
import { motion } from "framer-motion";

export function ExecutionBadge({ mode }: { mode: ExecutionMode }) {
  const isLive = mode === "live";
  return (
    <span
      className={`hidden sm:inline-flex items-center h-9 sm:h-10 gap-2 rounded-full border px-3 sm:px-4 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shadow-[0_4px_20px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-xl ${
        isLive
          ? "border-emerald-500/30 bg-[#00E676]/10 text-emerald-400"
          : "border-amber-400/20 bg-amber-500/10 text-amber-300"
      }`}
    >
      <motion.span
        animate={{ scale: [1, 1.5, 1], opacity: [1, 0.3, 1] }}
        transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
        className={`h-1.5 w-1.5 rounded-full ${isLive ? "bg-emerald-400" : "bg-amber-400"}`}
        style={{ boxShadow: "0 0 6px currentColor" }}
      />
      {isLive ? "Live Trace" : "AI-Simulated"}
    </span>
  );
}
