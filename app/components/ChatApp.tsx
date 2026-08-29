"use client";

import { useEffect, useState, useRef } from "react";
import { supabase } from "../lib/supabaseClient";
import { User } from "@supabase/supabase-js";

interface UserProfile {
  id: string;
  username?: string;
  avatar_url?: string;
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  sender_email?: string;
  content: string;
  created_at: string;
  media_url?: string;
  media_type?: string;
}

export default function ChatApp({ user }: { user: User }) {
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // جلب جميع المستخدمين الافتراضيين (بدون طلب عمود email)
  const fetchUsers = async () => {
    const { data: profilesData, error } = await supabase
      .from("profiles")
      .select("id, username, avatar_url");

    if (error) {
      console.error("خطأ في جلب البيانات:", error);
      return;
    }

    if (profilesData) {
      const filtered = profilesData
        .filter((p: UserProfile) => p.id !== user?.id)
        .map((p: UserProfile) => ({
          id: p.id,
          username: p.username || "مستخدم",
          avatar_url: p.avatar_url,
        }));
      setUsersList(filtered);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [user]);

  // دالة البحث المباشر عن طريق الـ username
  const handleSearchUsers = async (query: string) => {
    setSearchQuery(query);

    if (!query.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);

    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, avatar_url")
      .ilike("username", `%${query}%`)
      .limit(10);

    if (!error && data) {
      const filtered = data.filter((u: UserProfile) => u.id !== user?.id);
      setSearchResults(filtered);
    } else {
      console.error("خطأ في البحث:", error);
      setSearchResults([]);
    }

    setIsSearching(false);
  };

  const fetchMessages = async () => {
    if (!selectedUser || !user) return;
    const { data } = await supabase
      .from("messages")
      .select("*")
      .or(
        "and(sender_id.eq." +
          user.id +
          ",receiver_id.eq." +
          selectedUser.id +
          "),and(sender_id.eq." +
          selectedUser.id +
          ",receiver_id.eq." +
          user.id +
          ")"
      )
      .order("created_at", { ascending: true });

    if (data) setMessages(data);
  };

  useEffect(() => {
    if (!selectedUser || !user) return;
    fetchMessages();

    const channel = supabase
      .channel("chat-room")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload: { new: Message }) => {
          const newMsg = payload.new;
          if (
            (newMsg.sender_id === user.id &&
              newMsg.receiver_id === selectedUser.id) ||
            (newMsg.sender_id === selectedUser.id &&
              newMsg.receiver_id === user.id)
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

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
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

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedUser) return;

    try {
      setIsUploading(true);
      const fileExt = file.name.split(".").pop();
      const fileName = Date.now() + "." + fileExt;
      const filePath = "images/" + fileName;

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
      console.error(error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  // أخذ نتائج البحث المباشر إذا وُجد نص بحث، أو العرض من القائمة العادية
  const displayedUsers = searchQuery.trim() !== "" ? searchResults : usersList;

  return (
    <div className="flex h-screen bg-[#F4F6F0] text-[#2C3E2E] font-sans antialiased overflow-hidden dir-rtl">
      {/* القائمة الجانبية للشخصية */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-sm transition-opacity"
            onClick={() => setIsMenuOpen(false)}
          />
          <div className="relative w-80 max-w-[80vw] bg-[#FAFBF7] h-full shadow-2xl flex flex-col z-10 p-6 border-l border-[#E2E8D8]">
            <div className="pb-6 border-b border-[#E2E8D8] mb-4">
              <div className="w-16 h-16 rounded-full bg-[#6B8E62] text-white text-2xl font-bold flex items-center justify-center mb-3 shadow-md">
                {user?.email?.[0].toUpperCase()}
              </div>
              <p className="font-bold text-lg text-[#2C3E2E] truncate">
                {user?.email}
              </p>
              <span className="text-xs text-[#6B8E62] font-semibold">
                نشط الآن
              </span>
            </div>

            <div className="flex-1 space-y-2">
              <button
                onClick={() => setIsMenuOpen(false)}
                className="w-full flex items-center gap-4 px-4 py-3 rounded-xl hover:bg-[#EAEFE2] transition text-[#2C3E2E] text-sm font-medium"
              >
                <svg
                  className="w-5 h-5 text-[#6B8E62]"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
                الملف الشخصي
              </button>
            </div>

            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-4 px-4 py-3 rounded-xl hover:bg-red-50 text-red-600 transition text-sm font-medium mt-auto border-t border-[#E2E8D8] pt-4"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
              تسجيل الخروج
            </button>
          </div>
        </div>
      )}

      {/* قائمة المحادثات والبحث */}
      <div
        className={
          (selectedUser ? "hidden md:flex" : "flex") +
          " w-full md:w-80 lg:w-96 flex-col bg-[#FAFBF7] border-l border-[#E2E8D8] h-full"
        }
      >
        <div className="p-4 border-b border-[#E2E8D8] flex items-center gap-3 bg-[#FAFBF7]">
          <button
            onClick={() => setIsMenuOpen(true)}
            className="p-2 rounded-xl hover:bg-[#EAEFE2] text-[#4A634C] transition"
            title="القائمة"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>

          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="search a username..."
              value={searchQuery}
              onChange={(e) => handleSearchUsers(e.target.value)}
              className="w-full pl-4 pr-9 py-2 bg-[#EAEFE2] text-[#2C3E2E] placeholder-[#7E9680] text-sm rounded-full focus:outline-none focus:ring-2 focus:ring-[#6B8E62] transition"
            />
            <svg
              className="w-4 h-4 text-[#7E9680] absolute right-3 top-1/2 -translate-y-1/2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F0F4E8]">
          {isSearching ? (
            <p className="p-6 text-center text-sm text-[#7E9680]">جاري البحث...</p>
          ) : displayedUsers.length === 0 ? (
            <p className="p-6 text-center text-sm text-[#7E9680]">
              لا يوجد مستخدمون مطابقون
            </p>
          ) : (
            displayedUsers.map((u) => {
              const isSelected = selectedUser?.id === u.id;
              const displayName = u.username || "مستخدم";
              return (
                <div
                  key={u.id}
                  onClick={() => setSelectedUser(u)}
                  className={
                    "flex items-center gap-3 p-4 cursor-pointer transition " +
                    (isSelected
                      ? "bg-[#6B8E62] text-white"
                      : "hover:bg-[#EAEFE2] text-[#2C3E2E]")
                  }
                >
                  <div
                    className={
                      "w-12 h-12 rounded-full flex items-center justify-center font-bold text-base shadow-sm " +
                      (isSelected
                        ? "bg-white text-[#6B8E62]"
                        : "bg-[#D8E2CD] text-[#4A634C]")
                    }
                  >
                    {displayName?.[0]?.toUpperCase() || "U"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className={
                        "font-semibold text-sm truncate " +
                        (isSelected ? "text-white" : "text-[#2C3E2E]")
                      }
                    >
                      {displayName}
                    </p>
                    <p
                      className={
                        "text-xs truncate mt-0.5 " +
                        (isSelected ? "text-[#E2E8D8]" : "text-[#7E9680]")
                      }
                    >
                      انقر لبدء المحادثة
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* نافذة المحادثة */}
      <div
        className={
          (!selectedUser ? "hidden md:flex" : "flex") +
          " flex-1 flex-col h-full bg-[#E8EDE0]"
        }
      >
        {selectedUser ? (
          <>
            <div className="h-16 border-b border-[#D4DCC8] bg-[#FAFBF7] px-6 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSelectedUser(null)}
                  className="md:hidden p-2 rounded-lg text-[#6B8E62] hover:bg-[#EAEFE2]"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </button>
                <div className="w-10 h-10 rounded-full bg-[#6B8E62] text-white flex items-center justify-center font-bold text-sm shadow">
                  {(selectedUser.username || "U")?.[0]?.toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#2C3E2E]">
                    {selectedUser.username || "مستخدم"}
                  </h3>
                  <span className="text-xs text-[#6B8E62]">متصل</span>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3 bg-[#E8EDE0]">
              {messages.map((msg) => {
                const isMe = msg.sender_id === user.id;
                return (
                  <div
                    key={msg.id}
                    className={
                      "flex " + (isMe ? "justify-end" : "justify-start")
                    }
                  >
                    <div
                      className={
                        "max-w-[85%] md:max-w-[65%] px-4 py-2.5 rounded-2xl shadow-sm text-sm relative " +
                        (isMe
                          ? "bg-[#6B8E62] text-white rounded-br-none"
                          : "bg-white text-[#2C3E2E] rounded-bl-none border border-[#D8E2CD]")
                      }
                    >
                      {msg.media_type === "image" && msg.media_url ? (
                        <img
                          src={msg.media_url}
                          alt="مرفق"
                          className="max-w-full rounded-lg mb-1 max-h-60 object-cover"
                        />
                      ) : (
                        <p className="leading-relaxed break-words">
                          {msg.content}
                        </p>
                      )}
                      <span
                        className={
                          "text-[10px] block text-left mt-1 " +
                          (isMe ? "text-[#E2E8D8]" : "text-[#8E9F90]")
                        }
                      >
                        {new Date(msg.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              className="p-3 md:p-4 bg-[#FAFBF7] border-t border-[#D4DCC8] flex items-center gap-2"
            >
              <label className="p-2.5 rounded-full text-[#6B8E62] hover:bg-[#EAEFE2] cursor-pointer transition">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={isUploading}
                  className="hidden"
                />
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                  />
                </svg>
              </label>

              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="اكتب رسالة..."
                className="flex-1 py-2.5 px-4 bg-[#EAEFE2] text-[#2C3E2E] placeholder-[#7E9680] text-sm rounded-full focus:outline-none focus:ring-2 focus:ring-[#6B8E62] transition"
              />

              <button
                type="submit"
                disabled={!newMessage.trim()}
                className="p-2.5 rounded-full bg-[#6B8E62] text-white hover:bg-[#587750] disabled:opacity-40 transition shadow-sm"
              >
                <svg
                  className="w-5 h-5 rotate-180"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                  />
                </svg>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-[#7E9680]">
            <div className="w-20 h-20 rounded-full bg-[#D8E2CD] flex items-center justify-center mb-4 text-[#6B8E62]">
              <svg
                className="w-10 h-10"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
            </div>
            <p className="text-sm font-medium">اختر محادثة لبدء الدردشة</p>
          </div>
        )}
      </div>
    </div>
  );
}