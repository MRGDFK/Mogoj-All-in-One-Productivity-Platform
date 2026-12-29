interface ErrorReport {
  user?: { id?: string | number };
  request?: { url?: string };
  exception?: { values?: { type?: string; value?: string }[] };
  breadcrumbs?: unknown;
  extra?: unknown;
  server_name?: unknown;
}

/** Error messages quote what they choked on: JSON errors in "double quotes", database errors in full. */
function cleanMessage(type: string | undefined, message: string): string {
  if (type?.startsWith("Prisma")) return message.match(/Invalid `[\w.()]+` invocation/)?.[0] ?? type;
  return message.replace(/"[\s\S]*"/g, '"…"').replace(/[^\s@"'<>]+@[^\s@"'<>]+\.\w+/g, "<email>");
}

/** Last stop before a crash report leaves for Sentry: drops what the user wrote and who they are, except their ID. */
export function cleanErrorReport<E extends ErrorReport>(event: E): E {
  const clean = { ...event };
  delete clean.breadcrumbs;
  delete clean.extra;
  delete clean.server_name;
  if (event.user) clean.user = { id: event.user.id };
  if (event.request) clean.request = { url: event.request.url?.replace(/[?#].*$/, "") };
  if (event.exception) {
    const values = event.exception.values?.map((e) => ({ ...e, value: e.value && cleanMessage(e.type, e.value) }));
    clean.exception = { ...event.exception, values };
  }
  return clean;
}
