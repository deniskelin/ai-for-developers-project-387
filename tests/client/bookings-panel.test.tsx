import type { Booking, MeetingType } from "@shared/schema";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookingsPanel } from "@/components/owner/BookingsPanel";
import { jsonResponse, requestPath } from "./helpers";

const intro: MeetingType = {
  id: 1,
  title: "Знакомство",
  description: "Короткий созвон",
  durationMin: 30,
};

const deep: MeetingType = {
  id: 2,
  title: "Глубокий разбор",
  description: "Подробное обсуждение",
  durationMin: 60,
};

const retro: MeetingType = {
  id: 3,
  title: "Ретро",
  description: "Итоги недели",
  durationMin: 45,
};

const anna: Booking = {
  id: 1,
  meetingTypeId: intro.id,
  meetingTypeTitle: intro.title,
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

const maria: Booking = {
  ...anna,
  id: 3,
  meetingTypeId: deep.id,
  meetingTypeTitle: deep.title,
  date: "2026-12-16",
  startMin: 660,
  endMin: 720,
  guestName: "Мария",
  guestContact: "maria@example.com",
  comment: "",
};

type StubOptions = {
  bookings?: Booking[];
  meetingTypes?: MeetingType[];
  failBookings?: boolean;
  failMeetingTypes?: boolean;
  failCancel?: boolean;
};

function apiErrorResponse(message: string) {
  return jsonResponse(
    {
      error: {
        code: "INTERNAL_ERROR",
        message,
      },
    },
    500,
  );
}

function stubApi({
  bookings = [],
  meetingTypes = [],
  failBookings = false,
  failMeetingTypes = false,
  failCancel = false,
}: StubOptions = {}) {
  const state = {
    bookings,
    meetingTypes,
    failBookings,
    failMeetingTypes,
    failCancel,
  };

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const path = requestPath(input);

      if (path === "/api/bookings") {
        if (state.failBookings) {
          return apiErrorResponse("Не удалось загрузить брони");
        }

        return jsonResponse(state.bookings);
      }

      if (path === "/api/meeting-types") {
        if (state.failMeetingTypes) {
          return apiErrorResponse("Не удалось загрузить типы");
        }

        return jsonResponse(state.meetingTypes);
      }

      const cancelMatch = /^\/api\/bookings\/(\d+)\/cancel$/.exec(path);

      if (cancelMatch) {
        if (state.failCancel) {
          return apiErrorResponse("Не удалось отменить бронь");
        }

        const id = Number(cancelMatch[1]);
        const cancelled = state.bookings.find((booking) => booking.id === id);

        state.bookings = state.bookings.filter((booking) => booking.id !== id);

        return jsonResponse({ ...cancelled, status: "cancelled" });
      }

      throw new Error(`Неожиданный запрос: ${path}`);
    }),
  );

  return {
    showBookings(next: Booking[]) {
      state.bookings = next;
    },
    showMeetingTypes(next: MeetingType[]) {
      state.meetingTypes = next;
    },
    failBookings(value: boolean) {
      state.failBookings = value;
    },
    failMeetingTypes(value: boolean) {
      state.failMeetingTypes = value;
    },
    failCancel(value: boolean) {
      state.failCancel = value;
    },
  };
}

function renderPanel(onGoToTypes = () => {}) {
  return render(<BookingsPanel onGoToTypes={onGoToTypes} />);
}

function typeFilter(): HTMLSelectElement {
  return screen.getByRole("combobox", {
    name: "Тип встречи",
  }) as HTMLSelectElement;
}

async function waitForPanel() {
  await screen.findByRole("combobox", { name: "Тип встречи" });

  return typeFilter();
}

function expectVisibleGuest(name: string) {
  expect(screen.getAllByText(name).length).toBeGreaterThan(0);
}

