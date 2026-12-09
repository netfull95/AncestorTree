/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/ritual/prayer-lines.ts
 * @description Lời khấn ngắn hiện trong bóng thoại khi vái / quỳ lạy ở nhà thờ họ. Multiplayer
 *              chỉ gửi chỉ số (index) của câu trong danh sách này, không bao giờ gửi văn bản tự do —
 *              vì vậy chỉ được THÊM câu vào cuối danh sách, không đổi thứ tự / xóa giữa chừng.
 * @version 1.0.0
 * @updated 2026-12-09
 */

// TODO(clan review): Ban liên lạc họ Phan duyệt lại lời lẽ các câu khấn trước khi công bố.
export const PRAYER_LINES: readonly string[] = [
  'Con cầu mong gia đình bình an, mạnh khỏe.',
  'Con cháu xin ghi nhớ công đức tổ tiên.',
  'Cầu cho con cháu hiếu thảo, thuận hòa.',
  'Nhớ ơn các cụ đã vun đắp cội nguồn.',
  'Mong năm mới an khang, hạnh phúc.',
  'Con xin sống tử tế, không phụ lòng ông bà.',
  'Uống nước nhớ nguồn, con xin thành kính tri ân.',
  'Mong họ Phan ta đời đời đoàn kết, yêu thương.',
  'Mong ông bà, cha mẹ luôn mạnh khỏe, sống lâu.',
  'Con xin chăm chỉ học hành, làm rạng danh dòng họ.',
  'Cầu cho anh em trong họ luôn đùm bọc lẫn nhau.',
  'Con kính cẩn tưởng nhớ các bậc tiền nhân.',
  'Con cháu dù đi xa vẫn nhớ đường về quê cha đất tổ.',
  'Cầu cho quê hương yên vui, mùa màng tươi tốt.',
  'Con xin giữ gìn nếp nhà và gia phong của họ.',
  'Mong mọi người trong nhà luôn vui vẻ, đầm ấm.',
  'Con biết ơn tổ tiên đã cho con cội rễ, hình hài.',
  'Cầu cho các cháu nhỏ lớn khôn, ngoan ngoãn.',
  'Mong mỗi lần về thăm nhà thờ, họ hàng thêm gắn bó.',
  'Con xin sống thật thà, siêng năng như lời ông bà dạy.',
];

/** true when `v` is a valid index into PRAYER_LINES (used to validate remote payloads). */
export function isPrayerLineId(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < PRAYER_LINES.length;
}

/** Random line id, avoiding `previous` so consecutive rituals show different wishes. */
export function randomPrayerLineId(previous: number | null = null): number {
  const n = PRAYER_LINES.length;
  if (n <= 1) return 0;
  let id = Math.floor(Math.random() * n);
  if (id === previous) id = (id + 1 + Math.floor(Math.random() * (n - 1))) % n;
  return id;
}
