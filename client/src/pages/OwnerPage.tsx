import { useSearchParams } from "react-router";
import { BookingsPanel } from "@/components/owner/BookingsPanel";
import { MeetingTypesPanel } from "@/components/owner/MeetingTypesPanel";
import { cn } from "@/lib/utils";

type Tab = "bookings" | "types";

const TABS: { key: Tab; label: string }[] = [
  { key: "bookings", label: "Предстоящие встречи" },
  { key: "types", label: "Типы встреч" },
];

export function OwnerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: Tab = searchParams.get("tab") === "types" ? "types" : "bookings";

  const setTab = (next: Tab) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Кабинет владельца
        </h1>
        <p className="text-muted-foreground">
          Типы встреч и предстоящие записи гостей.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Разделы кабинета"
        className="flex gap-1 border-b"
      >
        {TABS.map((item) => (
          <button
            key={item.key}
            id={`tab-${item.key}`}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            aria-controls={tab === item.key ? `panel-${item.key}` : undefined}
            onClick={() => setTab(item.key)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm transition-colors",
              tab === item.key
                ? "border-primary font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "bookings" ? (
          <BookingsPanel onGoToTypes={() => setTab("types")} />
        ) : (
          <MeetingTypesPanel />
        )}
      </div>
    </div>
  );
}
