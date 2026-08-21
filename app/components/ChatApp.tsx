"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Send,
  LogOut,
  Image as ImageIcon,
  Mic,
  Square,
  User as UserIcon,
  ArrowRight,
} from "lucide-react";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

interface UserProfile {
  id: string;
  email: string;
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  sender_email: string;
  content: string;
  created_at: string;
  media_url?: string;
  media_type?: string;
}

export default function ChatApp({ user }: { user?: any }) {
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchUsers();
  }, [user]);

  useEffect(() => {
    if (!selectedUser || !user) return;

    fetchMessages();

    const channel = supabase
      .channel("chat-room")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const newMsg = payload.new as Message;
          if (
            (newMsg.sender_id === user.id && newMsg.receiver_id === selectedUser.id) ||
            (newMsg.sender_id === selectedUser.id && newMsg.receiver_id === user.id)
          ) {
            setMessages((prev) => [...prev, newMsg]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedUser, user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const fetchUsers = async () => {
    const { data } = await supabase.from("messages").select("sender_id, receiver_id, sender_email");
    if (data) {
      const map = new Map<string, string>();
      data.forEach((m) => {
        if (m.sender_id !== user?.id) map.set(m.sender_id, m.sender_email);
        if (m.receiver_id !== user?.id) map.set(m.receiver_id, "مستخدم");
      });
      const list: UserProfile[] = Array.from(map.entries()).map(([id, email]) => ({ id, email }));
      setUsersList(list);
    }
  };

  const fetchMessages = async () => {
    if (!selectedUser || !user) return;
    const { data } = await supabase
      .from("messages")
      .select("*")
      .or(
        `and(sender_id.eq.${user.id},receiver_id.eq.${selectedUser.id}),and(sender_id.eq.${selectedUser.id},receiver_id.eq.${user.id})`
      )
      .order("created_at", { ascending: true });

    if (data) setMessages(data);
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newMessage.trim() || !selectedUser) return;

    const text = newMessage;
    setNewMessage("");

    const { error } = await supabase.from("messages").insert([
      {
        content: text,
        sender_id: user?.id,
        receiver_id: selectedUser.id,
        sender_email: user?.email,
        media_type: "text",
      },
    ]);

    if (error) {
      console.error("خطأ الإرسال:", error);
      alert("حدث خطأ أثناء إرسال الرسالة");
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedUser) return;

    try {
      setIsUploading(true);
      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}.${fileExt}`;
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
          content: "صورة مرفقة",
          sender_id: user?.id,
          receiver_id: selectedUser.id,
          sender_email: user?.email,
          media_url: publicUrlData.publicUrl,
          media_type: "image",
        },
      ]);
    } catch (error) {
      console.error("خطأ في رفع الصورة:", error);
      alert("تعذر رفع الصورة.");
    } finally {
      setIsUploading(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/mp3" });
        await uploadAudio(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      alert("يرجى السماح بالوصول للمايكروفون للتسجيل.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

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
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="flex h-screen bg-[#0f0c1b] text-white overflow-hidden">
      {/* القائمة الجانبية (تختفي في الهاتف إذا اختيرت محادثة) */}
      <div
        className={`${
          selectedUser ? "hidden md:flex" : "flex"
        } w-full md:w-1/4 bg-[#140f26] border-r border-[#2d224d] flex-col justify-between p-4 h-full`}
      >
        <div>
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-xl font-bold text-[#a855f7]">Darena Chat</h1>
            <span className="text-xs bg-[#2d224d] px-2 py-1 rounded text-gray-300">
              {user?.email?.split("@")[0]}
            </span>
          </div>

          <h2 className="text-xs font-semibold text-gray-400 mb-3">المحادثات المتاحة:</h2>

          <div className="space-y-2">
            {usersList.map((u) => (
              <button
                key={u.id}
                onClick={() => setSelectedUser(u)}
                className={`w-full flex items-center space-x-3 space-x-reverse p-3 rounded-xl transition cursor-pointer ${
                  selectedUser?.id === u.id
                    ? "bg-[#a855f7] text-white"
                    : "bg-[#1d1636] hover:bg-[#281e4a] text-gray-300"
                }`}
              >
                <div className="w-9 h-9 rounded-full bg-[#2d224d] flex items-center justify-center shrink-0">
                  <UserIcon size={18} />
                </div>
                <div className="text-right overflow-hidden">
                  <p className="font-medium text-sm truncate">{u.email.split("@")[0]}</p>
                  <p className="text-[10px] opacity-70">انقر لبدء المحادثة</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleSignOut}
          className="flex items-center justify-center space-x-2 space-x-reverse w-full p-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl transition text-sm font-medium mt-4"
        >
          <LogOut size={16} />
          <span>تسجيل الخروج</span>
        </button>
      </div>

      {/* منطقة المحادثة (تأخذ الشاشة كاملة في الهاتف عند اختيار محادثة) */}
      <div
        className={`${
          !selectedUser ? "hidden md:flex" : "flex"
        } w-full md:w-3/4 flex-col h-full bg-[#0b0814]`}
      >
        {selectedUser ? (
          <>
            {/* الهيدر مع زر العودة للهاتف */}
            <div className="p-4 bg-[#140f26] border-b border-[#2d224d] flex items-center space-x-3 space-x-reverse">
              <button
                onClick={() => setSelectedUser(null)}
                className="md:hidden p-1.5 hover:bg-[#2d224d] rounded-lg transition text-gray-300"
              >
                <ArrowRight size={20} />
              </button>
              <div className="w-8 h-8 rounded-full bg-[#a855f7] flex items-center justify-center text-sm font-bold shrink-0">
                {selectedUser.email[0].toUpperCase()}
              </div>
              <div className="overflow-hidden">
                <h3 className="font-semibold text-sm truncate">{selectedUser.email.split("@")[0]}</h3>
                <span className="text-[10px] text-green-400">متصل ●</span>
              </div>
            </div>

            {/* عرض الرسائل */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((msg) => {
                const isMe = msg.sender_id === user?.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[70%] p-3 rounded-2xl text-sm ${
                        isMe
                          ? "bg-[#a855f7] text-white rounded-br-none"
                          : "bg-[#1d1636] text-gray-200 rounded-bl-none"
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

                      {/* عرض التسجيلات الصوتية */}
                      {msg.media_type === "audio" && (
                        <div className="w-full min-w-[180px] sm:min-w-[240px] py-1">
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
              })}

              {isUploading && (
                <div className="flex justify-center my-2">
                  <span className="text-xs text-[#a855f7] animate-pulse">جاري رفع الملف...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* صندوق الإرسال */}
            <form onSubmit={handleSendMessage} className="p-3 bg-[#18132a] border-t border-[#2d224d] flex items-center space-x-2 space-x-reverse">
              <label className="p-2 hover:bg-[#281e4a] rounded-xl text-gray-400 hover:text-white transition cursor-pointer">
                <ImageIcon size={20} />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                  disabled={isUploading}
                />
              </label>

              <button
                type="button"
                onClick={isRecording ? stopRecording : startRecording}
                className={`p-2 rounded-xl transition cursor-pointer ${
                  isRecording
                    ? "bg-red-500 text-white animate-pulse"
                    : "hover:bg-[#281e4a] text-gray-400 hover:text-white"
                }`}
              >
                {isRecording ? <Square size={20} /> : <Mic size={20} />}
              </button>

              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={`ارسل رسالة...`}
                className="flex-1 bg-[#0b0814] text-white text-sm px-3 sm:px-4 py-2.5 rounded-xl outline-none border border-[#2d224d] focus:border-[#a855f7] transition min-w-0"
              />

              <button
                type="submit"
                className="bg-[#a855f7] hover:bg-[#9333ea] p-2.5 rounded-xl text-white transition flex items-center justify-center cursor-pointer shrink-0"
                disabled={isUploading}
              >
                <Send size={18} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
            اختر محادثة لبدء الدردشة
          </div>
        )}
      </div>
    </div>
  );
}