"use client";

import React, { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { Send, LogOut, User, MessageSquare } from "lucide-react";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function ChatApp({ user }: { user?: any }) {
  const [usersList, setUsersList] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const myEmail = user?.email?.split("@")[0] || "أنت";

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // 1. جلب قائمة المستخدمين المسجلين في التطبيق
  useEffect(() => {
    const fetchUsers = async () => {
      const { data } = await supabase.from("profiles").select("*");
      if (data) {
        // تصفية المستخدم الحقيقي من القائمة
        const otherUsers = data.filter((u) => u.id !== user?.id);
        setUsersList(otherUsers);
      }
    };
    fetchUsers();
  }, [user]);

  // 2. جلب الرسائل الخاصة بينك وبين الشخص المحدد
  useEffect(() => {
    if (!selectedUser) return;

    const fetchPrivateMessages = async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .or(`and(sender_id.eq.${user?.id},receiver_id.eq.${selectedUser.id}),and(sender_id.eq.${selectedUser.id},receiver_id.eq.${user?.id})`)
        .order("created_at", { ascending: true });

      if (data) setMessages(data);
      scrollToBottom();
    };

    fetchPrivateMessages();

    // الاستماع للرسائل الخاصة الجديدة
    const channel = supabase
      .channel(`private-chat-${selectedUser.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const newMsg = payload.new;
          if (
            (newMsg.sender_id === user?.id && newMsg.receiver_id === selectedUser.id) ||
            (newMsg.sender_id === selectedUser.id && newMsg.receiver_id === user?.id)
          ) {
            setMessages((prev) => [...prev, newMsg]);
            scrollToBottom();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedUser, user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // إرسال رسالة خاصة
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedUser) return;

    const text = newMessage;
    setNewMessage("");

    await supabase.from("messages").insert([
      {
        content: text,
        sender_id: user?.id,
        receiver_id: selectedUser.id,
        sender_email: user?.email,
      },
    ]);
  };

  return (
    <div className="flex h-screen bg-[#0f0c1b] text-white">
      {/* قائمة المستخدمين */}
      <div className="w-80 border-r border-[#2d224d] flex flex-col p-4 bg-[#18132a] justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#a855f7] mb-4">Darena Chat</h1>
          <div className="bg-[#0f0c1b] p-3 rounded-xl mb-4 text-sm text-gray-300 border border-[#2d224d]">
            حسابك: <span className="font-semibold text-white">{myEmail}</span>
          </div>

          <p className="text-xs text-gray-400 mb-2">اختر شخصاً للمحادثة:</p>
          <div className="space-y-1 overflow-y-auto max-h-[60vh]">
            {usersList.length === 0 ? (
              <p className="text-xs text-gray-500 p-2">لا يوجد مستخدمون آخرون بعد..</p>
            ) : (
              usersList.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setSelectedUser(u)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl text-sm transition ${
                    selectedUser?.id === u.id
                      ? "bg-[#a855f7] text-white font-medium"
                      : "bg-[#0f0c1b]/50 hover:bg-[#2d224d] text-gray-300"
                  }`}
                >
                  <div className="w-8 h-8 rounded-full bg-[#2d224d] flex items-center justify-center text-xs">
                    <User size={16} />
                  </div>
                  <span>{u.username || "مستخدم"}</span>
                </button>
              ))
            )}
          </div>
        </div>

        <button
          onClick={() => supabase.auth.signOut()}
          className="flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 p-2.5 rounded-xl border border-red-500/30 text-sm"
        >
          <LogOut size={16} /> تسجيل الخروج
        </button>
      </div>

      {/* منطقة الشات الخاصة */}
      <div className="flex-1 flex flex-col justify-between p-4 bg-[#0f0c1b]">
        {selectedUser ? (
          <>
            {/* الهيدر */}
            <div className="border-b border-[#2d224d] pb-3 flex justify-between items-center">
              <span className="font-semibold text-[#a855f7]">
                محادثة خاصة مع: {selectedUser.username}
              </span>
              <span className="text-xs text-green-400 flex items-center gap-1">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span> متصل
              </span>
            </div>

            {/* الرسائل */}
            <div className="flex-1 overflow-y-auto my-4 space-y-3 px-2">
              {messages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-gray-500 text-sm">
                  لا توجد رسائل بينكما بعد.. ابدأ بالسلام!
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.sender_id === user?.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                    >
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

            {/* صندوق الكتابة */}
            <form onSubmit={handleSendMessage} className="flex gap-2 bg-[#18132a] p-2 rounded-xl border border-[#2d224d]">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={`ارسل رسالة لـ ${selectedUser.username}...`}
                className="flex-1 bg-transparent px-3 text-sm focus:outline-none text-white"
              />
              <button
                type="submit"
                className="bg-[#a855f7] hover:bg-[#9333ea] p-2.5 rounded-lg text-white transition"
              >
                <Send size={18} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500 gap-3">
            <MessageSquare size={48} className="text-[#a855f7]/50" />
            <p className="text-sm">اختر مستخدماً من القائمة الجانبية لبدء المحادثة الخاصة</p>
          </div>
        )}
      </div>
    </div>
  );
}