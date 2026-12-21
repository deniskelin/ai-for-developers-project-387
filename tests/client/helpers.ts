export function jsonResponse(body: unknown, status = 200): Response {
  const text = JSON.stringify(body);

  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "Content-Type": "application/json" }),
    json: async () => JSON.parse(text),
    text: async () => text,
  } as unknown as Response;
}

/** Путь запроса независимо от того, чем вызван fetch: строкой или Request. */
export function requestPath(input: RequestInfo | URL): string {
  if (input instanceof Request) {
    return new URL(input.url).pathname;
  }

  if (input instanceof URL) {
    return input.pathname;
  }

  return new URL(input, "http://localhost").pathname;
}
