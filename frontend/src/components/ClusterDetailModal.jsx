import React from "react";
import { ShieldCheck, X } from "lucide-react";
import { api } from "../api.js";

export default function ClusterDetailModal({ t, lang, detail, onClose }) {
  if (!detail) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl border-t-4 border-[#C99700] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <p className="text-[11px] font-bold text-teal-800 uppercase tracking-wide">
              {lang === "hi" ? detail.department.name_hi : detail.department.name_en}
            </p>
            <h3 className="text-lg font-extrabold text-[#0B2545]">
              {lang === "hi" ? detail.title_hi : detail.title_en}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-700">
          {lang === "hi" ? detail.summary_hi : detail.summary_en}
        </p>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 border-t-2 border-t-[#0B2545]">
            <div className="text-lg font-extrabold text-[#0B2545]">{detail.upvote_count}</div>
            <div className="text-[11px] font-medium text-slate-600">Votes</div>
          </div>
          <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 border-t-2 border-t-teal-700">
            <div className="text-lg font-extrabold text-teal-900">{detail.report_count}</div>
            <div className="text-[11px] font-medium text-slate-600">{t.reportsCount}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 border-t-2 border-t-rose-600">
            <div className="text-lg font-extrabold text-rose-700">{detail.reopen_count}</div>
            <div className="text-[11px] font-medium text-slate-600">Reopens</div>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Merged Citizen Reports ({detail.reports.length})
          </h4>
          {detail.reports.map((r) => (
            <div key={r.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>
                  {r.input_type.toUpperCase()} • {r.detected_lang || "hi"} • {r.reporter_phone_masked}
                </span>
                <span>AI {Math.round((r.ai_confidence || 0.8) * 100)}%</span>
              </div>
              <p className="text-xs text-slate-800">{r.transcript_original || r.raw_text}</p>
              {r.media_url && (
                <a
                  href={api.mediaUrl(r.media_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-sky-700 font-semibold underline"
                >
                  View attached media
                </a>
              )}
              {r.media_sha256 && (
                <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-mono">
                  <ShieldCheck className="w-3 h-3" />
                  {r.media_sha256.slice(0, 18)}…
                </div>
              )}
            </div>
          ))}
        </div>

        {detail.resolutions.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Resolution History ({detail.resolutions.length})
            </h4>
            {detail.resolutions.map((res) => (
              <div key={res.id} className="p-3 rounded-xl bg-purple-50 border border-purple-200 space-y-1">
                <div className="flex justify-between text-[11px] font-semibold text-purple-900">
                  <span>{res.poll_outcome}</span>
                  <span>
                    Solved: {res.solved_votes} | Unsolved: {res.unsolved_votes} ({res.unsolved_pct}%)
                  </span>
                </div>
                <p className="text-xs text-slate-700">{res.note}</p>
                {res.ai_verification_note && (
                  <p className="text-[11px] text-slate-500">{res.ai_verification_note}</p>
                )}
                <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-mono">
                  <ShieldCheck className="w-3 h-3" />
                  {t.shaVerified}: {res.proof_sha256.slice(0, 18)}…
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
