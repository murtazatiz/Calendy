function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `${name} is not set. Run "pnpm dev" from the repository root (it writes apps/web/.env.local), ` +
        "or copy apps/web/.env.example to apps/web/.env.local and fill it in.",
    );
  }
  return value;
}

// Written out in full so Next.js can inline them into browser code.
export const supabaseUrl = required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabaseKey = required(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
