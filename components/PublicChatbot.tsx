"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowUp, Bot, Check, Copy, MessageCircle, ThumbsDown, ThumbsUp, X } from "lucide-react";
import ReactMarkdown from "react-markdown";

type Source = { title: string; url: string };
type Message = { role: "user" | "assistant"; content: string; sources?: Source[]; reveal?: boolean };
const suggestions = ["What programmes are available?", "How can I apply?", "Where are the campuses?"];

function MessageContent({ content }: { content: string }) {
  const markdown = content.replace(/&nbsp;/gi, " ").replace(/^\s*•\s*/gm, "- ");
  return (
    <div dir="auto" className="min-w-0 space-y-3 break-words text-start leading-relaxed [overflow-wrap:anywhere]">
      <ReactMarkdown components={{
        p: ({ children }) => <p className="my-2">{children}</p>,
        ul: ({ children }) => <ul className="my-2 list-disc space-y-1 ps-5">{children}</ul>,
        ol: ({ children, start }) => <ol start={start} className="my-2 list-decimal space-y-2 ps-5">{children}</ol>,
        li: ({ children }) => <li className="ps-1">{children}</li>,
        a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary">{children}</a>,
        h1: ({ children }) => <h3 className="font-semibold text-base">{children}</h3>,
        h2: ({ children }) => <h3 className="font-semibold text-base">{children}</h3>,
        h3: ({ children }) => <h3 className="font-semibold">{children}</h3>,
        pre: ({ children }) => <pre className="max-w-full overflow-x-auto rounded-lg bg-gray-100 p-3 text-xs">{children}</pre>,
        code: ({ children }) => <code className="font-mono text-xs">{children}</code>,
        hr: () => <hr className="border-gray-200" />,
        blockquote: ({ children }) => <blockquote className="border-s-2 border-primary/30 ps-3">{children}</blockquote>,
      }}>{markdown}</ReactMarkdown>
    </div>
  );
}

