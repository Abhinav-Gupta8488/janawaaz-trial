import React, { useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  GitMerge,
  MapPin,
  Mic,
  Send,
  Square,
  Type,
  Video,
} from "lucide-react";
import { api } from "../api.js";

const DEMO_SPOTS = [
  { label: "Hazratganj (LKO)", lat: 26.8467, lng: 80.9462 },
  { label: "Gomti Nagar (LKO)", lat: 26.854, lng: 81.001 },
  { label: "Swaroop Nagar (KNP)", lat: 26.4847, lng: 80.3175 },
];

export default function ReportForm({ t, lang, onSubmitted }) {
  const [inputType, setInputType] = useState("text");
  const [text, setText] = useState("");
  const [locationLabel, setLocationLabel] = useState("Hazratganj (LKO)");
  const [lat, setLat] = useState(26.8468);
  const [lng, setLng] = useState(80.9461);
  const [mediaFile, setMediaFile] = useState(null);
  const [recording, setRecording] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  function handleDetectGps() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setLocationLabel(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        setError("");
      },
      () => setError(lang === "hi" ? "GPS अनुमति नहीं मिली।" : "Could not read GPS location.")
    );
  }

  async function startRecording() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setMediaFile(new File([blob], "voice-report.webm", { type: "audio/webm" }));
        stream.getTracks().forEach((tr) => tr.stop());
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setError(lang === "hi" ? "माइक्रोफ़ोन अनुमति दें।" : "Please allow microphone permission.");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    if (!text.trim() && !mediaFile) {
      setError(lang === "hi" ? "कृपया समस्या लिखें या मीडिया जोड़ें।" : "Add a description or attach media.");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("text", text);
      fd.append("input_type", inputType);
      fd.append("lat", String(lat));
      fd.append("lng", String(lng));
      fd.append("location_label", locationLabel);
      if (mediaFile) fd.append("media", mediaFile);

      const data = await api.submitReport(fd);
      setResult(data);
      setText("");
      setMediaFile(null);
      if (onSubmitted) onSubmitted(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const tabs = [
    { id: "text", label: t.inputText, icon: Type },
    { id: "audio", label: t.inputAudio, icon: Mic },
    { id: "image", label: t.inputImage, icon: Camera },
    { id: "video", label: t.inputVideo, icon: Video },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 border-t-3 border-t-[#C99700]">
        <h2 className="text-lg font-extrabold text-[#0B2545]">{t.reportHeading}</h2>
        <p className="text-xs text-slate-500 mt-1">{t.reportSub}</p>

        {/* Modality selector */}
        <div className="grid grid-cols-4 gap-2 mt-4">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = inputType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInputType(tab.id)}
                className={`py-2.5 px-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer ${
                  active
                    ? "bg-gradient-to-br from-[#0B2545] to-[#133B6B] border-[#0B2545] text-white shadow-sm"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-sky-50 hover:border-sky-200"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {inputType === "audio" && (
            <div className="p-4 rounded-xl bg-orange-50 border border-orange-200 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={recording ? stopRecording : startRecording}
                className={`px-5 py-3 rounded-full font-semibold text-sm flex items-center gap-2 text-white shadow cursor-pointer ${
                  recording ? "bg-red-600 animate-pulse" : "bg-orange-500 hover:bg-orange-600"
                }`}
              >
                {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {recording ? t.stopRec : t.startRec}
              </button>
              <span className="text-xs text-orange-800">
                {recording
                  ? t.recording
                  : mediaFile
                  ? `${t.attachedMedia}: ${mediaFile.name}`
                  : lang === "hi"
                  ? "हिंदी, भोजपुरी, अवधी या अंग्रेज़ी में बोलें"
                  : "Speak in Hindi, Bhojpuri, Awadhi, or English"}
              </span>
            </div>
          )}

          {(inputType === "image" || inputType === "video") && (
            <label className="block p-4 rounded-xl bg-slate-50 border-2 border-dashed border-slate-300 text-center cursor-pointer hover:bg-slate-100 transition">
              <input
                type="file"
                accept={inputType === "image" ? "image/*" : "video/*"}
                capture="environment"
                className="hidden"
                onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
              />
              <p className="text-sm font-semibold text-slate-700">
                {mediaFile
                  ? `${t.attachedMedia}: ${mediaFile.name}`
                  : inputType === "image"
                  ? lang === "hi"
                    ? "फ़ोटो खींचें या अपलोड करें"
                    : "Take or upload a photo"
                  : lang === "hi"
                  ? "वीडियो रिकॉर्ड करें या अपलोड करें"
                  : "Record or upload a video"}
              </p>
            </label>
          )}

          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.descPlaceholder}
            className="w-full p-3.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm resize-none"
          />

          {/* Location */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder={t.locationLabel}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="button"
                onClick={handleDetectGps}
                className="px-3 py-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" /> {t.detectGps}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400">{t.presetLocations}</span>
              {DEMO_SPOTS.map((spot) => (
                <button
                  key={spot.label}
                  type="button"
                  onClick={() => {
                    setLat(spot.lat);
                    setLng(spot.lng);
                    setLocationLabel(spot.label);
                  }}
                  className="px-2 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-700 cursor-pointer"
                >
                  {spot.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">
              GPS: {lat}, {lng}
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#D97706] hover:from-[#C2410C] hover:to-[#B45309] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {submitting ? t.submitting : t.submitReport}
          </button>
        </form>
      </div>

      {result && (
        <div
          className={`rounded-2xl p-4 border shadow-sm space-y-2 ${
            result.merged
              ? "bg-amber-50 border-amber-300 text-amber-950"
              : "bg-emerald-50 border-emerald-300 text-emerald-950"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {result.merged ? (
              <GitMerge className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div className="text-sm space-y-1">
              <p className="font-bold">{result.merged ? t.mergedTitle : t.newTitle}</p>
              <p className="text-xs">
                <strong>{t.routedTo}:</strong>{" "}
                {lang === "hi" ? result.cluster.department.name_hi : result.cluster.department.name_en}
              </p>
              <p className="text-xs">
                <strong>{lang === "hi" ? result.cluster.title_hi : result.cluster.title_en}</strong> •{" "}
                {result.cluster.report_count} {t.reportsCount} • {result.cluster.upvote_count} votes
              </p>
              <p className="text-[11px] opacity-75">
                AI mode: <code>{result.ai_mode}</code>
                {result.merged && result.distance_m !== null
                  ? ` • matched ${result.distance_m}m away (${Math.round((result.similarity_score || 0) * 100)}% sim)`
                  : ""}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
