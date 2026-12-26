import React, { useState } from "react";
import { CheckCircle2, ShieldCheck, ThumbsDown, ThumbsUp, Volume2 } from "lucide-react";
import { api } from "../api.js";
import { speakText } from "../i18n.js";

export default function ClosurePolls({ t, lang, clusters, onVoteResolution, onFinalize }) {
  const [reasons, setReasons] = useState({});
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const pollClusters = clusters.filter(
    (c) => c.status === "POLL_OPEN" && c.latest_resolution?.poll_outcome === "OPEN"
  );

  async function submitVote(resId, vote) {
    setError("");
    setFeedback("");
    try {
      const resp = await onVoteResolution(resId, {
        vote,
        reason_text: reasons[resId] || "",
      });
      setFeedback(resp.message);
    } catch (err) {
      setError(err.message);
    }
  }

  async function finalize(resId) {
    setError("");
    setFeedback("");
    try {
      const resp = await onFinalize(resId);
      setFeedback(resp.message);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 border-t-3 border-t-violet-600">
        <h2 className="text-lg font-extrabold text-[#0B2545]">{t.pollsHeading}</h2>
        <p className="text-xs text-slate-500 mt-1">{t.pollsSub}</p>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      {pollClusters.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-500 border border-slate-200">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
          {t.noPolls}
        </div>
      ) : (
        pollClusters.map((c) => {
          const res = c.latest_resolution;
          const title = lang === "hi" ? c.title_hi : c.title_en;
          return (
            <div
              key={c.id}
              className="bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-violet-200 border-l-4 border-l-violet-600 space-y-3"
            >
              <div className="flex justify-between items-start gap-2">
                <div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-50 border border-violet-300 text-violet-900">
                    {t.statusLabels.POLL_OPEN}
                  </span>
                  <h3 className="text-base font-bold text-[#0B2545] mt-1">{title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => speakText(`${title}. ${res.note || ""}`, lang)}
                  className="p-2 rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <p className="font-semibold text-slate-800">{res.note}</p>
                {res.ai_verification_note && (
                  <p className="text-[11px] text-slate-500">{res.ai_verification_note}</p>
                )}
                {res.proof_media_url && (
                  <img
                    src={api.mediaUrl(res.proof_media_url)}
                    alt="Resolution proof"
                    className="w-full max-h-48 object-cover rounded-lg mt-2"
                  />
                )}
                <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-mono">
                  <ShieldCheck className="w-3 h-3" />
                  {t.shaVerified}: {res.proof_sha256.slice(0, 20)}…
                </div>
              </div>

              {/* 50% threshold meter */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-semibold">
                  <span className="text-emerald-700">Solved: {res.solved_votes}</span>
                  <span className={res.unsolved_pct > 50 ? "text-red-600" : "text-slate-600"}>
                    Unsolved: {res.unsolved_votes} ({res.unsolved_pct}%)
                  </span>
                </div>
                <div className="relative h-3 rounded-full bg-emerald-100 overflow-hidden">
                  <div
                    className="h-full bg-red-500 transition-all"
                    style={{ width: `${Math.min(100, res.unsolved_pct)}%` }}
                  />
                  <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-slate-900/60" title="50% reopen threshold" />
                </div>
                <p className="text-[10px] text-slate-500">
                  Quorum: {res.total_votes}/{res.quorum} votes (auto-reopens if &gt;50% unsolved)
                </p>
              </div>

              {res.my_vote ? (
                <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-900 text-center">
                  {lang === "hi"
                    ? `आपका वोट दर्ज: ${res.my_vote === "solved" ? "समाधान हो गया" : "असमाधानित"}`
                    : `Your vote recorded: ${res.my_vote.toUpperCase()}`}
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={reasons[res.id] || ""}
                    onChange={(e) => setReasons({ ...reasons, [res.id]: e.target.value })}
                    placeholder={t.unsolvedReason}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => submitVote(res.id, "solved")}
                      className="py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" /> {t.voteSolved}
                    </button>
                    <button
                      type="button"
                      onClick={() => submitVote(res.id, "unsolved")}
                      className="py-2.5 rounded-xl bg-gradient-to-r from-rose-700 to-red-700 hover:from-rose-800 hover:to-red-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <ThumbsDown className="w-3.5 h-3.5" /> {t.voteUnsolved}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => finalize(res.id)}
                className="w-full py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-600 cursor-pointer"
              >
                {t.finalizeDemo}
              </button>
            </div>
          );
        })
      )}
    </div>
  );
}
