"use client";
import { useEffect, useState } from "react";

/** The LLM's thought types itself in: the one moment where the model visibly "speaks". */
export default function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0); if (!text) return; const step = Math.max(1, Math.ceil(text.length / 50));
    const t = setInterval(() => setN((x) => { if (x >= text.length) { clearInterval(t); return x; } return x + step; }), 22); return () => clearInterval(t);
  }, [text]);
  return <span title={text}>{text.slice(0, n)}{n < text.length && <i className="caret" />}</span>;
}
