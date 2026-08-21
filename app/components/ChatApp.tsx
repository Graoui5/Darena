"use client";

import React, { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { Send, LogOut } from "lucide-react";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function ChatApp({ user }: { user?: any }) {
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const username = user?.email?.split("@")[0] || "المستخدم";

  // التمرير التلقائي لأسفل عند وصول رسالة جديدة
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    // 1. جلب الرسائل القديمة عند فتح التطبيق
    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: true });

      if (!error && data) setMessages(data);
      scrollToBottom();
    };

    fetchMessages();

    // 2. الاستماع للرسائل الجديدة في الوقت الفعلي
    const channel = supabase
      .channel("realtime-messages")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          setMessages((prev) => [...prev, payload.new]);
          scrollToBottom();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // إرسال رسالة جديدة
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const text = newMessage;
    setNewMessage("");

    await supabase.from("messages").insert([
      {
        content: text,
        user_id: user?.id,
        user_email: user?.email,
      },
    ]);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="flex h-screen bg-[#0f0c1b] text-white">
      {/* القائمة الجانبية */}
      <div className="w-80 border-r border-[#2d224d] flex flex-col p-4 bg-[#18132a] justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#a855f7] mb-4">Darena Chat</h1>
          <div className="bg-[#0f0c1b] p-3 rounded-xl mb-4 text-sm text-gray-300 border border-[#2d224d]">
            أهلاً بك، <span className="font-semibold text-white">{username}</span>
          </div>
          <p className="text-xs text-gray-400 mb-2">الغرفة العامة (Public Room)</p>
          <div className="bg-[#2d224d]/40 p-2.5 rounded-lg text-sm text-[#a855f7] font-medium">
            # المحادثة الرئيسية
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 p-2.5 rounded-xl border border-red-500/30 text-sm transition"
        >
          <LogOut size={16} /> تسجيل الخروج
        </button>
      </div>

      {/* منطقة الشات الرئيسية */}
      <div className="flex-1 flex flex-col justify-between p-4 bg-[#0f0c1b]">
        {/* الهيدر */}
        <div className="border-b border-[#2d224d] pb-3 flex justify-between items-center">
          <span className="font-semibold text-[#a855f7]">المحادثة الجماعية الحية</span>
          <span className="text-xs text-green-400 flex items-center gap-1">
            <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span> متصل
          </span>
        </div>

        {/* قائمة الرسائل */}
        <div className="flex-1 overflow-y-auto my-4 space-y-3 px-2">
          {messages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-gray-500 text-sm">
              لا توجد رسائل بعد.. كن أول من يرسل!
            </div>
          ) : (
            messages.map((msg) => {
              const isMe = msg.user_id === user?.id;
              const senderName = msg.user_email?.split("@")[0] || "مجهول";

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                >
                  <span className="text-[10px] text-gray-400 mb-1 px-1">
                    {isMe ? "أنت" : senderName}
                  </span>
                  <div
                    className={`max-w-md px-4 py-2.5 rounded-2xl text-sm break-words ${
                      isMe
                        ? "bg-[#a855f7] text-white rounded-br-none shadow-lg"
                        : "bg-[#18132a] text-gray-200 border border-[#2d224d] rounded-bl-none"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* إدخال الرسالة */}
        <form onSubmit={handleSendMessage} className="flex gap-2 bg-[#18132a] p-2 rounded-xl border border-[#2d224d]">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="اكتب رسالتك..."
            className="flex-1 bg-transparent px-3 text-sm focus:outline-none text-white"
          />
          <button
            type="submit"
            className="bg-[#a855f7] hover:bg-[#9333ea] p-2.5 rounded-lg text-white transition"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}