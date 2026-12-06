export function json(data: unknown, init?: ResponseInit): Response {
  return Response.json(data, {
    ...init,
    headers: {
      "cache-control": "private, no-store",
      ...(init?.headers ?? {}),
    },
  });
}