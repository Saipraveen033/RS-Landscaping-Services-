export interface SharePayload {
  title: string;
  text: string;
  url?: string;
}

export async function shareContent(
  payload: SharePayload
): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const url = payload.url || (typeof window !== 'undefined' ? window.location.href : '');
  const shareText = `${payload.text}${url ? `\n${url}` : ''}`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: url || undefined,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(shareText);
      return 'copied';
    } catch {
      // ignore clipboard denial
    }
  }

  return 'failed';
}
