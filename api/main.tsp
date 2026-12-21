import "@typespec/http";

using Http;

@service(#{ title: "Календарь звонков" })
namespace CallCalendar;

/**
 * Машинные коды ошибок API. Тексты сообщений живут отдельно и могут меняться.
 */
enum ErrorCode {
  /** Ошибка валидации входных данных. HTTP 422. */
  VALIDATION_ERROR: "VALIDATION_ERROR",
  /** Синтаксически некорректный запрос, например битый JSON. HTTP 400. */
  BAD_REQUEST: "BAD_REQUEST",
  /** Тип встречи не найден. HTTP 404. */
  MEETING_TYPE_NOT_FOUND: "MEETING_TYPE_NOT_FOUND",
  /** Бронь не найдена. HTTP 404. */
  BOOKING_NOT_FOUND: "BOOKING_NOT_FOUND",
  /** Выбранный слот уже занят. HTTP 409. */
  SLOT_CONFLICT: "SLOT_CONFLICT",
  /** Неизвестный маршрут API. HTTP 404. */
  NOT_FOUND: "NOT_FOUND",
  /** Непредвиденная ошибка сервера. HTTP 500. */
  INTERNAL_ERROR: "INTERNAL_ERROR",
}

/** Ошибки полей: имя поля → первое сообщение для пользователя. */
model FieldErrors is Record<string>;

/** Тело ошибки. */
model ErrorDetail {
  code: ErrorCode;
  message: string;
  fields?: FieldErrors;
}

/**
 * Единый конверт ошибки для всех эндпоинтов.
 * HTTP-статус выбирается по коду: VALIDATION_ERROR — 422, BAD_REQUEST — 400,
 * MEETING_TYPE_NOT_FOUND / BOOKING_NOT_FOUND / NOT_FOUND — 404,
 * SLOT_CONFLICT — 409, INTERNAL_ERROR — 500.
 */
model ErrorResponse {
  error: ErrorDetail;
}

model HealthStatus {
  status: "ok";
}

model MeetingType {
  id: int32;
  title: string;
  description: string;
  durationMin: int32;
}

model CreateMeetingTypeRequest {
  /** Название типа встречи. */
  @minLength(1)
  @maxLength(100)
  title: string;

  /** Описание; отсутствие означает пустую строку. */
  @maxLength(1000)
  description?: string;

  /** Длительность в минутах: 15–120, кратно 15. */
  @minValue(15)
  @maxValue(120)
  @doc("Длительность должна быть кратна 15 минутам.")
  durationMin: int32;
}

/** Свободный интервал внутри одного дня. */
model Slot {
  /** Начало в минутах от полуночи по Europe/Moscow. */
  @minValue(0)
  @maxValue(1440)
  startMin: int32;

  /** Конец в минутах от полуночи по Europe/Moscow. */
  @minValue(0)
  @maxValue(1440)
  endMin: int32;
}

/** День окна бронирования. `slots` пуст, если день выходной или всё занято. */
model SlotDay {
  date: plainDate;
  slots: Slot[];
}

enum BookingStatus {
  active: "active",
  cancelled: "cancelled",
}

model Booking {
  id: int32;
  meetingTypeId: int32;
  meetingTypeTitle: string;
  date: plainDate;
  startMin: int32;
  endMin: int32;
  guestName: string;
  guestContact: string;
  comment: string;
  status: BookingStatus;
}

model CreateBookingRequest {
  @minValue(1)
  meetingTypeId: int32;

  date: plainDate;

  /** Начало в минутах от полуночи по Europe/Moscow; сетка 30 минут. */
  @minValue(0)
  @maxValue(1440)
  startMin: int32;

  /** Имя гостя после trim, 1–100 символов. */
  @minLength(1)
  @maxLength(100)
  guestName: string;

  /** Контакт после trim, 1–200 символов. */
  @minLength(1)
  @maxLength(200)
  guestContact: string;

  /** Комментарий после trim, до 1000 символов; отсутствие означает пустую строку. */
  @maxLength(1000)
  comment?: string;
}

model CreatedBookingResponse {
  @statusCode statusCode: 201;
  @body body: Booking;
}

model CreatedMeetingTypeResponse {
  @statusCode statusCode: 201;
  @body body: MeetingType;
}

model ValidationErrorDetail {
  code: ErrorCode.VALIDATION_ERROR;
  message: string;
  fields: FieldErrors;
}

@error
model ValidationErrorResponse {
  @statusCode statusCode: 422;
  error: ValidationErrorDetail;
}

model BadRequestDetail {
  code: ErrorCode.BAD_REQUEST;
  message: string;
}

@error
model BadRequestResponse {
  @statusCode statusCode: 400;
  error: BadRequestDetail;
}

model InternalErrorDetail {
  code: ErrorCode.INTERNAL_ERROR;
  message: string;
}

@error
model InternalErrorResponse {
  @statusCode statusCode: 500;
  error: InternalErrorDetail;
}

model MeetingTypeNotFoundDetail {
  code: ErrorCode.MEETING_TYPE_NOT_FOUND;
  message: string;
}

@error
model MeetingTypeNotFoundResponse {
  @statusCode statusCode: 404;
  error: MeetingTypeNotFoundDetail;
}

model SlotConflictDetail {
  code: ErrorCode.SLOT_CONFLICT;
  message: string;
}

@error
model SlotConflictResponse {
  @statusCode statusCode: 409;
  error: SlotConflictDetail;
}

model BookingNotFoundDetail {
  code: ErrorCode.BOOKING_NOT_FOUND;
  message: string;
}

@error
model BookingNotFoundResponse {
  @statusCode statusCode: 404;
  error: BookingNotFoundDetail;
}

model CancelledBookingResponse {
  @statusCode statusCode: 200;
  @body body: Booking;
}

@route("/health")
@get
op health(): HealthStatus;

@route("/api/meeting-types")
@get
op listMeetingTypes(): MeetingType[];

@route("/api/meeting-types")
@post
op createMeetingType(
  @body request: CreateMeetingTypeRequest,
):
  | CreatedMeetingTypeResponse
  | ValidationErrorResponse
  | BadRequestResponse
  | InternalErrorResponse;

/**
 * Свободные слоты типа встречи в окне бронирования: 14 календарных дней,
 * начиная с сегодняшнего дня по Europe/Moscow. Возвращаются все дни окна,
 * включая выходные и полностью занятые дни с пустым `slots`.
 * Кандидаты идут каждые 30 минут с 10:00, только по будням; длительность
 * слота равна `durationMin` типа встречи, и слот должен целиком влезать
 * до 18:00. Прошедшие старты и пересечения с активными бронями любого типа
 * исключены. Дни и слоты отсортированы по возрастанию.
 */
@route("/api/meeting-types/{id}/slots")
@get
op listSlots(
  @path id: int32,
):
  | SlotDay[]
  | MeetingTypeNotFoundResponse
  | BadRequestResponse
  | InternalErrorResponse;

@route("/api/bookings")
@post
op createBooking(
  @body request: CreateBookingRequest,
):
  | CreatedBookingResponse
  | ValidationErrorResponse
  | BadRequestResponse
  | MeetingTypeNotFoundResponse
  | SlotConflictResponse
  | InternalErrorResponse;

/**
 * Предстоящие встречи владельца: активные брони, у которых конец ещё не прошёл,
 * включая идущие сейчас. Сортировка — по дате и времени начала.
 */
@route("/api/bookings")
@get
op listBookings(): Booking[] | InternalErrorResponse;

/**
 * Отмена брони. Отмена меняет статус на cancelled и освобождает слот.
 * Повторная отмена уже отменённой брони идемпотентна и возвращает её же.
 */
@route("/api/bookings/{id}/cancel")
@post
op cancelBooking(
  @path id: int32,
):
  | CancelledBookingResponse
  | BookingNotFoundResponse
  | BadRequestResponse
  | InternalErrorResponse;
