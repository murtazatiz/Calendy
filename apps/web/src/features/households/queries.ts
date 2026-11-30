import "server-only";
import { isPersonColour, type PersonColourId } from "@calendy/core";
import { createClient } from "@/lib/supabase/server";

export interface Member {
  id: string;
  name: string;
  username: string;
  colour: PersonColourId;
}

export interface Household {
  id: string;
  name: string;
  createdBy: string | null;
  /** In the order they joined, so the creator comes first. */
  members: Member[];
}

export interface IncomingRequest {
  id: string;
  householdName: string;
  askedByName: string | null;
  askedByUsername: string | null;
}

export interface WaitingOn {
  id: string;
  name: string;
  username: string;
}

/** Every Household the signed-in person belongs to: the one they created first. */
export async function getMyHouseholds(personId: string): Promise<Household[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("households")
    .select("id, name, created_by, created_at, household_members(joined_at, profiles(id, name, username, colour))")
    .order("created_at");
  if (error) throw error;

  return data
    .map((h) => ({
      id: h.id,
      name: h.name,
      createdBy: h.created_by,
      members: h.household_members
        .toSorted((a, b) => a.joined_at.localeCompare(b.joined_at))
        .flatMap(({ profiles: p }) =>
          p && isPersonColour(p.colour) ? [{ id: p.id, name: p.name, username: p.username, colour: p.colour }] : [],
        ),
    }))
    .toSorted((a, b) => Number(b.createdBy === personId) - Number(a.createdBy === personId));
}

/** Requests to join someone's Household, waiting for the signed-in person to answer. */
export async function getMyRequests(): Promise<IncomingRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_household_requests");
  if (error) throw error;
  return data.map((r) => ({
    id: r.id,
    householdName: r.household_name,
    askedByName: r.asked_by_name,
    askedByUsername: r.asked_by_username,
  }));
}

/** People a Household has asked to join, who haven't answered yet. */
export async function getWaitingOn(householdId: string): Promise<WaitingOn[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("household_pending_requests", { target: householdId });
  if (error) throw error;
  return data.map((r) => ({ id: r.id, name: r.name, username: r.username }));
}
