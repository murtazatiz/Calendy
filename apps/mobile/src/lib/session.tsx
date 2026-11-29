import { isPersonColour, type PersonColourId } from "@calendy/core";
import type { Session } from "@supabase/supabase-js";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";

export interface Profile {
  name: string;
  username: string;
  colour: PersonColourId;
}

/** Which part of the app someone may see: decides the screen guards in the root layout. */
export type SessionState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "offline"; userId: string }
  | { status: "needs-profile"; userId: string }
  | { status: "ready"; userId: string; profile: Profile };

interface SessionValue {
  state: SessionState;
  reloadProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

type ProfileResult = { profile: Profile | null } | "failed";
type ProfileLoad = { userId: string; result: ProfileResult };

async function fetchProfile(userId: string): Promise<ProfileResult> {
  const { data, error } = await supabase
    .from("profiles")
    .select("name, username, colour")
    .eq("id", userId)
    .maybeSingle();
  if (error) return "failed";
  return {
    profile:
      data && isPersonColour(data.colour)
        ? { name: data.name, username: data.username, colour: data.colour }
        : null,
  };
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [load, setLoad] = useState<ProfileLoad | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchProfile(userId).then((result) => {
      if (!cancelled) setLoad({ userId, result });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const state = useMemo<SessionState>(() => {
    if (session === undefined) return { status: "loading" };
    if (session === null) return { status: "signed-out" };
    const id = session.user.id;
    if (load?.userId !== id) return { status: "loading" };
    if (load.result === "failed") return { status: "offline", userId: id };
    if (!load.result.profile) return { status: "needs-profile", userId: id };
    return { status: "ready", userId: id, profile: load.result.profile };
  }, [session, load]);

  const value = useMemo<SessionValue>(
    () => ({
      state,
      reloadProfile: async () => {
        if (userId) setLoad({ userId, result: await fetchProfile(userId) });
      },
      signOut: async () => {
        await supabase.auth.signOut({ scope: "local" });
      },
    }),
    [state, userId],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside <SessionProvider>");
  return value;
}
