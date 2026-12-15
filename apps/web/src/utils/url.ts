// Solo se permiten URLs http(s) en marcadores: bloquea javascript:, data:, etc.
export function isSafeHttpUrl(value?: string | null): value is string {
  if (!value) return false;
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

// Devuelve la URL si es http(s); en caso contrario, undefined (para href/window.open)
export function safeHref(value?: string | null): string | undefined {
  return isSafeHttpUrl(value) ? value : undefined;
}
