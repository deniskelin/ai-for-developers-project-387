import { Link } from "react-router";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <div className="space-y-4">
      <p className="text-muted-foreground">Страница не найдена</p>
      <Button variant="ghost" size="sm" asChild>
        <Link to="/">← На главную</Link>
      </Button>
    </div>
  );
}
