"use client";

import { useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function Auth({ onLogin }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    try {
      if (isSignUp) {
        // إنشاء حساب جديد
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username },
          },
        });
        if (error) throw error;
        if (data.user) {
          // إضافة المستخدم لجدول profiles
          await supabase.from("profiles").insert([
            { id: data.user.id, username: username || email.split("@")[0] }
          ]);
          onLogin(data.user);
        }
      } else {
        // تسجيل الدخول
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        if (data.user) onLogin(data.user);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#0f0c1b] text-white p-4">
      <div className="w-full max-w-md bg-[#18132a] border border-[#2d224d] rounded-2xl p-6 shadow-2xl">
        <h2 className="text-2xl font-bold text-center mb-2 text-[#a855f7]">Darena Chat</h2>
        <p className="text-sm text-gray-400 text-center mb-6">
          {isSignUp ? "أنشئ حسابك الجديد للبدء" : "تسجيل الدخول للتطبيق"}
        </p>

        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500 text-red-400 p-3 rounded-lg text-sm mb-4 text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-4">
          {isSignUp && (
            <div>
              <label className="block text-xs text-gray-400 mb-1">اسم المستخدم</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-[#0f0c1b] border border-[#2d224d] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#a855f7]"
                placeholder="أدخل اسمك"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-gray-400 mb-1">البريد الإلكتروني</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#0f0c1b] border border-[#2d224d] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#a855f7]"
              placeholder="name@example.com"
            />
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1">كلمة السر</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#0f0c1b] border border-[#2d224d] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#a855f7]"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#a855f7] hover:bg-[#9333ea] text-white font-medium py-2.5 rounded-xl transition duration-200"
          >
            {loading ? "جاري التحميل..." : isSignUp ? "إنشاء حساب" : "دخول"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-gray-400">
          {isSignUp ? "لديك حساب بالفعل؟ " : "ليس لديك حساب؟ "}
          <button
            onClick={() => setIsSignUp(!isSignUp)}
            className="text-[#a855f7] hover:underline font-medium"
          >
            {isSignUp ? "تسجيل الدخول" : "إنشاء حساب جديد"}
          </button>
        </div>
      </div>
    </div>
  );
}