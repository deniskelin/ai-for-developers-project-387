import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { LandingPage } from "@/pages/LandingPage";

function renderPage() {
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

afterEach(cleanup);

describe("главная страница", () => {
  it("объясняет сценарий и ведёт на запись", () => {
    renderPage();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Свободное время без переписки",
      }),
    ).toBeInTheDocument();

    const [primary] = screen.getAllByRole("link", {
      name: "Записаться на встречу",
    });

    expect(primary).toHaveAttribute("href", "/booking");
  });

  it("показывает шаги и условия записи", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "Как это работает" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Выберите формат")).toBeInTheDocument();
    expect(screen.getByText("Будни, 10:00–18:00")).toBeInTheDocument();
    expect(screen.getByText("14 дней вперёд")).toBeInTheDocument();
  });
});
