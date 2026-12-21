import type { Booking } from "@shared/schema";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatBookingWhen } from "@/lib/dates";

type Props = {
  booking: Booking;
  onDone: () => void;
};

export function BookingConfirmation({ booking, onDone }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Готово</CardTitle>
        <CardDescription>
          Встреча добавлена в календарь владельца.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Check className="size-4" aria-hidden="true" />
            Бронь подтверждена
          </div>
          <p className="text-sm text-muted-foreground tabular-nums">
            {booking.meetingTypeTitle} · {formatBookingWhen(booking)}
          </p>
          <Button variant="outline" size="sm" onClick={onDone}>
            Выбрать другое время
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
