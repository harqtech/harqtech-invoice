import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { request, session } from "./api.js";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading] = useState(!!session.access);

  const load = useCallback(async () => {
    const [me, biz] = await Promise.all([
      request("/auth/me/"),
      request("/businesses/"),
    ]);
    setUser(me);
    setBusinesses(biz);
    if (!biz.find((b) => b.id === session.businessId))
      session.setBusiness(biz[0]?.id ?? null);
  }, []);

  useEffect(() => {
    if (!session.access) return;
    load()
      .catch(() => session.clear())
      .finally(() => setLoading(false));
  }, [load]);

  useEffect(() => {
    const out = () => {
      setUser(null);
      setBusinesses([]);
    };
    window.addEventListener("hq:logout", out);
    return () => window.removeEventListener("hq:logout", out);
  }, []);

  const login = async (email, password) => {
    session.set(
      await request("/auth/login/", {
        method: "POST",
        body: { email, password },
        auth: false,
      }),
    );
    await load();
  };
  /**
   * Creates the account only. People then sign in themselves on the Sign in
   * page to confirm the details they used, so any tokens returned are ignored.
   */
  const register = async (data) => {
    await request("/auth/register/", {
      method: "POST",
      body: data,
      auth: false,
    });
  };
  const logout = async () => {
    try {
      await request("/auth/logout/", {
        method: "POST",
        body: { refresh: session.refresh },
      });
    } catch {}
    session.clear();
    setUser(null);
    setBusinesses([]);
  };

  const business =
    businesses.find((b) => b.id === session.businessId) || businesses[0];
  return (
    <Ctx.Provider
      value={{
        user,
        businesses,
        business,
        loading,
        login,
        register,
        logout,
        reload: load,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
