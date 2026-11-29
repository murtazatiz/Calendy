import { render, screen, userEvent } from "@testing-library/react-native";
import { WelcomeForm } from "@/features/welcome-form";
import { fakeInsert, fakeSupabase } from "@/test-support/fake-supabase";

// jest.mock factories run before imports, so they have to load their stand-in with require().
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock("@/lib/supabase", () => ({ supabase: require("@/test-support/fake-supabase").fakeSupabase }));

beforeEach(() => jest.clearAllMocks());

test("checks the Username's format as it's typed, without asking the server", async () => {
  const user = userEvent.setup();
  await render(<WelcomeForm userId="u1" onSaved={jest.fn()} />);
  await user.type(screen.getByLabelText("Username"), "9lives");
  expect(screen.getByText("Start with a letter.")).toBeOnTheScreen();
  expect(fakeSupabase.rpc).not.toHaveBeenCalled();
});

test("says when a Username is taken", async () => {
  fakeSupabase.rpc.mockResolvedValue({ data: false, error: null });
  const user = userEvent.setup();
  await render(<WelcomeForm userId="u1" onSaved={jest.fn()} />);
  await user.type(screen.getByLabelText("Username"), "asha");
  expect(await screen.findByText("That Username is taken. Try another.")).toBeOnTheScreen();
  expect(fakeSupabase.rpc).toHaveBeenLastCalledWith("username_available", { candidate: "asha" });
});

test("saves name, Username and colour, then moves on", async () => {
  fakeSupabase.rpc.mockResolvedValue({ data: true, error: null });
  const insert = fakeInsert({ error: null });
  const onSaved = jest.fn();
  const user = userEvent.setup();
  await render(<WelcomeForm userId="u1" onSaved={onSaved} />);

  await user.type(screen.getByLabelText("Your name"), "  Asha ");
  await user.type(screen.getByLabelText("Username"), "@Asha_K");
  expect(await screen.findByText("@asha_k is free.")).toBeOnTheScreen();
  await user.press(screen.getByRole("radio", { name: "Leaf" }));
  await user.press(screen.getByRole("button", { name: "Continue" }));

  expect(fakeSupabase.from).toHaveBeenCalledWith("profiles");
  expect(insert).toHaveBeenCalledWith({ id: "u1", name: "Asha", username: "asha_k", colour: "leaf" });
  expect(onSaved).toHaveBeenCalled();
});

test("handles someone else taking the Username at the last moment", async () => {
  fakeSupabase.rpc.mockResolvedValue({ data: true, error: null });
  fakeInsert({ error: { code: "23505", message: "duplicate key" } });
  const onSaved = jest.fn();
  const user = userEvent.setup();
  await render(<WelcomeForm userId="u1" onSaved={onSaved} />);

  await user.type(screen.getByLabelText("Your name"), "Asha");
  await user.type(screen.getByLabelText("Username"), "asha");
  await screen.findByText("@asha is free.");
  await user.press(screen.getByRole("button", { name: "Continue" }));

  expect(await screen.findByText("Someone just took that Username. Try another.")).toBeOnTheScreen();
  expect(screen.getByText("That Username is taken. Try another.")).toBeOnTheScreen();
  expect(onSaved).not.toHaveBeenCalled();
});
