import "@fontsource-variable/inter";
import { Link, NavLink, Route, Routes } from "react-router";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";
import { BookPage } from "@/pages/BookPage";
import { GuestPage } from "@/pages/GuestPage";
import { LandingPage } from "@/pages/LandingPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { OwnerPage } from "@/pages/OwnerPage";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "text-muted-foreground transition-colors hover:text-foreground",
    isActive && "font-medium text-foreground",
  );

export function App() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <Link to="/" className="font-semibold tracking-tight">
            Календарь звонков
          </Link>
          <div className="flex items-center gap-5">
            <nav className="flex gap-5 text-sm">
              <NavLink to="/booking" className={navLinkClass}>
                Записаться
              </NavLink>
              <NavLink to="/owner" className={navLinkClass}>
                Владелец
              </NavLink>
            </nav>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-10">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/booking" element={<GuestPage />} />
          <Route path="/book/:typeId" element={<BookPage />} />
          <Route path="/owner" element={<OwnerPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}
