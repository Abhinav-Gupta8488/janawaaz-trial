import React, { useState } from "react";
import {
  ArrowRight,
  Building2,
  Droplets,
  GitMerge,
  Mic,
  ShieldCheck,
  Smartphone,
  UserCheck,
  Vote,
} from "lucide-react";
import { api } from "../api.js";
import CivicSeal from "./CivicSeal.jsx";

export default function AuthScreen({ t, lang, setLang, onAuthSuccess }) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState("phone");
  const [hint, setHint] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleRequestOtp(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.requestOtp(phone);
      setHint(data.demo_otp_hint || "");
      if (data.demo_otp_hint) setOtp(data.demo_otp_hint);
      setStep("otp");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.verifyOtp(phone, otp, name, lang);
      onAuthSuccess(data.access_token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(demoPhone) {
    setError("");
    setLoading(true);
    try {
      await api.requestOtp(demoPhone);
      const data = await api.verifyOtp(demoPhone, "123456", "", lang);
      onAuthSuccess(data.access_token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#0a1d35] text-white flex flex-col">
      {/* Subtle ambient civic radial glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 22%, rgba(234, 88, 12, 0.16) 0%, transparent 40%)," +
            "radial-gradient(circle at 78% 18%, rgba(15, 118, 110, 0.18) 0%, transparent 38%)," +
            "radial-gradient(circle at 72% 82%, rgba(19, 136, 8, 0.14) 0%, transparent 42%)," +
            "radial-gradient(circle at 30% 88%, rgba(30, 64, 175, 0.20) 0%, transparent 45%)," +
            "linear-gradient(135deg, #091a30 0%, #0f2c4f 52%, #0a2038 100%)",
        }}
      />

      {/* Crisp tricolor top bar */}
      <div className="tricolor-bar relative z-10" />

      {/* Top Navigation Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CivicSeal className="w-11 h-11 drop-shadow-lg shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white leading-none">
                {t.appName}
              </h1>
              <span className="px-1.5 py-0.5 rounded-md bg-white/12 border border-white/20 text-[10px] font-bold text-amber-200 tracking-wide">
                v1.0
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-300 mt-1 leading-none">
              {t.tagline}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLang(lang === "hi" ? "en" : "hi")}
          className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-xs font-semibold text-white backdrop-blur-sm transition cursor-pointer shrink-0"
        >
          {t.langToggleBtn}
        </button>
      </header>

      {/* Main Split Hero Content */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 lg:py-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Column */}
          <section className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 backdrop-blur-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              <span className="text-xs font-semibold text-slate-100 tracking-wide">
                {t.heroEyebrow}
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.18] text-white">
                {t.heroTitleBefore}
                <span className="text-amber-400">{t.heroTitleHighlight}</span>,
                <br />
                {t.heroTitleLine2}
              </h2>
              <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed pt-2">
                {t.heroDesc}
              </p>
            </div>

            {/* 2x2 Feature Glass Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 max-w-xl">
              <div className="rounded-2xl p-4 bg-gradient-to-br from-orange-500/20 to-amber-900/20 border border-orange-300/25 backdrop-blur-sm shadow-lg">
                <div className="flex items-center gap-2 text-amber-200 font-bold text-sm">
                  <Mic className="w-4 h-4 text-orange-400 shrink-0" />
                  <span>{t.featVoiceTitle}</span>
                </div>
                <p className="text-xs text-slate-200/85 mt-1.5">{t.featVoiceSub}</p>
              </div>

              <div className="rounded-2xl p-4 bg-gradient-to-br from-sky-500/20 to-cyan-900/25 border border-sky-300/25 backdrop-blur-sm shadow-lg">
                <div className="flex items-center gap-2 text-sky-100 font-bold text-sm">
                  <GitMerge className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>{t.featClusterTitle}</span>
                </div>
                <p className="text-xs text-slate-200/85 mt-1.5">{t.featClusterSub}</p>
              </div>

              <div className="rounded-2xl p-4 bg-gradient-to-br from-emerald-500/20 to-teal-900/25 border border-emerald-300/25 backdrop-blur-sm shadow-lg">
                <div className="flex items-center gap-2 text-emerald-100 font-bold text-sm">
                  <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>{t.featProofTitle}</span>
                </div>
                <p className="text-xs text-slate-200/85 mt-1.5">{t.featProofSub}</p>
              </div>

              <div className="rounded-2xl p-4 bg-gradient-to-br from-violet-500/20 to-indigo-900/25 border border-violet-300/25 backdrop-blur-sm shadow-lg">
                <div className="flex items-center gap-2 text-violet-100 font-bold text-sm">
                  <Vote className="w-4 h-4 text-violet-300 shrink-0" />
                  <span>{t.featPollTitle}</span>
                </div>
                <p className="text-xs text-slate-200/85 mt-1.5">{t.featPollSub}</p>
              </div>
            </div>
          </section>

          {/* Right Login Card Column */}
          <section className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-md bg-white text-slate-900 rounded-3xl shadow-[0_24px_70px_rgba(0,0,0,0.45)] border border-white/60 overflow-hidden">
              <div className="p-6 sm:p-7 space-y-5">
                <div>
                  <h3 className="text-xl font-extrabold text-[#0B2545]">{t.loginTitle}</h3>
                  <p className="text-xs text-slate-500 mt-1">{t.loginSub}</p>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                    {error}
                  </div>
                )}

                {step === "phone" ? (
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {t.phoneLabel}
                      </label>
                      <div className="relative">
                        <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="9876543210"
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-base text-slate-900 placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {t.nameLabel}
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={lang === "hi" ? "जैसे: राहुल वर्मा" : "e.g. Rahul Verma"}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm text-slate-900 placeholder:text-slate-400"
                      />
                    </div>

                    <button
                      disabled={loading}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#f97316] to-[#ea580c] hover:from-[#ea580c] hover:to-[#c2410c] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 transition cursor-pointer"
                    >
                      {t.sendOtp} <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerify} className="space-y-4">
                    {hint && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium text-center">
                        Demo Mode OTP:{" "}
                        <span className="font-extrabold tracking-widest">{hint}</span>
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {t.otpLabel} ({phone})
                      </label>
                      <input
                        type="text"
                        required
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="123456"
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 text-center text-xl tracking-[0.35em] font-extrabold text-[#0B2545]"
                      />
                    </div>
                    <button
                      disabled={loading}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#0B2545] to-[#133B6B] hover:from-[#081b33] hover:to-[#0f2f57] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 text-amber-300" /> {t.verifyLogin}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep("phone")}
                      className="w-full text-xs font-medium text-slate-500 hover:text-[#0B2545] cursor-pointer"
                    >
                      ← {lang === "hi" ? "नंबर बदलें" : "Change mobile number"}
                    </button>
                  </form>
                )}

                {/* Quick Demo Accounts */}
                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                    {t.demoAccounts}
                  </p>

                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => quickLogin("9876543210")}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/90 flex items-center justify-between text-xs transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 font-bold text-slate-800">
                        <span className="w-7 h-7 rounded-lg bg-[#0B2545] text-white flex items-center justify-center shrink-0">
                          <UserCheck className="w-3.5 h-3.5" />
                        </span>
                        {t.demoCitizen}
                      </span>
                      <span className="font-mono text-slate-500">9876543210</span>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => quickLogin("9000000001")}
                      className="w-full px-3 py-2.5 rounded-xl bg-orange-50/70 hover:bg-orange-100/80 border border-orange-200/90 flex items-center justify-between text-xs transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 font-bold text-slate-800">
                        <span className="w-7 h-7 rounded-lg bg-orange-500 text-white flex items-center justify-center shrink-0">
                          <Building2 className="w-3.5 h-3.5" />
                        </span>
                        {t.demoNN}
                      </span>
                      <span className="font-mono text-orange-800/80">9000000001</span>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => quickLogin("9000000002")}
                      className="w-full px-3 py-2.5 rounded-xl bg-sky-50/70 hover:bg-sky-100/80 border border-sky-200/90 flex items-center justify-between text-xs transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 font-bold text-slate-800">
                        <span className="w-7 h-7 rounded-lg bg-sky-700 text-white flex items-center justify-center shrink-0">
                          <Droplets className="w-3.5 h-3.5" />
                        </span>
                        {t.demoJN}
                      </span>
                      <span className="font-mono text-sky-900/80">9000000002</span>
                    </button>
                  </div>
                </div>
              </div>
              <div className="tricolor-bar" />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