function AssistantMessage({ content, sources = [], reveal = false }: { content: string; sources?: Source[]; reveal?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [reaction, setReaction] = useState<"up" | "down" | null>(null);
  const [showSources, setShowSources] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(content); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { setCopied(false); }
  }
  return <div className="flex items-start gap-2">
    <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Bot size={16} /></div>
    <div className="min-w-0 flex-1">
      <div className="px-1 text-xs font-semibold text-gray-500">Jamia Assistant</div>
      <div className={`rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-sm text-gray-800 ${reveal ? "animate-chat-reveal" : ""}`}><MessageContent content={content} /></div>
      <div className="mt-1 flex items-center gap-1 text-gray-500">
        <button type="button" onClick={copy} title="Copy response" aria-label="Copy response" className="rounded-md p-2 hover:bg-gray-100">{copied ? <Check size={15} /> : <Copy size={15} />}</button>
        <button type="button" onClick={() => setReaction(reaction === "up" ? null : "up")} aria-label="Helpful" aria-pressed={reaction === "up"} className={`rounded-md p-2 hover:bg-gray-100 ${reaction === "up" ? "bg-primary/10 text-primary" : ""}`}><ThumbsUp size={15} /></button>
        <button type="button" onClick={() => setReaction(reaction === "down" ? null : "down")} aria-label="Not helpful" aria-pressed={reaction === "down"} className={`rounded-md p-2 hover:bg-gray-100 ${reaction === "down" ? "bg-gray-200 text-gray-900" : ""}`}><ThumbsDown size={15} /></button>
        {sources.length > 0 && <button type="button" onClick={() => setShowSources(value => !value)} aria-expanded={showSources} className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/5"><MessageCircle size={14} /> Sources <span className="text-[10px]">({sources.length})</span></button>}
      </div>
      {showSources && sources.length > 0 && <div className="mt-1 rounded-xl border border-gray-200 bg-gray-50 p-2 text-xs"><p className="mb-1 px-2 font-semibold text-gray-700">Official pages</p>{sources.map((source, index) => <a key={`${source.url}-${index}`} href={source.url} target="_blank" rel="noopener noreferrer" className="block break-words rounded-lg px-2 py-1.5 text-primary hover:bg-primary/5 hover:underline">{source.title} ↗</a>)}</div>}
    </div>
  </div>;
}

export default function PublicChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (open) endRef.current?.scrollIntoView({ block: "end" }); }, [messages, loading, open]);
  useEffect(() => { if (!open) return; const handler = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); }; window.addEventListener("keydown", handler); return () => window.removeEventListener("keydown", handler); }, [open]);

  async function send(value: string) {
    const content = value.trim();
    if (!content || loading) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next); setInput(""); setLoading(true);
    try {
      const response = await fetch("/api/chatbot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next }) });
      const data = await response.json();
      const answer = data.text || "I couldn't answer right now. Please try again or [contact Jamia](/contact).";
      setMessages(current => [...current, { role: "assistant", content: answer, sources: Array.isArray(data.sources) ? data.sources : [], reveal: true }]);
    } catch { setMessages(current => [...current, { role: "assistant", content: "Unable to connect right now. Please try again or [contact Jamia](/contact)." }]); }
    finally { setLoading(false); inputRef.current?.focus(); }
  }

  function submit(event: FormEvent) { event.preventDefault(); void send(input); }

  return <div className="fixed bottom-4 right-4 z-[60] flex max-w-[calc(100vw-2rem)] flex-col items-end gap-3">
    {open && <section className="flex h-[min(680px,calc(100dvh-6rem))] w-[420px] max-w-full flex-col overflow-hidden rounded-2xl  bg-white shadow-2xl" aria-label="Jamia public assistant">
      <header className="flex shrink-0 items-center gap-3 border-b border-white/10 bg-primary px-4 py-3 text-white"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15"><Bot size={21} /></div><div className="flex-1"><h2 className="text-sm font-semibold">Jamia Assistant</h2><p className="text-xs text-white/80">Ask about the institution</p></div><button onClick={() => setOpen(false)} aria-label="Close chatbot" className="rounded-full p-2 hover:bg-white/10"><X size={18}/></button></header>
      <div role="log" aria-label="Conversation" className="min-h-0 flex-1 space-y-5 overflow-x-hidden overflow-y-auto overscroll-contain bg-gray-100 p-3 sm:p-4">
        {messages.length === 0 && <div className="space-y-4 rounded-2xl bg-white p-4 text-sm text-gray-700"><p className="font-semibold text-gray-900">Welcome to Jamia!</p><p>Ask about programmes, campuses, admissions, or other information about the institution.</p><div className="space-y-2">{suggestions.map(question => <button key={question} onClick={() => void send(question)} className="block w-full rounded-lg border border-gray-200 px-3 py-2 text-start text-sm hover:border-primary/40 hover:bg-primary/5">{question}</button>)}</div></div>}
        {messages.map((message, index) => message.role === "assistant" ? <AssistantMessage key={index} content={message.content} sources={message.sources} reveal={message.reveal} /> : <div key={index} dir="auto" className="ms-auto max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm border border-emerald-200 bg-emerald-100 px-4 py-2.5 text-start text-sm leading-relaxed text-emerald-950">{message.content}</div>)}
        {loading && <div role="status" className="flex items-center gap-2 text-sm text-gray-500"><div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary"><Bot size={16}/></div><div className="flex items-center gap-1.5 rounded-full bg-white px-4 py-3">{[0, 1, 2].map(dot => <span key={dot} className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary/70 motion-reduce:animate-none" style={{ animationDelay: `${dot * 130}ms` }} />)}<span className="sr-only">Preparing a response</span></div></div>}
        <div ref={endRef} />
      </div>
      <div className="shrink-0 border-t border-gray-100 bg-white p-3"><form onSubmit={submit} className="flex items-end gap-2 rounded-2xl border border-gray-200 p-2 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10"><textarea ref={inputRef} value={input} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(input); } }} rows={2} maxLength={4000} dir="auto" placeholder="Ask a question…" className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1 text-sm outline-none" aria-label="Question"/><button type="submit" disabled={loading || !input.trim()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white disabled:opacity-40" aria-label="Send question"><ArrowUp size={19}/></button></form><p className="mt-2 text-center text-[11px] text-gray-500">AI responses may contain mistakes. Check the official sources.</p></div>
    </section>}
    <button onClick={() => setOpen(value => !value)} className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-xl" aria-expanded={open} aria-label={open ? "Close chatbot" : "Open chatbot"}>{open ? <X size={22}/> : <MessageCircle size={22}/>}</button>
  </div>;
}
