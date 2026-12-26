export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");

function getToken() {
  return localStorage.getItem("janawaaz_token") || "";
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }
  if (!res.ok) {
    throw new Error(data?.detail || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request("/api/health"),
  requestOtp: (phone) =>
    request("/api/auth/request-otp", {
      method: "POST",
      body: JSON.stringify({ phone }),
    }),
  verifyOtp: (phone, otp, name, preferred_lang) =>
    request("/api/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ phone, otp, name, preferred_lang }),
    }),
  me: () => request("/api/auth/me"),
  departments: () => request("/api/departments"),
  clusters: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request(`/api/clusters${suffix}`);
  },
  clusterDetail: (id) => request(`/api/clusters/${id}`),
  toggleVote: (id) => request(`/api/clusters/${id}/vote`, { method: "POST" }),
  submitReport: (formData) => request("/api/reports", { method: "POST", body: formData }),
  voteResolution: (resolutionId, payload) =>
    request(`/api/resolutions/${resolutionId}/vote`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  finalizeResolution: (resolutionId) =>
    request(`/api/resolutions/${resolutionId}/finalize`, { method: "POST" }),
  authorityQueue: (scope = "department") => request(`/api/authority/clusters?scope=${scope}`),
  markResolved: (clusterId, formData) =>
    request(`/api/authority/clusters/${clusterId}/resolve`, {
      method: "POST",
      body: formData,
    }),
  mediaUrl: (path) => (!path ? null : path.startsWith("http") ? path : `${API_BASE}${path}`),
};
