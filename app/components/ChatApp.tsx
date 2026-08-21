"use client";

import React, { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { Send, LogOut, User, MessageSquare, ArrowRight, Image as ImageIcon, Mic, Square, Play, Pause } from "lucide-react";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function ChatApp({ user }: { user?: any }) {
  const [usersList, setUsersList] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  // حالة التسجيل الصوتي
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const audioNotificationRef = useRef<HTMLAudioElement | null>(null);

  const myEmail = user?.email?.split("@")[0] || "أنت";

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // إعداد صوت التنبيه
  useEffect(() => {
    // صوت تنبيه ناعم بتنسيق base64 لتجنب أي مشاكل في الروابط الخارجية
    audioNotificationRef.current = new Audio(
      "https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3"
    );
  }, []);

  // التعامل مع زر الرجوع في الهواتف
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
    window.history.pushState({ chatOpen: true }, "");
  };

  const handleBackToList = () => {
    if (window.history.state?.chatOpen) {
      window.history.back();
    } else {
      setSelectedUser(null);
    }
  };

  // 1. جلب المستخدمين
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

  // 2. جلب الرسائل والاستماع المباشر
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

    // الاشتراك في الرسائل المباشرة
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

            // تشغيل صوت التنبيه إذا كانت الرسالة القادمة من الطرف الآخر
            if (newMsg.sender_id !== user?.id) {
              audioNotificationRef.current?.play().catch(() => {});
            }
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

  // إرسال رسالة نصية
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
        media_type: "text",
      },
    ]);
  };

  // رفع وإرسال صورة
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedUser) return;

    try {
      setIsUploading(true);
      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `images/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("chat-attachments")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("chat-attachments")
        .getPublicUrl(filePath);

      await supabase.from("messages").insert([
        {
          content: "صورة",
          sender_id: user?.id,
          receiver_id: selectedUser.id,
          sender_email: user?.email,
          media_url: publicUrlData.publicUrl,
          media_type: "image",
        },
      ]);
    } catch (error) {
      console.error("خطأ في رفع الصورة:", error);
      alert("تعذر رفع الصورة، تأكد من إنشاء Storage Bucket باسم chat-attachments");
    } finally {
      setIsUploading(false);
    }
  };

  // بدء التسجيل الصوتي
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        const audioBlob = new Blob(chunks, { type: "audio/webm" });
        await uploadAudio(audioBlob);
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (err) {
      alert("الرجاء السماح بالوصول إلى المايكروفون لتسجيل الصوت.");
    }
  };

  // إيقاف التسجيل الصوتي
  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
      mediaRecorder.stream.getTracks().forEach((track) => track.stop());
    }
  };

// رفع وإرسال الملف الصوتي مع تحديد نوع المحتوى بشكل صريح
  const uploadAudio = async (audioBlob: Blob) => {
    if (!selectedUser) return;
    try {
      setIsUploading(true);
      const fileName = `audio_${Date.now()}.mp3`;
      const filePath = `audios/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("chat-attachments")
        .upload(filePath, audioBlob, {
          contentType: "audio/mp3",
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("chat-attachments")
        .getPublicUrl(filePath);

      await supabase.from("messages").insert([
        {
          content: "رسالة صوتية",
          sender_id: user?.id,
          receiver_id: selectedUser.id,
          sender_email: user?.email,
          media_url: publicUrlData.publicUrl,
          media_type: "audio",
        },
      ]);
    } catch (error) {
      console.error("خطأ في رفع التسجيل:", error);
      alert("تعذر إرسال التسجيل الصوتي.");
    } finally {
      setIsUploading(false);
    }
  }; finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex h-screen bg-[#0f0c1b] text-white overflow-hidden">
      {/* 1. قائمة المحادثات */}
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

      {/* 2. منطقة الشات */}
      <div
        className={`flex-1 flex flex-col justify-between bg-[#0f0c1b] w-full transition-all ${
          !selectedUser ? "hidden md:flex" : "flex"
        }`}
      >
        {selectedUser ? (
          <>
            {/* الهيدر العلوي */}
            <div className="p-3 border-b border-[#2d224d] bg-[#18132a] flex items-center justify-between">
              <div className="flex items-center gap-3">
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
                        {/* عرض الصور */}
                        {msg.media_type === "image" && (
                          <img
                            src={msg.media_url}
                            alt="مرفق صورة"
                            className="rounded-lg max-h-60 w-full object-cover mb-1 cursor-pointer hover:opacity-90"
                            onClick={() => window.open(msg.media_url, "_blank")}
                          />
                        )}

{/* عرض التسجيلات الصوتية بشكل منسق وواضح */}
{msg.media_type === "audio" && (
  <div className="w-full min-w-[200px] sm:min-w-[240px] py-1">
    <audio controls controlsList="nodownload" className="w-full h-10 rounded-lg">
      <source src={msg.media_url} type="audio/mp3" />
      <source src={msg.media_url} type="audio/webm" />
      <source src={msg.media_url} type="audio/ogg" />
      متصفحك لا يدعم تشغيل المقاطع الصوتية.
    </audio>
  </div>
)}

                        {/* عرض النصوص العادية */}
                        {(!msg.media_type || msg.media_type === "text") && msg.content}
                      </div>
                    </div>
                  );
                })
              )}
              {isUploading && (
                <div className="flex justify-center my-2">
                  <span className="text-xs text-[#a855f7] animate-pulse">جاري رفع الملف...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* صندوق كتابة / إرسال الوسائط */}
            <form onSubmit={handleSendMessage} className="p-3 bg-[#18132a] border-t border-[#2d224d] flex items-center gap-2">
              {/* رفع صورة */}
              <label className="cursor-pointer p-2 rounded-xl bg-[#0f0c1b] border border-[#2d224d] text-gray-300 hover:text-[#a855f7] hover:border-[#a855f7] transition">
                <ImageIcon size={20} />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                  disabled={isUploading}
                />
              </label>

              {/* التسجيل الصوتي */}
              {isRecording ? (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="p-2 rounded-xl bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse flex items-center gap-1.5 px-3"
                >
                  <Square size={18} />
                  <span className="text-xs">إيقاف وإرسال</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startRecording}
                  className="p-2 rounded-xl bg-[#0f0c1b] border border-[#2d224d] text-gray-300 hover:text-[#a855f7] hover:border-[#a855f7] transition"
                  title="تسجيل صوتي"
                  disabled={isUploading}
                >
                  <Mic size={20} />
                </button>
              )}

              {/* مدخل النص */}
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={`ارسل رسالة لـ ${selectedUser.username}...`}
                className="flex-1 bg-[#0f0c1b] border border-[#2d224d] px-4 py-2.5 rounded-xl text-sm focus:outline-none text-white focus:border-[#a855f7]"
                disabled={isUploading}
              />

              <button
                type="submit"
                className="bg-[#a855f7] hover:bg-[#9333ea] p-2.5 rounded-xl text-white transition flex items-center justify-center"
                disabled={isUploading}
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