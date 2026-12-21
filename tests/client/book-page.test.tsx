import type { MeetingType, SlotDay } from "@shared/schema";
import { addDays, isWeekend } from "@shared/time";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BookPage } from "@/pages/BookPage";
import { jsonResponse, requestPath } from "./helpers";

const meetingType: MeetingType = {
  id: 1,
  title: "Знакомство",
  description: "Короткий созвон",
  durationMin: 30,
};

const monday: SlotDay = {
  date: "2026-12-14",
  slots: [{ startMin: 600, endMin: 630 }],
};

const tuesday: SlotDay = {
  date: "2026-12-15",
  slots: [{ startMin: 600, endMin: 630 }],
};

const fourteenDays: SlotDay[] = Array.from({ length: 14 }, (_, offset) => {
  const date = addDays("2026-12-14", offset);

  return {
    date,
    slots: isWeekend(date) ? [] : [{ startMin: 600, endMin: 630 }],
  };
});

type StubOptions = {
  initialDays?: SlotDay[];
  slotsAfterReload: SlotDay[];
  conflict?: boolean;
  validation?: boolean;
  reloadGate?: Promise<void>;
};

function stubApi({
  initialDays = [monday, tuesday],
  slotsAfterReload,
  conflict = false,
  validation = false,
  reloadGate,
}: StubOptions) {
  let slotRequests = 0;

  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = requestPath(input);

    if (url === "/api/meeting-types") {
      return jsonResponse([meetingType]);
    }

    if (url === "/api/meeting-types/1/slots") {
      slotRequests += 1;

      if (slotRequests > 1 && reloadGate) {
        await reloadGate;
      }

      return jsonResponse(slotRequests === 1 ? initialDays : slotsAfterReload);
    }

    if (url === "/api/bookings") {
      if (conflict) {
        return jsonResponse(
          {
            error: {
              code: "SLOT_CONFLICT",
              message: "Это время уже занято",
            },
          },
          409,
        );
      }

      if (validation) {
        return jsonResponse(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Дата вне окна бронирования",
              fields: { date: "Дата вне окна бронирования" },
            },
          },
          422,
        );
      }

      return jsonResponse(
        {
          id: 1,
          meetingTypeId: 1,
          meetingTypeTitle: meetingType.title,
          date: monday.date,
          startMin: 600,
          endMin: 630,
          guestName: "Анна",
          guestContact: "anna@example.com",
          comment: "",
          status: "active",
        },
        201,
      );
    }

    throw new Error(`Неожиданный запрос: ${url}`);
  });

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderBookPage() {
  return render(
    <MemoryRouter initialEntries={["/book/1"]}>
      <Routes>
        <Route path="/book/:typeId" element={<BookPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function fillBookingForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "10:00" }));
  await user.type(await screen.findByLabelText("Имя"), "Анна");
  await user.type(screen.getByLabelText("Контакт"), "anna@example.com");
  await user.click(screen.getByRole("button", { name: "Подтвердить бронь" }));
}

describe("запись гостя", () => {
  beforeEach(() => {
    stubApi({ slotsAfterReload: [{ ...monday, slots: [] }, tuesday] });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("помечает выбранный день как текущий выбор", async () => {
    renderBookPage();

    const day = await screen.findByRole("button", { name: /14 декабря/ });

    expect(day).toHaveAttribute("aria-current", "date");
  });

  it("снимает выбор с дня, на который больше нельзя записаться", async () => {
    const user = userEvent.setup();
    renderBookPage();

    await fillBookingForm(user);
    await screen.findByText("Готово");

    const day = screen.getByRole("button", { name: /14 декабря/ });

    await waitFor(() => expect(day).toBeDisabled());
    expect(day).not.toHaveAttribute("aria-current", "date");
  });

  it("не даёт нажать устаревший слот, пока свободное время обновляется", async () => {
    let releaseReload = () => {};
    const reloadGate = new Promise<void>((resolve) => {
      releaseReload = resolve;
    });

    stubApi({
      slotsAfterReload: [{ ...monday, slots: [] }, tuesday],
      conflict: true,
      reloadGate,
    });

    const user = userEvent.setup();
    renderBookPage();

    await fillBookingForm(user);
    await screen.findByText("Время недоступно");

    expect(screen.getByRole("button", { name: "10:00" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Обновляем");

    releaseReload();
    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
  });

  it("возвращает к выбору времени, если слот устарел", async () => {
    stubApi({
      slotsAfterReload: [{ ...monday, slots: [] }, tuesday],
      validation: true,
    });

    const user = userEvent.setup();
    renderBookPage();

    await fillBookingForm(user);

    await screen.findByText("Время недоступно");
    expect(
      screen.queryByRole("button", { name: "Подтвердить бронь" }),
    ).not.toBeInTheDocument();
  });

  it("показывает подтверждение, даже если занят последний свободный слот", async () => {
    stubApi({
      initialDays: [monday],
      slotsAfterReload: [{ ...monday, slots: [] }],
    });

    const user = userEvent.setup();
    renderBookPage();

    await fillBookingForm(user);

    expect(await screen.findByText("Готово")).toBeInTheDocument();
    expect(
      screen.getByText("Знакомство · Пн, 14 декабря, 10:00–10:30"),
    ).toBeInTheDocument();
  });

  it("показывает слоты выбранного дня и переносит выбор", async () => {
    const user = userEvent.setup();
    renderBookPage();

    const monday = await screen.findByRole("button", { name: /14 декабря/ });
    const tuesday = screen.getByRole("button", { name: /15 декабря/ });

    expect(monday).toHaveAttribute("aria-current", "date");
    expect(tuesday).not.toHaveAttribute("aria-current", "date");

    await user.click(tuesday);

    expect(tuesday).toHaveAttribute("aria-current", "date");
    expect(monday).not.toHaveAttribute("aria-current", "date");
    expect(screen.getByText("Вт, 15 декабря")).toBeInTheDocument();
  });

  it("показывает 14 дней и не рендерит день вне окна", async () => {
    stubApi({
      initialDays: [
        ...fourteenDays,
        { date: addDays("2026-12-14", 14), slots: fourteenDays[0].slots },
      ],
      slotsAfterReload: fourteenDays,
    });

    renderBookPage();

    const days = await screen.findAllByRole("button", {
      name: /слотов|Выходной/,
    });

    expect(days).toHaveLength(14);
    expect(days[0]).toHaveTextContent("Пн");
    expect(days[0]).toHaveTextContent("14");
    expect(
      screen.queryByRole("button", { name: /28 декабря/ }),
    ).not.toBeInTheDocument();
  });

  it("не предлагает переключать месяцы", async () => {
    renderBookPage();

    await screen.findByRole("button", { name: /14 декабря/ });

    expect(
      screen.queryByRole("button", { name: "Предыдущий месяц" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Следующий месяц" }),
    ).not.toBeInTheDocument();
  });
});
