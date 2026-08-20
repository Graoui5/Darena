"use client";

import React, { useState, useRef, useEffect } from "react";
import { Search, Send, Circle, MoreVertical, Paperclip, Smile, Check, CheckCheck, MessageSquarePlus } from "lucide-react";
// ---- Mock data (stands in for Supabase profiles/conversations/messages) ----
const CURRENT_USER = { id: "u0", username: "you", avatar: "أ" };

const CONVERSATIONS = [
  {
    id: "c1",
    username: "سارة أحمد",
    avatar: "س",
    status: "online",
    lastMessage: "تمام، أشوفك بكرة الساعة 5",
    time: "10:42",
    unread: 2,
  },
  {
    id: "c2",
    username: "Yacine B.",
    avatar: "Y",
    status: "online",
    lastMessage: "Sent the PRD, check it out 👀",
    time: "09:15",
    unread: 0,
  },
  {
    id: "c3",
    username: "محمد الطاهر",
    avatar: "م",
    status: "offline",
    lastMessage: "بالتوفيق في المشروع 🚀",
    time: "أمس",
    unread: 0,
  },
  {
    id: "c4",
    username: "Imane K.",
    avatar: "I",
    status: "offline",
    lastMessage: "typing indicator شغالة زوين",
    time: "أمس",
    unread: 0,
  },
  {
    id: "c5",
    username: "Groupe ENSTA - PFE",
    avatar: "G",
    status: "online",
    lastMessage: "خالد: رفعت آخر نسخة",
    time: "الإثنين",
    unread: 5,
  },
];

const MESSAGES = {
  c1: [
    { id: 1, senderId: "c1", content: "أهلا، كيف رايح المشروع؟", time: "10:20", status: "read" },
    { id: 2, senderId: "u0", content: "لابأس، رحت نلحق الواجهة اليوم", time: "10:25", status: "read" },
    { id: 3, senderId: "c1", content: "زعما نقدر نشوفها بكري؟", time: "10:30", status: "read" },
    { id: 4, senderId: "u0", content: "أيه، رحت نبعثلك سكرين شوت", time: "10:33", status: "delivered" },
    { id: 5, senderId: "c1", content: "تمام، أشوفك بكرة الساعة 5", time: "10:42", status: "read" },
  ],
  c2: [
    { id: 1, senderId: "c2", content: "Hey! Check the PRD I sent", time: "09:10", status: "read" },
    { id: 2, senderId: "u0", content: "On it, building the chat UI now", time: "09:12", status: "read" },
    { id: 3, senderId: "c2", content: "Sent the PRD, check it out 👀", time: "09:15", status: "delivered" },
  ],
  c3: [
    { id: 1, senderId: "c3", content: "بالتوفيق في المشروع 🚀", time: "أمس", status: "read" },
  ],
  c4: [
    { id: 1, senderId: "c4", content: "typing indicator شغالة زوين", time: "أمس", status: "read" },
  ],
  c5: [
    { id: 1, senderId: "c5", content: "خالد: رفعت آخر نسخة", time: "الإثنين", status: "read" },
  ],
};

function Avatar({ letter, online, size = "w-10 h-10" }) {
  return (
    <div className="relative shrink-0">
      <div
        className={`${size} rounded-full flex items-center justify-center font-semibold text-white`}
        style={{
          background: "linear-gradient(135deg, #8b5cf6, #7c3aed)",
        }}
      >
        {letter}
      </div>
      {online && (
        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#0f172a]"
          style={{ background: "#22c55e" }} />
      )}
    </div>
  );
}

