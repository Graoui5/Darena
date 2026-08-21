"use client";

import React, { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { Send, LogOut, User, MessageSquare, ArrowRight, ArrowLeft } from "lucide-react";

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

  // التعامل مع زر الرجوع الخاص بالنظام (Android/Browser Back Button)
  useEffect(() => {
    const handlePopState = () => {
      if (selectedUser) {
        setSelectedUser(null);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [selectedUser]);

  const handleSelectUser = (u: any) => {
    setSelectedUser(u);
    // إضافة خطوة لتدعيم زر الرجوع في الهواتف
    window.history.pushState({ chatOpen: true }, "");
  };

  const handleBackToList = () => {
    if (window.history.state?.chatOpen) {
      window.history.back();
    } else {
      setSelectedUser(null);
    }
  };

  // 1. جلب قائمة المستخدمين
  useEffect(() => {
    const fetchUsers = async () => {
      const { data } = await supabase.from("profiles").select("*");
      if (data) {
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

    // الاستماع المباشر للرسائل الجديدة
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

  // إرسال رسالة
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
    <div className="flex h-screen bg-[#0f0c1b] text-white overflow-hidden">
      {/* 1. قائمة المستخدمين (تظهر ملء الشاشة على الهاتف إذا لم تكن المحادثة مفتوحة، وجانبية على الحاسوب) */}
      <div
        className={`w-full md:w-80 md:min-w-[320px] border-r border-[#2d224d] flex flex-col p-4 bg-[#18132a] justify-between transition-all ${
          selectedUser ? "hidden md:flex" : "flex"
        }`}
      >
        <div>
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold text-[#a855f7]">Darena Chat</h1>
            <span className="text-xs bg-[#2d224d] text-gray-300 px-2 py-1 rounded-md">
              {myEmail}
            </span>
          </div>

          <p className="text-xs text-gray-400 mb-3 px-1">المحادثات المتاحة:</p>
          <div className="space-y-1.5 overflow-y-auto max-h-[72vh]">
            {usersList.length === 0 ? (
              <p className="text-xs text-gray-500 p-2 text-center">لا يوجد مستخدمون آخرون بعد..</p>
            ) : (
              usersList.map((u) => (
                <button
                  key={u.id}
                  onClick={() => handleSelectUser(u)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl text-sm transition ${
                    selectedUser?.id === u.id
                      ? "bg-[#a855f7] text-white font-medium"
                      : "bg-[#0f0c1b]/60 hover:bg-[#2d224d] text-gray-200"
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-[#2d224d] flex items-center justify-center text-sm font-semibold text-[#a855f7]">
                    {u.username ? u.username[0].toUpperCase() : <User size={18} />}
                  </div>
                  <div className="flex flex-col items-start overflow-hidden">
                    <span className="font-medium truncate w-full text-right">{u.username || "مستخدم"}</span>
                    <span className="text-[11px] text-gray-400">انقر لبدء المحادثة</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <button
          onClick={() => supabase.auth.signOut()}
          className="flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 p-2.5 rounded-xl border border-red-500/30 text-sm mt-2 transition"
        >
          <LogOut size={16} /> تسجيل الخروج
        </button>
      </div>

      {/* 2. منطقة الشات (تظهر ملء الشاشة على الهاتف فقط عند فتح محادثة، وتظهر بجانب القائمة على الحاسوب) */}
      <div
        className={`flex-1 flex flex-col justify-between bg-[#0f0c1b] w-full transition-all ${
          !selectedUser ? "hidden md:flex" : "flex"
        }`}
      >
        {selectedUser ? (
          <>
            {/* الهيدر العلوي لساحة الشات */}
            <div className="p-3 border-b border-[#2d224d] bg-[#18132a] flex items-center justify-between">
              <div className="flex items-center gap-3">
                {/* زر الرجوع لقائمة الرسائل */}
                <button
                  onClick={handleBackToList}
                  className="p-1.5 rounded-lg bg-[#2d224d]/60 hover:bg-[#2d224d] text-gray-300 transition"
                  title="رجوع للقائمة"
                >
                  <ArrowRight size={20} className="rtl:rotate-0 ltr:rotate-180" />
                </button>

                <div className="w-9 h-9 rounded-full bg-[#2d224d] flex items-center justify-center text-sm font-bold text-[#a855f7]">
                  {selectedUser.username ? selectedUser.username[0].toUpperCase() : "U"}
                </div>

                <div className="flex flex-col">
                  <span className="font-semibold text-sm text-white">{selectedUser.username}</span>
                  <span className="text-[10px] text-green-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></span> متصل
                  </span>
                </div>
              </div>
            </div>

            {/* قائمة الرسائل */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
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
                        className={`max-w-[85%] md:max-w-md px-4 py-2.5 rounded-2xl text-sm break-words ${
                          isMe
                            ? "bg-[#a855f7] text-white rounded-br-none shadow-md"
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

            {/* صندوق كتابة الرسالة */}
            <form onSubmit={handleSendMessage} className="p-3 bg-[#18132a] border-t border-[#2d224d] flex gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={`ارسل رسالة لـ ${selectedUser.username}...`}
                className="flex-1 bg-[#0f0c1b] border border-[#2d224d] px-4 py-2.5 rounded-xl text-sm focus:outline-none text-white focus:border-[#a855f7]"
              />
              <button
                type="submit"
                className="bg-[#a855f7] hover:bg-[#9333ea] p-2.5 rounded-xl text-white transition flex items-center justify-center"
              >
                <Send size={18} />
              </button>
            </form>
          </>
        ) : (
          <div className="hidden md:flex flex-1 flex-col items-center justify-center text-gray-500 gap-3">
            <MessageSquare size={52} className="text-[#a855f7]/40" />
            <p className="text-sm">اختر مستخدماً من القائمة الجانبية لبدء المحادثة</p>
          </div>
        )}
      </div>
    </div>
  );
}