import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, ShieldCheck } from "lucide-react";
import { api } from "../api.js";
import { STATUS_BADGE, STATUS_STRIPE } from "../civicTheme.js";

export default function AuthorityDashboard({ t, lang, user, queue, onResolved, onSelectCluster }) {
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState("");
  const [proofFile, setProofFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const stats = {
    total: queue.length,
    polls: queue.filter((c) => c.status === "POLL_OPEN").length,
    reopened: queue.filter((c) => c.status === "REOPENED" || c.status === "ESCALATED").length,
    closed: queue.filter((c) => c.status === "VERIFIED_CLOSED").length,
  };

  async function handleResolve(e) {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const fd = new FormData();
      fd.append("note", note || "Field team resolved the issue and verified on site.");
      fd.append("proof_lat", String(selected.lat));
      fd.append("proof_lng", String(selected.lng));
      if (proofFile) fd.append("proof_media", proofFile);

      await api.markResolved(selected.id, fd);
      setMessage(
        lang === "hi"
          ? "प्रमाण सहित समाधान दर्ज! नागरिक मतदान खुल गया है।"
          : "Resolution recorded with proof hash! Citizen verification poll is now open."
      );
      setSelected(null);
      setNote("");
      setProofFile(null);
      onResolved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Executive Authority Banner */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 border-t-3 border-t-[#C99700]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0B2545] to-[#0F766E] text-white flex items-center justify-center shadow-sm">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0B2545] leading-tight">
                {t.authorityHeading}
              </h2>
              <p className="text-[11px] font-semibold text-teal-800">
                {user?.department
                  ? lang === "hi"
                    ? user.department.name_hi
                    : user.department.name_en
                  : ""}
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
            <ShieldCheck className="w-3 h-3" /> {t.shaVerified}
          </span>
        </div>
        <p className="text-xs text-slate-500 mt-2">{t.authoritySub}</p>
      </div>

      {/* Department KPI Strip */}
      <div className="grid grid-cols-4 gap-2">
        <div className="bg-white rounded-xl p-2.5 shadow-sm border border-sky-200 border-t-3 border-t-[#0B2545] text-center">
          <div className="text-lg font-extrabold text-[#0B2545] leading-tight">{stats.total}</div>
          <div className="text-[10px] font-semibold text-slate-600 mt-0.5">{t.kpiTotal}</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 shadow-sm border border-rose-200 border-t-3 border-t-rose-600 text-center">
          <div className="text-lg font-extrabold text-rose-700 leading-tight">{stats.reopened}</div>
          <div className="text-[10px] font-semibold text-slate-600 mt-0.5">{t.kpiReopened}</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 shadow-sm border border-violet-200 border-t-3 border-t-violet-600 text-center">
          <div className="text-lg font-extrabold text-violet-700 leading-tight">{stats.polls}</div>
          <div className="text-[10px] font-semibold text-slate-600 mt-0.5">{t.kpiPolls}</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 shadow-sm border border-emerald-200 border-t-3 border-t-emerald-600 text-center">
          <div className="text-lg font-extrabold text-emerald-700 leading-tight">{stats.closed}</div>
          <div className="text-[10px] font-semibold text-slate-600 mt-0.5">{t.kpiClosed}</div>
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 border-l-4 border-l-emerald-600 text-emerald-900 text-xs font-semibold">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 border-l-4 border-l-rose-600 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      {selected && (
        <form
          onSubmit={handleResolve}
          className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl p-4 border border-amber-300 border-t-4 border-t-amber-600 shadow-sm space-y-3"
        >
          <p className="text-sm font-bold text-[#0B2545]">
            {t.markSolved}: {lang === "hi" ? selected.title_hi : selected.title_en}
          </p>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t.proofNote}
            className="w-full p-2.5 rounded-xl border border-amber-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <label className="block text-xs font-semibold text-amber-950">
            {t.proofPhoto}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setProofFile(e.target.files?.[0] || null)}
              className="mt-1 block w-full text-xs"
            />
          </label>
          <div className="flex gap-2">
            <button
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              {t.submitResolution}
            </button>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {t.cancel}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {queue.map((c) => (
          <div
            key={c.id}
            className={`bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-slate-200 border-l-4 ${
              STATUS_STRIPE[c.status] || "border-l-[#0B2545]"
            } space-y-2`}
          >
            <div className="flex justify-between items-start gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap gap-1.5 items-center">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      STATUS_BADGE[c.status] || "bg-slate-100 text-slate-800"
                    }`}
                  >
                    {t.statusLabels[c.status] || c.status}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 border border-amber-300 text-amber-900">
                    Score: {c.priority_score}
                  </span>
                  {c.reopen_count > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> {c.reopen_count} {t.reopenedTimes}
                    </span>
                  )}
                </div>
                <h3
                  onClick={() => onSelectCluster?.(c.id)}
                  className="text-sm font-bold text-[#0B2545] cursor-pointer hover:text-orange-600 transition"
                >
                  {lang === "hi" ? c.title_hi : c.title_en}
                </h3>
                <p className="text-xs text-slate-500">
                  {c.location_label} • {c.upvote_count} votes • severity {c.severity}/5
                </p>
                {onSelectCluster && (
                  <button
                    type="button"
                    onClick={() => onSelectCluster(c.id)}
                    className="text-[11px] font-bold text-teal-800 hover:underline cursor-pointer"
                  >
                    {t.details} →
                  </button>
                )}
              </div>
              {c.status !== "VERIFIED_CLOSED" && c.status !== "POLL_OPEN" && (
                <button
                  type="button"
                  onClick={() => setSelected(c)}
                  className="px-3 py-2 rounded-xl bg-gradient-to-r from-[#0B2545] to-[#133B6B] hover:from-[#081b33] hover:to-[#0f2f57] text-white text-xs font-bold shrink-0 shadow-xs cursor-pointer"
                >
                  {t.markSolved}
                </button>
              )}
              {c.status === "VERIFIED_CLOSED" && (
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