function Sidebar({ conversations, activeId, onSelect, query, setQuery }) {
  const filtered = conversations.filter((c) =>
    c.username.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      className="flex flex-col h-full w-full md:w-[340px] shrink-0 border-r"
      style={{ background: "#12112a", borderColor: "rgba(139,92,246,0.15)" }}
    >
      {/* Branding */}
      <div className="flex items-center justify-between px-5 py-4">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm"
            style={{ background: "linear-gradient(135deg, #8b5cf6, #4c1d95)" }}
          >
            D
          </div>
          <span className="text-white font-semibold text-lg tracking-tight">Darena</span>
        </div>
        <button
          className="w-8 h-8 rounded-full flex items-center justify-center text-violet-300 hover:text-white hover:bg-violet-500/20 transition-colors"
          title="New chat"
        >
          <MessageSquarePlus size={18} />
        </button>
      </div>

      {/* Search */}
      <div className="px-4 pb-3">
        <div className="flex items-center gap-2 rounded-xl px-3 py-2.5 bg-white/5 border border-white/5 focus-within:border-violet-500/50 transition-colors">
          <Search size={16} className="text-slate-400 shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations"
            className="bg-transparent outline-none text-sm text-slate-200 placeholder:text-slate-500 w-full"
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto px-2 space-y-1 pb-3">
        {filtered.map((c) => {
          const active = c.id === activeId;
          return (
            <button
              key={c.id}
              onClick={() => onSelect(c.id)}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors"
              style={{
                background: active
                  ? "linear-gradient(135deg, rgba(139,92,246,0.25), rgba(124,58,237,0.15))"
                  : "transparent",
                border: active ? "1px solid rgba(139,92,246,0.35)" : "1px solid transparent",
              }}
            >
              <Avatar letter={c.avatar} online={c.status === "online"} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-100 truncate">{c.username}</span>
                  <span className="text-[11px] text-slate-500 shrink-0">{c.time}</span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <span className="text-xs text-slate-400 truncate">{c.lastMessage}</span>
                  {c.unread > 0 && (
                    <span
                      className="shrink-0 text-[10px] font-semibold text-white rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center"
                      style={{ background: "linear-gradient(135deg, #8b5cf6, #7c3aed)" }}
                    >
                      {c.unread}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Current user badge */}
      <div className="px-4 py-3 border-t flex items-center gap-3" style={{ borderColor: "rgba(139,92,246,0.15)" }}>
        <Avatar letter={CURRENT_USER.avatar} online size="w-9 h-9" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-slate-100 truncate">أنت</div>
          <div className="text-[11px] text-emerald-400">Online</div>
        </div>
        <button className="text-slate-400 hover:text-white transition-colors">
          <MoreVertical size={18} />
        </button>
      </div>
    </div>
  );
}

function ChatWindow({ conversation, messages }) {
  const [draft, setDraft] = useState("");
  const [localMessages, setLocalMessages] = useState(messages);
  const bottomRef = useRef(null);

  useEffect(() => {
    setLocalMessages(messages);
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [localMessages]);

  const send = () => {
    if (!draft.trim()) return;
    setLocalMessages((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        senderId: "u0",
        content: draft.trim(),
        time: "الآن",
        status: "sent",
      },
    ]);
    setDraft("");
  };

  if (!conversation) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-500">
        اختر محادثة للبدء
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0" style={{ background: "#0f172a" }}>
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-3.5 border-b"
        style={{ borderColor: "rgba(139,92,246,0.15)", background: "rgba(30,27,75,0.4)" }}
      >
        <div className="flex items-center gap-3">
          <Avatar letter={conversation.avatar} online={conversation.status === "online"} />
          <div>
            <div className="text-sm font-semibold text-slate-100">{conversation.username}</div>
            <div className="text-xs text-slate-400 flex items-center gap-1">
              <Circle
                size={7}
                fill={conversation.status === "online" ? "#22c55e" : "#64748b"}
                stroke="none"
              />
              {conversation.status === "online" ? "متصل الآن" : "غير متصل"}
            </div>
          </div>
        </div>
        <button className="text-slate-400 hover:text-white transition-colors">
          <MoreVertical size={20} />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
        {localMessages.map((m) => {
          const mine = m.senderId === "u0";
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className="max-w-[75%] md:max-w-[60%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed"
                style={
                  mine
                    ? {
                        background: "linear-gradient(135deg, #8b5cf6, #6d28d9)",
                        color: "white",
                        borderBottomRightRadius: 4,
                      }
                    : {
                        background: "#1e1b4b",
                        color: "#e2e8f0",
                        borderBottomLeftRadius: 4,
                      }
                }
              >
                <div>{m.content}</div>
                <div
                  className={`flex items-center gap-1 mt-1 text-[10px] ${
                    mine ? "text-violet-200/80 justify-end" : "text-slate-400"
                  }`}
                >
                  {m.time}
                  {mine &&
                    (m.status === "read" ? (
                      <CheckCheck size={13} className="text-sky-300" />
                    ) : m.status === "delivered" ? (
                      <CheckCheck size={13} />
                    ) : (
                      <Check size={13} />
                    ))}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div
        className="px-4 py-3 border-t flex items-center gap-2"
        style={{ borderColor: "rgba(139,92,246,0.15)", background: "rgba(30,27,75,0.3)" }}
      >
        <button className="text-slate-400 hover:text-violet-300 transition-colors p-2">
          <Paperclip size={19} />
        </button>
        <div className="flex-1 flex items-center gap-2 rounded-xl px-3 py-2.5 bg-white/5 border border-white/5 focus-within:border-violet-500/50 transition-colors">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="اكتب رسالة..."
            className="bg-transparent outline-none text-sm text-slate-200 placeholder:text-slate-500 w-full"
          />
          <button className="text-slate-400 hover:text-violet-300 transition-colors shrink-0">
            <Smile size={18} />
          </button>
        </div>
        <button
          onClick={send}
          className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 transition-transform active:scale-95"
          style={{ background: "linear-gradient(135deg, #8b5cf6, #7c3aed)" }}
        >
          <Send size={17} />
        </button>
      </div>
    </div>
  );
}

export default function DarenaApp() {
  const [activeId, setActiveId] = useState("c1");
  const [query, setQuery] = useState("");
  const [showSidebarMobile, setShowSidebarMobile] = useState(true);

  const activeConversation = CONVERSATIONS.find((c) => c.id === activeId);

  return (
    <div
      className="w-full h-[640px] flex rounded-2xl overflow-hidden shadow-2xl"
      style={{ background: "#0f172a", fontFamily: "system-ui, -apple-system, sans-serif" }}
      dir="rtl"
    >
      <div className={`${showSidebarMobile ? "flex" : "hidden"} md:flex w-full md:w-auto`}>
        <Sidebar
          conversations={CONVERSATIONS}
          activeId={activeId}
          onSelect={(id) => {
            setActiveId(id);
            setShowSidebarMobile(false);
          }}
          query={query}
          setQuery={setQuery}
        />
      </div>
      <div className={`${showSidebarMobile ? "hidden" : "flex"} md:flex flex-1 min-w-0`}>
        <ChatWindow conversation={activeConversation} messages={MESSAGES[activeId] || []} />
      </div>
    </div>
  );
}