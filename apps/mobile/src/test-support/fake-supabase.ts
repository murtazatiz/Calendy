// A stand-in for the Supabase client so screens can be tested without a server.
export const fakeSupabase = {
  auth: {
    signInWithOtp: jest.fn(),
    verifyOtp: jest.fn(),
  },
  rpc: jest.fn(),
  from: jest.fn(),
};

/** `supabase.from("profiles").insert(...)` resolving to `result`; returns the insert mock. */
export function fakeInsert(result: { error: null | { code: string; message: string } }) {
  const insert = jest.fn().mockResolvedValue(result);
  fakeSupabase.from.mockReturnValue({ insert });
  return insert;
}
