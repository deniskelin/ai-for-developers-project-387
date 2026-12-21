import type { Booking, MeetingType } from "@shared/schema";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { OwnerPage } from "@/pages/OwnerPage";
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

const anna: Booking = {
  id: 1,
  meetingTypeId: intro.id,
  meetingTypeTitle: intro.title,
  date: "2026-12-14",
  startMin: 600,
  endMin: 630,
  guestName: "Анна",
  guestContact: "anna@example.com",
  comment: "",
  status: "active",
};

const maria: Booking = {
  ...anna,
  id: 2,
  meetingTypeId: deep.id,
  meetingTypeTitle: deep.title,
  date: "2026-12-15",
  startMin: 600,
  endMin: 660,
  guestName: "Мария",
  guestContact: "maria@example.com",
};

function LocationProbe() {
  const location = useLocation();

  return (
    <output data-testid="location">
      {location.pathname}
      {location.search}
    </output>
  );
}

function stubApi() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const path = requestPath(input);

      if (path === "/api/bookings") {
        return jsonResponse([anna, maria]);
      }

      if (path === "/api/meeting-types") {
        return jsonResponse([intro, deep]);
      }

      throw new Error(`Неожиданный запрос: ${path}`);
    }),
  );
}

function renderOwnerPage() {
  return render(
    <MemoryRouter initialEntries={["/owner"]}>
      <Routes>
        <Route
          path="/owner"
          element={
            <>
              <LocationProbe />
              <OwnerPage />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

function typeFilter(): HTMLSelectElement {
  return screen.getByRole("combobox", {
    name: "Тип встречи",
  }) as HTMLSelectElement;
}

function storageSnapshot() {
  return {
    localStorage: Object.fromEntries(
      Array.from({ length: localStorage.length }, (_, index) => {
        const key = localStorage.key(index);
        return [key, key === null ? null : localStorage.getItem(key)];
      }),
    ),
    sessionStorage: Object.fromEntries(
      Array.from({ length: sessionStorage.length }, (_, index) => {
        const key = sessionStorage.key(index);
        return [key, key === null ? null : sessionStorage.getItem(key)];
      }),
    ),
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

it("не пишет выбранный тип в URL и сбрасывает его при переходе между вкладками", async () => {
  stubApi();
  const user = userEvent.setup();

  renderOwnerPage();

  await screen.findByRole("combobox", { name: "Тип встречи" });
  expect(screen.getByTestId("location")).toHaveTextContent("/owner");
  const storageBefore = storageSnapshot();

  await user.selectOptions(typeFilter(), String(deep.id));

  expect(typeFilter()).toHaveValue(String(deep.id));
  expect(screen.getByTestId("location")).toHaveTextContent("/owner");
  expect(screen.getByTestId("location")).not.toHaveTextContent("type");
  expect(storageSnapshot()).toEqual(storageBefore);

  await user.click(screen.getByRole("tab", { name: "Типы встреч" }));

  expect(screen.getByTestId("location")).toHaveTextContent("/owner?tab=types");

  await user.click(screen.getByRole("tab", { name: "Предстоящие встречи" }));

  await screen.findByRole("combobox", { name: "Тип встречи" });
  expect(typeFilter()).toHaveValue("");
  expect(screen.getByTestId("location")).toHaveTextContent(
    "/owner?tab=bookings",
  );
  expect(screen.getAllByText("Анна").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Мария").length).toBeGreaterThan(0);
});

it("сбрасывает выбранный тип при повторном открытии страницы", async () => {
  stubApi();
  const user = userEvent.setup();

  const first = renderOwnerPage();

  await screen.findByRole("combobox", { name: "Тип встречи" });
  await user.selectOptions(typeFilter(), String(deep.id));
  expect(typeFilter()).toHaveValue(String(deep.id));

  first.unmount();
  vi.unstubAllGlobals();
  stubApi();
  renderOwnerPage();

  await screen.findByRole("combobox", { name: "Тип встречи" });
  await waitFor(() => {
    expect(typeFilter()).toHaveValue("");
  });
});
