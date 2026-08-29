"use client";

import { useState } from "react";
import { supabase } from "../lib/supabaseClient";

export default function Auth() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) throw error;
        alert("تم إنشاء الحساب بنجاح! يمكنك الآن تسجيل الدخول.");
        setIsSignUp(false);
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }
    } catch (error: any) {
      setErrorMsg(error.message || "حدث خطأ ما، يرجى المحاولة لاحقاً");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F4F6F0] p-4 dir-rtl">
      <div className="w-full max-w-md bg-[#FAFBF7] rounded-3xl p-8 shadow-xl border border-[#E2E8D8]">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#2C3E2E] tracking-wide mb-2">
            Darena Chat
          </h1>
          <p className="text-[#6B8E62] text-sm font-medium">
            {isSignUp ? "إنشاء حساب جديد" : "تسجيل الدخول"}
          </p>
        </div>

        {errorMsg && (
          <div className="mb-6 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs text-center font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-5">
          <div>
            <label className="block text-xs font-bold text-[#4A634C] mb-2">
              البريد الإلكتروني
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@email.com"
              className="w-full px-4 py-3 bg-[#EAEFE2] text-[#2C3E2E] placeholder-[#7E9680] text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6B8E62] transition border border-[#D8E2CD]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4A634C] mb-2">
              كلمة السر
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-3 bg-[#EAEFE2] text-[#2C3E2E] placeholder-[#7E9680] text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6B8E62] transition border border-[#D8E2CD]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-[#6B8E62] hover:bg-[#587750] text-white font-bold text-sm rounded-xl transition shadow-md disabled:opacity-50 mt-2"
          >
            {loading
              ? "جاري المعالجة..."
              : isSignUp
              ? "إنشاء حساب"
              : "دخول"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            onClick={() => {
              setIsSignUp(!isSignUp);
              setErrorMsg("");
            }}
            className="text-xs font-semibold text-[#6B8E62] hover:text-[#4A634C] transition"
          >
            {isSignUp
              ? "لديك حساب بالفعل؟ تسجيل الدخول"
              : "حساب جديد؟ إنشاء حساب"}
          </button>
        </div>
      </div>
    </div>
  );
}