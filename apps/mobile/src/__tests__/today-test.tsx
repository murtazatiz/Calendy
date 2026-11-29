import { render, screen, userEvent } from "@testing-library/react-native";
import { TodayView } from "@/features/today-view";

const asha = { name: "Asha", username: "asha", colour: "leaf" as const };

test("shows the person, today's date in their time zone, and an empty Today", async () => {
  // 1:30 am on Sunday 29 November in India (still Saturday in London).
  await render(
    <TodayView profile={asha} onSignOut={jest.fn()} now={new Date("2026-11-28T20:00:00Z")} timeZone="Asia/Kolkata" />,
  );
  expect(screen.getByText("Sunday, 29 November")).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
  expect(screen.getByText("Nothing for today yet, Asha.")).toBeOnTheScreen();
  expect(screen.getByText("@asha")).toBeOnTheScreen();
});

test("signs out", async () => {
  const onSignOut = jest.fn();
  const user = userEvent.setup();
  await render(<TodayView profile={asha} onSignOut={onSignOut} />);
  await user.press(screen.getByRole("button", { name: "Sign out" }));
  expect(onSignOut).toHaveBeenCalled();
});
