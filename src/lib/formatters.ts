export const UNAVAILABLE = 'unavailable';

export function formatSourceName(source: string | undefined | null): string {
  if (!source) {
    return UNAVAILABLE;
  }
  return source.replace(/_/g, ' ');
}

export function formatPercent(value: number | undefined | null, digits = 0): string {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return UNAVAILABLE;
  }
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatNumber(value: number | undefined | null, digits = 0): string {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return UNAVAILABLE;
  }
  return value.toLocaleString(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}

export function formatMs(value: number | undefined | null): string {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return UNAVAILABLE;
  }
  return `${value.toFixed(value >= 100 ? 0 : 2)} ms`;
}

export function formatRate(value: number | undefined | null): string {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return UNAVAILABLE;
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)} events/s`;
}

export function formatCount(value: number | undefined | null): string {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return UNAVAILABLE;
  }
  return Math.round(value).toLocaleString();
}

export function hostOnly(url: string | undefined | null): string {
  if (!url) {
    return UNAVAILABLE;
  }
  try {
    return new URL(url).host;
  } catch {
    return url.replace(/^https?:\/\//, '').split('/')[0] || UNAVAILABLE;
  }
}

export function truncateMiddle(value: string, maxLength = 34): string {
  if (value.length <= maxLength) {
    return value;
  }
  const left = Math.ceil((maxLength - 3) / 2);
  const right = Math.floor((maxLength - 3) / 2);
  return `${value.slice(0, left)}...${value.slice(value.length - right)}`;
}

export function severityClass(value: number | undefined | null): string {
  if (typeof value !== 'number') {
    return 'unknown';
  }
  if (value >= 0.92) {
    return 'critical';
  }
  if (value >= 0.78) {
    return 'high';
  }
  if (value >= 0.65) {
    return 'medium';
  }
  return 'low';
}
