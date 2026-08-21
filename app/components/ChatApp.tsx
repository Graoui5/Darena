"use client";

import React, { useState } from "react";
import { Search, Send, Circle, MoreVertical, Paperclip, Smile, CheckCheck } from "lucide-react";

export default function ChatApp({ user }: { user?: any }) {
  const [message, setMessage] = useState("");
  const username = user?.email?.split("@")[0] || "المستخدم";

  return (
    <div className="flex h-screen bg-[#0f0c1b] text-white">
      {/* القائمة الجانبية */}
      <div className="w-80 border-r border-[#2d224d] flex flex-col p-4 bg-[#18132a]">
        <h1 className="text-xl font-bold text-[#a855f7] mb-4">Darena Chat</h1>
        <div className="bg-[#0f0c1b] p-3 rounded-xl mb-4 text-sm text-gray-300">
          مرحباً بك، <span className="font-semibold text-white">{username}</span>
        </div>
        <p className="text-xs text-gray-400">قائمة المحادثات ستظهر هنا...</p>
      </div>

      {/* منطقة الشات */}
      <div className="flex-1 flex flex-col justify-between p-4 bg-[#0f0c1b]">
        <div className="border-b border-[#2d224d] pb-3 flex justify-between items-center">
          <span className="font-semibold text-[#a855f7]">{username}</span>
          <span className="text-xs text-green-400">● متصل</span>
        </div>

        <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
          ابدأ المحادثة الآن...
        </div>

        <div className="flex gap-2 bg-[#18132a] p-2 rounded-xl border border-[#2d224d]">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="اكتب رسالتك..."
            className="flex-1 bg-transparent px-3 text-sm focus:outline-none"
          />
          <button className="bg-[#a855f7] p-2 rounded-lg text-white">
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}