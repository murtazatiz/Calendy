import { render, screen, userEvent } from "@testing-library/react-native";
import { SignInForm } from "@/features/sign-in-form";
import { fakeSupabase } from "@/test-support/fake-supabase";

// jest.mock factories run before imports, so they have to load their stand-in with require().
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock("@/lib/supabase", () => ({ supabase: require("@/test-support/fake-supabase").fakeSupabase }));

beforeEach(() => jest.clearAllMocks());

test("asks for an email address before sending anything", async () => {
  const user = userEvent.setup();
  await render(<SignInForm />);
  await user.press(screen.getByRole("button", { name: "Email me a code" }));
  expect(screen.getByText("Enter your email address.")).toBeOnTheScreen();
  expect(fakeSupabase.auth.signInWithOtp).not.toHaveBeenCalled();
});

test("emails a code, then signs in with it", async () => {
  fakeSupabase.auth.signInWithOtp.mockResolvedValue({ error: null });
  fakeSupabase.auth.verifyOtp.mockResolvedValue({ error: null });
  const user = userEvent.setup();
  await render(<SignInForm />);

  await user.type(screen.getByLabelText("Email address"), " Asha@Example.com ");
  await user.press(screen.getByRole("button", { name: "Email me a code" }));
  expect(fakeSupabase.auth.signInWithOtp).toHaveBeenCalledWith({ email: "asha@example.com" });
  expect(await screen.findByText("Check your email")).toBeOnTheScreen();

  await user.type(screen.getByLabelText("6-digit code"), "123456");
  await user.press(screen.getByRole("button", { name: "Sign in" }));
  expect(fakeSupabase.auth.verifyOtp).toHaveBeenCalledWith({
    email: "asha@example.com",
    token: "123456",
    type: "email",
  });
});

test("explains a wrong code", async () => {
  fakeSupabase.auth.signInWithOtp.mockResolvedValue({ error: null });
  fakeSupabase.auth.verifyOtp.mockResolvedValue({ error: { message: "Token has expired or is invalid" } });
  const user = userEvent.setup();
  await render(<SignInForm />);

  await user.type(screen.getByLabelText("Email address"), "asha@example.com");
  await user.press(screen.getByRole("button", { name: "Email me a code" }));
  await user.type(await screen.findByLabelText("6-digit code"), "000000");
  await user.press(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("That code didn’t work. Check it, or ask for a new one.")).toBeOnTheScreen();
});

test("tells people to wait when they've asked for too many codes", async () => {
  fakeSupabase.auth.signInWithOtp.mockResolvedValue({ error: { status: 429, message: "rate limited" } });
  const user = userEvent.setup();
  await render(<SignInForm />);
  await user.type(screen.getByLabelText("Email address"), "asha@example.com");
  await user.press(screen.getByRole("button", { name: "Email me a code" }));
  expect(await screen.findByText("Too many codes asked for. Wait a minute, then try again.")).toBeOnTheScreen();
});