function expectHiddenGuest(name: string) {
  expect(screen.queryByText(name)).not.toBeInTheDocument();
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("фильтр предстоящих встреч по типу", () => {
  it("по умолчанию выбирает «Все типы» и показывает все брони с общим счётчиком", async () => {
    stubApi({
      bookings: [anna, maria, peter],
      meetingTypes: [intro, deep, retro],
    });

    renderPanel();

    const filter = await waitForPanel();

    expect(filter).toHaveValue("");
    expect(
      Array.from(filter.options).map((option) => option.textContent),
    ).toEqual(["Все типы", "Знакомство", "Глубокий разбор", "Ретро"]);
    expect(screen.getByText("Записей: 3")).toBeInTheDocument();
    expectVisibleGuest("Анна");
    expectVisibleGuest("Мария");
    expectVisibleGuest("Пётр");
  });

  it("выбирает тип и возвращается ко всем броням, сохраняя порядок", async () => {
    const daniil: Booking = {
      ...anna,
      id: 4,
      date: "2026-12-17",
      guestName: "Даниил",
      guestContact: "daniil@example.com",
    };
    stubApi({
      bookings: [maria, anna, daniil],
      meetingTypes: [intro, deep, retro],
    });
    const user = userEvent.setup();

    renderPanel();
    const filter = await waitForPanel();

    await user.selectOptions(filter, String(intro.id));

    expect(filter).toHaveValue(String(intro.id));
    expect(screen.getByText("Записей: 2")).toBeInTheDocument();
    expectVisibleGuest("Анна");
    expectVisibleGuest("Даниил");
    expectHiddenGuest("Мария");
    const annas = screen.getAllByText("Анна");
    const daniils = screen.getAllByText("Даниил");
    expect(
      annas[0].compareDocumentPosition(daniils[0]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    await user.selectOptions(filter, "");

    expect(filter).toHaveValue("");
    expect(screen.getByText("Записей: 3")).toBeInTheDocument();
    expectVisibleGuest("Анна");
    expectVisibleGuest("Даниил");
    expectVisibleGuest("Мария");
  });

  it("сопоставляет брони с выбранным типом по идентификатору, а не по названию", async () => {
    const staleTitleBooking: Booking = {
      ...maria,
      meetingTypeTitle: intro.title,
    };
    stubApi({
      bookings: [anna, staleTitleBooking],
      meetingTypes: [intro, { ...deep, title: "Знакомство" }],
    });
    const user = userEvent.setup();

    renderPanel();
    const filter = await waitForPanel();

    await user.selectOptions(filter, String(deep.id));

    expect(screen.getByText("Записей: 1")).toBeInTheDocument();
    expectVisibleGuest("Мария");
    expectHiddenGuest("Анна");
  });

  it("показывает пустое состояние выбранного типа и возвращает ко всем броням двумя способами", async () => {
    stubApi({
      bookings: [anna, maria],
      meetingTypes: [intro, deep, retro],
    });
    const user = userEvent.setup();

    renderPanel();
    const filter = await waitForPanel();

    await user.selectOptions(filter, String(retro.id));

    expect(filter).toHaveValue(String(retro.id));
    expect(screen.getByText("Записей: 0")).toBeInTheDocument();
    expect(
      screen.getByText("У этого типа встречи пока нет записей"),
    ).toBeInTheDocument();
    expectHiddenGuest("Анна");
    expectHiddenGuest("Мария");

    await user.click(screen.getByRole("button", { name: "Показать все типы" }));

    expect(filter).toHaveValue("");
    expect(screen.getByText("Записей: 2")).toBeInTheDocument();
    expectVisibleGuest("Анна");
    expectVisibleGuest("Мария");

    await user.selectOptions(filter, String(retro.id));
    expect(
      screen.getByText("У этого типа встречи пока нет записей"),
    ).toBeInTheDocument();

    await user.selectOptions(filter, "");

    expect(
      screen.queryByText("У этого типа встречи пока нет записей"),
    ).not.toBeInTheDocument();
    expectVisibleGuest("Анна");
    expectVisibleGuest("Мария");
  });

  it("обновляет брони и типы встреч, сохраняя выбранный тип и показывая новые варианты", async () => {
    const api = stubApi({
      bookings: [anna, maria],
      meetingTypes: [intro, deep],
    });
    const user = userEvent.setup();

    renderPanel();
    const filter = await waitForPanel();

    await user.selectOptions(filter, String(intro.id));

    const newType: MeetingType = {
      id: 4,
      title: "Созвон с командой",
      description: "",
      durationMin: 30,
    };
    const newBooking: Booking = {
      ...anna,
      id: 5,
      date: "2026-12-18",
      guestName: "Ольга",
      guestContact: "olga@example.com",
    };
    api.showMeetingTypes([intro, deep, newType]);
    api.showBookings([anna, maria, newBooking]);

    await user.click(screen.getByRole("button", { name: "Обновить" }));

    await waitFor(() => {
      expect(typeFilter()).toHaveValue(String(intro.id));
    });
    expect(
      Array.from(typeFilter().options).map((option) => option.textContent),
    ).toEqual([
      "Все типы",
      "Знакомство",
      "Глубокий разбор",
      "Созвон с командой",
    ]);
    expect(screen.getByText("Записей: 2")).toBeInTheDocument();
    expectVisibleGuest("Анна");
    expectVisibleGuest("Ольга");
    expectHiddenGuest("Мария");
  });

  it("сбрасывает выбор на «Все типы», если выбранный тип исчез после обновления", async () => {
    const api = stubApi({
      bookings: [anna, maria],
      meetingTypes: [intro, deep],
    });
    const user = userEvent.setup();

    renderPanel();
    const filter = await waitForPanel();

    await user.selectOptions(filter, String(deep.id));
    expect(filter).toHaveValue(String(deep.id));

    api.showMeetingTypes([intro]);

    await user.click(screen.getByRole("button", { name: "Обновить" }));

    await waitFor(() => {
      expect(typeFilter()).toHaveValue("");
    });
    expect(screen.getByText("Записей: 2")).toBeInTheDocument();
    expectVisibleGuest("Анна");
    expectVisibleGuest("Мария");
  });

  it("показывает ошибку загрузки любого из списков и загружает оба по «Повторить»", async () => {
    const cases = [
      { failBookings: true, failMeetingTypes: false },
      { failBookings: false, failMeetingTypes: true },
    ];

    for (const options of cases) {
      const api = stubApi({
        bookings: [anna],
        meetingTypes: [intro],
        ...options,
      });
      const user = userEvent.setup();

      const { unmount } = renderPanel();

      expect(
        await screen.findByText("Не удалось загрузить встречи"),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("combobox", { name: "Тип встречи" }),
      ).not.toBeInTheDocument();

      api.failBookings(false);
      api.failMeetingTypes(false);

      await user.click(screen.getByRole("button", { name: "Повторить" }));

      expect(
        await screen.findByRole("combobox", { name: "Тип встречи" }),
      ).toBeInTheDocument();
      expect(
        Array.from(typeFilter().options).map((option) => option.textContent),
      ).toEqual(["Все типы", "Знакомство"]);
      expect(screen.getByText("Записей: 1")).toBeInTheDocument();
      expectVisibleGuest("Анна");

      unmount();
      vi.unstubAllGlobals();
    }
  });

  it("показывает общее пустое состояние при отсутствии броней и выбранных «Все типы»", async () => {
    const onGoToTypes = vi.fn();
    stubApi({
      bookings: [],
      meetingTypes: [intro, deep],
    });
    const user = userEvent.setup();

    renderPanel(onGoToTypes);

    expect(await screen.findByText("Пока нет записей")).toBeInTheDocument();
    expect(
      screen.queryByText("У этого типа встречи пока нет записей"),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Перейти к типам встреч" }),
    );
    expect(onGoToTypes).toHaveBeenCalledTimes(1);
  });
});

describe("отмена брони при выбранном типе", () => {
  it("после отмены последней брони типа показывает пустое состояние этого типа", async () => {
    stubApi({
      bookings: [anna, maria],
      meetingTypes: [intro, deep],
    });
    const user = userEvent.setup();

    renderPanel();
    const filter = await waitForPanel();

    await user.selectOptions(filter, String(deep.id));

    expect(screen.getByText("Записей: 1")).toBeInTheDocument();
    expectVisibleGuest("Мария");

    await user.click(screen.getAllByRole("button", { name: "Отменить" })[0]);
    await user.click(screen.getAllByRole("button", { name: "Да" })[0]);

    await waitFor(() => {
      expect(screen.getByText("Записей: 0")).toBeInTheDocument();
    });
    expect(filter).toHaveValue(String(deep.id));
    expect(
      screen.getByText("У этого типа встречи пока нет записей"),
    ).toBeInTheDocument();
    expectHiddenGuest("Мария");
    expectHiddenGuest("Анна");
  });

  it("сбрасывает незавершённое подтверждение отмены при смене фильтра", async () => {
    stubApi({
      bookings: [anna, maria],
      meetingTypes: [intro, deep],
    });
    const user = userEvent.setup();

    renderPanel();
    const filter = await waitForPanel();

    await user.click(screen.getAllByRole("button", { name: "Отменить" })[0]);

    expect(screen.getAllByText("Точно отменить?")).not.toHaveLength(0);

    await user.selectOptions(filter, String(deep.id));

    expect(screen.queryByText("Точно отменить?")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Да" }),
    ).not.toBeInTheDocument();
    expect(filter).toHaveValue(String(deep.id));
    expectVisibleGuest("Мария");
    expectHiddenGuest("Анна");

    await user.selectOptions(filter, "");

    expect(screen.queryByText("Точно отменить?")).not.toBeInTheDocument();
    expect(filter).toHaveValue("");
    expect(screen.getByText("Записей: 2")).toBeInTheDocument();
    expectVisibleGuest("Анна");
    expectVisibleGuest("Мария");
  });

  it("ошибка отмены показывается отдельным алертом и не сбрасывает фильтр", async () => {
    stubApi({
      bookings: [anna, maria],
      meetingTypes: [intro, deep],
      failCancel: true,
    });
    const user = userEvent.setup();

    renderPanel();
    const filter = await waitForPanel();

    await user.selectOptions(filter, String(deep.id));
    await user.click(screen.getAllByRole("button", { name: "Отменить" })[0]);
    await user.click(screen.getAllByRole("button", { name: "Да" })[0]);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Не удалось отменить бронь",
    );
    expect(filter).toHaveValue(String(deep.id));
    expect(screen.getByText("Записей: 1")).toBeInTheDocument();
    expectVisibleGuest("Мария");
    expectHiddenGuest("Анна");
  });
});
