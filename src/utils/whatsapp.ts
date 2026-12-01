export function normalizeWhatsappNumber(raw?: string | null): string {
  if (!raw) return '';
  const digits = raw.replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8') && digits.length >= 9 && digits.length <= 13) {
    return `62${digits}`;
  }
  return digits;
}

export function formatWhatsappDisplay(raw?: string | null): string {
  const norm = normalizeWhatsappNumber(raw);
  if (!norm) return '-';
  if (norm.startsWith('62') && norm.length >= 10) {
    return `+${norm.slice(0, 2)} ${norm.slice(2, 5)}-${norm.slice(5, 9)}-${norm.slice(9)}`;
  }
  return `+${norm}`;
}

export function buildWhatsAppUrl(rawPhone?: string | null, prefilledMessage?: string): string {
  const normalized = normalizeWhatsappNumber(rawPhone);
  if (!normalized) return '';
  const base = `https://wa.me/${normalized}`;
  if (!prefilledMessage) return base;
  return `${base}?text=${encodeURIComponent(prefilledMessage)}`;
}
