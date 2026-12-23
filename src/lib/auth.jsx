import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  SPRING_BASE_URL,
  AUTH_USER_KEY,
  getStoredToken,
  setStoredAuth,
  apiCall,
} from "@/lib/backend/adapter";

const AuthContext = createContext({
  user: null,
  isAdmin: false,
  isVendor: false,
  approved: undefined,
  loading: true,
  login: async () => ({}),
  register: async () => ({}),
  signOut: async () => {},
  refreshMe: async () => null,
});

function getSessionStorage() {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function readStoredUser() {
  const storage = getSessionStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredUser(normalized) {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    if (normalized) {
      storage.setItem(AUTH_USER_KEY, JSON.stringify(normalized));
    } else {
      storage.removeItem(AUTH_USER_KEY);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function hasRole(authResp, target) {
  if (!authResp) return false;
  if (target === "ADMIN" && (authResp.isAdmin === true || authResp.admin === true)) return true;
  if (target === "VENDOR" && authResp.isVendor === true) return true;

  const single = String(authResp.role ?? authResp.accountType ?? authResp.account_type ?? "")
    .toUpperCase()
    .trim();
  if (single === target || single === `ROLE_${target}`) return true;

  if (Array.isArray(authResp.roles)) {
    return authResp.roles.some((r) => {
      const val = typeof r === "string" ? r : r?.role ?? r?.name ?? r?.authority ?? "";
      const norm = String(val).toUpperCase().trim();
      return norm === target || norm === `ROLE_${target}`;
    });
  }
  return false;
}

function normalizeUser(payload) {
  if (!payload) return null;
  const adminFlag = hasRole(payload, "ADMIN");
  const vendorFlag = hasRole(payload, "VENDOR");
  const primaryRole = adminFlag ? "ADMIN" : vendorFlag ? "VENDOR" : "CUSTOMER";

  return {
    id: payload.userId ?? payload.id ?? "",
    email: payload.email ?? "",
    fullName: payload.fullName ?? payload.full_name ?? "",
    phone: payload.phone ?? "",
    address: payload.address ?? "",
    role: payload.role ?? primaryRole,
    roles: payload.roles ?? [primaryRole],
    isAdmin: adminFlag,
    isVendor: vendorFlag,
    approved: payload.approved !== undefined ? Boolean(payload.approved) : true,
    coinBalance: Number(payload.coinBalance ?? 0),
    cashBalance: Number(payload.cashBalance ?? 0),
    restaurant: payload.restaurant ?? null,
    vendorApplications: payload.vendorApplications ?? [],
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isVendor, setIsVendor] = useState(false);
  const [approved, setApproved] = useState(undefined);
  const [loading, setLoading] = useState(true);

  const applyUser = useCallback((normalized, tokenOverride) => {
    if (!normalized) {
      writeStoredUser(null);
      setUser(null);
      setIsAdmin(false);
      setIsVendor(false);
      setApproved(undefined);
      return;
    }
    const token = tokenOverride !== undefined ? tokenOverride : getStoredToken();
    setStoredAuth(token, normalized);
    writeStoredUser(normalized);
    setUser(normalized);
    setIsAdmin(normalized.isAdmin);
    setIsVendor(normalized.isVendor);
    setApproved(normalized.approved);
  }, []);

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      applyUser(null, "");
      return null;
    }
    try {
      const me = await apiCall("/api/auth/me");
      const normalized = normalizeUser(me);
      applyUser(normalized, token);
      return normalized;
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        setStoredAuth("", null);
        applyUser(null, "");
      }
      return null;
    }
  }, [applyUser]);

  useEffect(() => {
    const token = getStoredToken();
    const saved = readStoredUser();
    if (token && saved) {
      const normalized = normalizeUser(saved);
      setUser(normalized);
      setIsAdmin(normalized.isAdmin);
      setIsVendor(normalized.isVendor);
      setApproved(normalized.approved);
      setLoading(false);
      refreshMe();
    } else {
      setLoading(false);
    }
  }, [refreshMe]);

  const login = async ({ email, password }) => {
    const res = await fetch(`${SPRING_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!res.ok) {
      throw new Error(data?.message || data?.error || `Login failed (${res.status})`);
    }

    const token = data?.token ?? "";
    const normalized = normalizeUser(data);
    applyUser(normalized, token);

    const hydrated = await refreshMe();
    return hydrated ?? data;
  };

  const register = async (payload) => {
    const res = await fetch(`${SPRING_BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let parsed = text;
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      // plain text fallback
    }
    if (!res.ok) {
      const msg = typeof parsed === "object" && parsed ? parsed.message || parsed.error : parsed;
      throw new Error(typeof msg === "string" && msg ? msg : `Registration failed (${res.status})`);
    }
    return parsed;
  };

  const signOut = async () => {
    try {
      await fetch(`${SPRING_BASE_URL}/api/auth/logout`, { method: "POST" });
    } catch {
      // ignore network error on stateless logout
    }
    setStoredAuth("", null);
    applyUser(null, "");
  };

  return (
    <AuthContext.Provider
      value={{ user, isAdmin, isVendor, approved, loading, login, register, signOut, refreshMe }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);