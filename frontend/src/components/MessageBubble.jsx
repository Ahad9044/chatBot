import { motion } from "framer-motion";

const styles = {
  user: "ml-auto bg-indigo-500/20 border-indigo-400/30",
  assistant: "mr-auto bg-cyan-500/10 border-cyan-400/25",
  tool: "mr-auto w-full font-mono text-xs bg-slate-800/80 border-slate-600/40",
};

const labels = { user: "You", assistant: "Assistant", tool: "Tool" };

export default function MessageBubble({ item, index }) {
  const role = item.role === "user" ? "user" : item.role === "tool" ? "tool" : "assistant";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: index * 0.04, type: "spring", stiffness: 380, damping: 26 }}
      className={`max-w-[88%] rounded-2xl border px-4 py-3 shadow-lg ${styles[role]}`}
    >
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
        {labels[role]}
      </p>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">{item.content}</p>
    </motion.div>
  );
}
