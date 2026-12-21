import type { Booking } from "@shared/schema";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { BookingsPanel } from "@/components/owner/BookingsPanel";
import { jsonResponse, requestPath } from "./helpers";

const anna: Booking = {
  id: 1,
  meetingTypeId: 1,
  meetingTypeTitle: "Знакомство",
  date: "2026-12-14",
  startMin: 600,
  endMin: 630,
  guestName: "Анна",
  guestContact: "anna@example.com",
  comment: "Обсудить задачу",
  status: "active",
};

const peter: Booking = {
  ...anna,
  id: 2,
  date: "2026-12-15",
  guestName: "Пётр",
  guestContact: "peter@example.com",
  comment: "",
};

function stubBookings(initial: Booking[]) {
  let bookings = initial;

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      if (requestPath(input) === "/api/bookings") {
        return jsonResponse(bookings);
      }

      throw new Error(`Неожиданный запрос: ${requestPath(input)}`);
    }),
  );

  return {
    show(next: Booking[]) {
      bookings = next;
    },
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("показывает новую бронь после обновления списка", async () => {
  const api = stubBookings([anna]);
  const user = userEvent.setup();

  render(<BookingsPanel onGoToTypes={() => {}} />);

  expect(await screen.findAllByText("Анна")).not.toHaveLength(0);
  expect(screen.queryByText("Пётр")).not.toBeInTheDocument();

  api.show([anna, peter]);
  await user.click(screen.getByRole("button", { name: "Обновить" }));

  expect(await screen.findAllByText("Пётр")).not.toHaveLength(0);
});
