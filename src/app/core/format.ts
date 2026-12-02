const number = new Intl.NumberFormat('vi-VN');
const oneDecimal = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

/** 2115000 -> "2.115.000 đ" */
export const formatVnd = (amount: number): string => `${number.format(amount)} đ`;

/** 277400000 -> "277,4 triệu đ" */
export const formatMillion = (amount: number): string =>
  `${oneDecimal.format(amount / 1_000_000)} triệu đ`;

/** "2024-03-01" hoặc "2024-03-01T08:30:00" -> "01/03/2024" (không qua Date để khỏi lệch múi giờ) */
export const formatDate = (iso: string): string => {
  const [year, month, day] = iso.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
};

/** "2026-11-28T08:15:00" -> "28/11/2026 08:15" */
export const formatDateTime = (iso: string): string => `${formatDate(iso)} ${iso.slice(11, 16)}`;

/** Ngày hôm nay theo giờ máy, dạng yyyy-MM-dd (dùng cho ô chọn ngày). */
export const todayIso = (): string => new Date().toLocaleDateString('en-CA');
