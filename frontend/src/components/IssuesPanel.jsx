import React, { useState } from "react";
import { AlertTriangle, List, Map, MapPin, ThumbsUp, Users, Volume2 } from "lucide-react";
import { speakText } from "../i18n.js";
import { DEPT_BADGE, STATUS_BADGE, STATUS_STRIPE } from "../civicTheme.js";
import IssuesMap from "./IssuesMap.jsx";

export default function IssuesPanel({
  t,
  lang,
  clusters,
  departments,
  filters,
  setFilters,
  onToggleVote,
  onSelectCluster,
}) {
  const [viewMode, setViewMode] = useState("list");

  const stats = {
    total: clusters.length,
    polls: clusters.filter((c) => c.status === "POLL_OPEN").length,
    reopened: clusters.filter((c) => c.status === "REOPENED" || c.status === "ESCALATED").length,
    closed: clusters.filter((c) => c.status === "VERIFIED_CLOSED").length,
  };

  return (
    <div className="space-y-4">
      {/* Executive KPI Summary Strip */}
      <div className="grid grid-cols-4 gap-2">
        <div className="bg-white rounded-xl p-2.5 shadow-sm border border-sky-200 border-t-3 border-t-[#0B2545] text-center">
          <div className="text-lg font-extrabold text-[#0B2545] leading-tight">{stats.total}</div>
          <div className="text-[10px] font-semibold text-slate-600 mt-0.5">{t.kpiTotal}</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 shadow-sm border border-violet-200 border-t-3 border-t-violet-600 text-center">
          <div className="text-lg font-extrabold text-violet-700 leading-tight">{stats.polls}</div>
          <div className="text-[10px] font-semibold text-slate-600 mt-0.5">{t.kpiPolls}</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 shadow-sm border border-rose-200 border-t-3 border-t-rose-600 text-center">
          <div className="text-lg font-extrabold text-rose-700 leading-tight">{stats.reopened}</div>
          <div className="text-[10px] font-semibold text-slate-600 mt-0.5">{t.kpiReopened}</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 shadow-sm border border-emerald-200 border-t-3 border-t-emerald-600 text-center">
          <div className="text-lg font-extrabold text-emerald-700 leading-tight">{stats.closed}</div>
          <div className="text-[10px] font-semibold text-slate-600 mt-0.5">{t.kpiClosed}</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 border-t-3 border-t-[#C99700] space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[#0B2545]">{t.panelHeading}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.panelSub}</p>
          </div>
          <div className="flex rounded-xl bg-slate-100 border border-slate-200 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                viewMode === "list" ? "bg-[#0B2545] text-white shadow-xs" : "text-slate-600"
              }`}
            >
              <List className="w-3.5 h-3.5" /> {t.viewList}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                viewMode === "map" ? "bg-teal-700 text-white shadow-xs" : "text-slate-600"
              }`}
            >
              <Map className="w-3.5 h-3.5" /> {t.viewMap}
            </button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <select
            value={filters.department_code}
            onChange={(e) => setFilters({ ...filters, department_code: e.target.value })}
            className="px-2 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="">{t.allDepts}</option>
            {departments.map((d) => (
              <option key={d.code} value={d.code}>
                {lang === "hi" ? d.name_hi : d.name_en}
              </option>
            ))}
          </select>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="px-2 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="">{t.allStatuses}</option>
            {Object.entries(t.statusLabels).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <select
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
            className="px-2 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="votes">{t.sortVotes}</option>
            <option value="urgency">{t.sortUrgency}</option>
            <option value="recent">{t.sortRecent}</option>
          </select>
        </div>
      </div>

      {clusters.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-500 border border-slate-200">
          {lang === "hi" ? "कोई शिकायत नहीं मिली।" : "No matching issues found."}
        </div>
      ) : viewMode === "map" ? (
        <IssuesMap t={t} lang={lang} clusters={clusters} onSelectCluster={onSelectCluster} />
      ) : (
        <div className="space-y-3">
          {clusters.map((c) => {
            const title = lang === "hi" ? c.title_hi : c.title_en;
            const summary = lang === "hi" ? c.summary_hi : c.summary_en;
            const deptName = lang === "hi" ? c.department.name_hi : c.department.name_en;
            return (
              <article
                key={c.id}
                className={`bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition border border-slate-200 border-l-4 ${
                  STATUS_STRIPE[c.status] || "border-l-[#0B2545]"
                } space-y-3`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          STATUS_BADGE[c.status] || "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {t.statusLabels[c.status] || c.status}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          DEPT_BADGE[c.department.code] || "bg-amber-50 text-amber-900 border border-amber-200"
                        }`}
                      >
                        {deptName}
                      </span>
                      {c.reopen_count > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          {c.reopen_count} {t.reopenedTimes}
                        </span>
                      )}
                    </div>
                    <h3
                      onClick={() => onSelectCluster(c.id)}
                      className="text-base font-bold text-[#0B2545] cursor-pointer hover:text-orange-600 transition"
                    >
                      {title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(`${title}. ${summary}`, lang)}
                    title={t.listen}
                    className="p-2 rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{summary}</p>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-teal-700" />
                    {c.location_label || `${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}`}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-indigo-600" />
                    {c.report_count} {t.reportsCount}
                  </span>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleVote(c.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      c.user_has_voted
                        ? "bg-gradient-to-r from-[#EA580C] to-[#D97706] text-white shadow-sm"
                        : "bg-slate-100 hover:bg-orange-50 hover:text-orange-800 border border-slate-200 text-slate-800"
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    {c.user_has_voted ? t.voted : t.vote} ({c.upvote_count})
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectCluster(c.id)}
                    className="px-3 py-2 rounded-xl text-xs font-bold text-[#0B2545] hover:bg-sky-50 border border-transparent hover:border-sky-200 transition cursor-pointer"
                  >
                    {t.details} →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
