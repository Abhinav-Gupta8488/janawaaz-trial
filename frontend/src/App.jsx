import React, { useCallback, useEffect, useState } from "react";
import {
  ListChecks,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Vote,
} from "lucide-react";
import { api } from "./api.js";
import { translations } from "./i18n.js";
import CivicSeal from "./components/CivicSeal.jsx";
import AuthScreen from "./components/AuthScreen.jsx";
import ReportForm from "./components/ReportForm.jsx";
import IssuesPanel from "./components/IssuesPanel.jsx";
import ClusterDetailModal from "./components/ClusterDetailModal.jsx";
import ClosurePolls from "./components/ClosurePolls.jsx";
import AuthorityDashboard from "./components/AuthorityDashboard.jsx";

export default function App() {
  const [lang, setLang] = useState("hi");
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState("panel");

  const [departments, setDepartments] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [authorityQueue, setAuthorityQueue] = useState([]);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [filters, setFilters] = useState({ department_code: "", status: "", sort: "votes" });

  const t = translations[lang];

  const loadData = useCallback(async () => {
    try {
      if (user && (user.role === "authority" || user.role === "admin")) {
        const q = await api.authorityQueue("department");
        setAuthorityQueue(q);
      } else {
        const [depts, list] = await Promise.all([api.departments(), api.clusters(filters)]);
        setDepartments(depts);
        setClusters(list);
      }
    } catch (err) {
      console.error(err);
    }
  }, [filters, user]);

  useEffect(() => {
    const token = localStorage.getItem("janawaaz_token");
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then((u) => {
        setUser(u);
        setLang(u.preferred_lang === "en" ? "en" : "hi");
        setTab(u.role === "authority" || u.role === "admin" ? "authority" : "panel");
      })
      .catch(() => localStorage.removeItem("janawaaz_token"))
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  function handleAuthSuccess(token, authedUser) {
    localStorage.setItem("janawaaz_token", token);
    setUser(authedUser);
    setTab(authedUser.role === "authority" || authedUser.role === "admin" ? "authority" : "panel");
  }

  function handleLogout() {
    localStorage.removeItem("janawaaz_token");
    setUser(null);
    setAuthorityQueue([]);
    setSelectedDetail(null);
    setTab("panel");
  }

  async function handleToggleVote(clusterId) {
    await api.toggleVote(clusterId);
    await loadData();
  }

  async function handleSelectCluster(clusterId) {
    const detail = await api.clusterDetail(clusterId);
    setSelectedDetail(detail);
  }

  async function handleVoteResolution(resolutionId, payload) {
    const resp = await api.voteResolution(resolutionId, payload);
    await loadData();
    return resp;
  }

  async function handleFinalizeResolution(resolutionId) {
    const resp = await api.finalizeResolution(resolutionId);
    await loadData();
    return resp;
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Loading JanAwaaz...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        t={t}
        lang={lang}
        setLang={setLang}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  const isAuthority = user.role === "authority" || user.role === "admin";
  const openPollsCount = clusters.filter((c) => c.status === "POLL_OPEN").length;

  return (
    <div className={`min-h-screen civic-canvas flex flex-col ${isAuthority ? "pb-8" : "pb-24"}`}>
      <header className="sticky top-0 z-30 gov-header-bg text-white shadow-lg border-b-2 border-[#C99700]">
        <div className="tricolor-bar" />
        <div className="bg-black/20 border-b border-white/10">
          <div className="max-w-2xl mx-auto px-4 py-1 flex items-center justify-between text-[10px] tracking-wide text-amber-100/95">
            <span className="truncate font-medium">{t.portalRibbon}</span>
            <span className="flex items-center gap-1 shrink-0 font-semibold text-emerald-200">
              <ShieldCheck className="w-3 h-3" />
              {isAuthority ? t.authorityBadge : t.citizenBadge}
            </span>
          </div>
        </div>
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <CivicSeal className="w-10 h-10 drop-shadow" />
            <div>
              <h1 className="text-lg font-extrabold tracking-tight leading-tight">
                {t.appName}
              </h1>
              <p className="text-[11px] text-sky-100 leading-tight flex items-center gap-1.5">
                <span>{user.name || user.phone}</span>
                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[9px] font-bold tracking-wider">
                  {user.role.toUpperCase()}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === "hi" ? "en" : "hi")}
              className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold transition cursor-pointer"
            >
              {lang === "hi" ? "EN" : "हिन्दी"}
            </button>
            <button
              onClick={handleLogout}
              title={t.logout}
              className="p-2 rounded-full bg-white/10 hover:bg-rose-600/80 border border-white/20 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl w-full mx-auto px-4 py-5 flex-1">
        {isAuthority ? (
          <AuthorityDashboard
            t={t}
            lang={lang}
            user={user}
            queue={authorityQueue}
            onResolved={loadData}
            onSelectCluster={handleSelectCluster}
          />
        ) : (
          <>
            {tab === "report" && (
              <ReportForm
                t={t}
                lang={lang}
                onSubmitted={() => {
                  loadData();
                }}
              />
            )}
            {tab === "panel" && (
              <IssuesPanel
                t={t}
                lang={lang}
                clusters={clusters}
                departments={departments}
                filters={filters}
                setFilters={setFilters}
                onToggleVote={handleToggleVote}
                onSelectCluster={handleSelectCluster}
              />
            )}
            {tab === "polls" && (
              <ClosurePolls
                t={t}
                lang={lang}
                clusters={clusters}
                onVoteResolution={handleVoteResolution}
                onFinalize={handleFinalizeResolution}
              />
            )}
          </>
        )}
      </main>

      <footer className="max-w-2xl w-full mx-auto px-4 pt-2 pb-4 text-center">
        <div className="gold-rule mb-2.5" />
        <p className="text-[10px] font-medium text-slate-500 tracking-wide">
          {t.footerLine}
        </p>
      </footer>

      <ClusterDetailModal
        t={t}
        lang={lang}
        detail={selectedDetail}
        onClose={() => setSelectedDetail(null)}
      />

      {/* Mobile-first bottom nav (citizens only) */}
      {!isAuthority && (
        <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t-2 border-[#0B2545]/15 shadow-[0_-4px_18px_rgba(11,37,69,0.08)]">
          <div className="max-w-2xl mx-auto grid grid-cols-3">
            <button
              onClick={() => setTab("report")}
              className={`relative py-3 flex flex-col items-center gap-1 text-xs font-bold transition cursor-pointer ${
                tab === "report"
                  ? "text-orange-700 bg-orange-50/70 border-t-2 border-orange-500 -mt-[2px]"
                  : "text-slate-500 hover:text-[#0B2545]"
              }`}
            >
              <PlusCircle className="w-5 h-5" />
              {t.tabReport}
            </button>
            <button
              onClick={() => setTab("panel")}
              className={`relative py-3 flex flex-col items-center gap-1 text-xs font-bold transition cursor-pointer ${
                tab === "panel"
                  ? "text-[#0B2545] bg-sky-50/80 border-t-2 border-[#0B2545] -mt-[2px]"
                  : "text-slate-500 hover:text-[#0B2545]"
              }`}
            >
              <ListChecks className="w-5 h-5" />
              {t.tabPanel}
            </button>
            <button
              onClick={() => setTab("polls")}
              className={`relative py-3 flex flex-col items-center gap-1 text-xs font-bold transition cursor-pointer ${
                tab === "polls"
                  ? "text-violet-800 bg-violet-50/80 border-t-2 border-violet-600 -mt-[2px]"
                  : "text-slate-500 hover:text-[#0B2545]"
              }`}
            >
              <Vote className="w-5 h-5" />
              {t.tabPolls}
              {openPollsCount > 0 && (
                <span className="absolute top-1.5 right-[27%] w-4.5 h-4.5 rounded-full bg-violet-700 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                  {openPollsCount}
                </span>
              )}
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
