const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

export function formatIDR(amount: number, opts?: { compact?: boolean; signed?: boolean }): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const prefix = opts?.signed && safe > 0 ? '+' : '';

  if (opts?.compact) {
    const abs = Math.abs(safe);
    const sign = safe < 0 ? '-' : prefix;
    if (abs >= 1_000_000_000) {
      const val = (abs / 1_000_000_000).toFixed(abs % 1_000_000_000 === 0 ? 0 : 1);
      return `${sign}Rp ${val} M`;
    }
    if (abs >= 1_000_000) {
      const val = (abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1);
      return `${sign}Rp ${val} jt`;
    }
    if (abs >= 1_000) {
      const val = (abs / 1_000).toFixed(0);
      return `${sign}Rp ${val} rb`;
    }
  }

  return `${prefix}${idrFormatter.format(safe)}`;
}

export function formatNumberID(amount: number): string {
  return numberFormatter.format(Math.round(amount));
}

export function formatBpsPercent(bps: number, decimals = 1): string {
  return `${(bps / 100).toFixed(decimals)}%`;
}
