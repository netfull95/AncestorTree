/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/joss-paper-content.ts
 * @description Content for the joss-paper burning (hóa vàng) ritual: offering items,
 *              tradition cards shown while burning, and the web sources they were compiled from.
 *              Folk-practice summary — pending review by the clan (MINI-GAME-SPEC §4).
 * @version 1.0.0
 * @updated 2026-12-03
 */

export type JossItemId = 'giay-vang' | 'giay-bac' | 'vang-thoi' | 'tien-am-phu' | 'quan-ao-giay';

export interface JossItem {
  id: JossItemId;
  name: string;
  description: string;
  /** Visual used by the 3D ritual */
  shape: 'sheet' | 'ingot' | 'clothes';
  color: string;
  accent: string;
}

export const JOSS_ITEMS: JossItem[] = [
  {
    id: 'giay-vang',
    name: 'Giấy tiền vàng',
    description: 'Tờ giấy dán lá kim màu vàng ở giữa, tượng trưng cho vàng.',
    shape: 'sheet',
    color: '#f2e6c8',
    accent: '#e8b634',
  },
  {
    id: 'giay-bac',
    name: 'Giấy tiền bạc',
    description: 'Tờ giấy dán lá kim màu bạc, tượng trưng cho bạc.',
    shape: 'sheet',
    color: '#f2e6c8',
    accent: '#c4c8cc',
  },
  {
    id: 'vang-thoi',
    name: 'Vàng thỏi',
    description: 'Giấy gấp thành thỏi vàng, thỏi bạc như tiền thời xưa, mong con cháu sung túc.',
    shape: 'ingot',
    color: '#e8b634',
    accent: '#c8282c',
  },
  {
    id: 'tien-am-phu',
    name: 'Tiền âm phủ',
    description: 'Tiền giấy mô phỏng tiền tệ, gửi tới người đã khuất.',
    shape: 'sheet',
    color: '#d8c49a',
    accent: '#3c6e5a',
  },
  {
    id: 'quan-ao-giay',
    name: 'Quần áo giấy',
    description: 'Áo quần, giày dép bằng giấy, gửi đồ dùng cho tổ tiên ở cõi âm.',
    shape: 'clothes',
    color: '#3c5aa0',
    accent: '#e8b634',
  },
];

export interface TraditionCard {
  title: string;
  body: string;
}

export const TRADITION_CARDS: TraditionCard[] = [
  {
    title: 'Hóa vàng là gì?',
    body: 'Hóa vàng là đốt tiền vàng mã và đồ dùng bằng giấy mô phỏng (quần áo, nhà cửa, xe cộ…) để gửi tới tổ tiên, người đã khuất.',
  },
  {
    title: 'Nguồn gốc',
    body: 'Theo nhiều tài liệu dân gian, tục đốt đồ mã ra đời để thay cho việc chôn theo đồ vật thật cùng người đã mất.',
  },
  {
    title: 'Khi nào hóa vàng?',
    body: 'Sau Tết Nguyên đán (thường mùng 3 hoặc mùng 7, gọi là lễ tiễn ông bà), rằm tháng Bảy, ngày giỗ, và rằm, mùng một hằng tháng.',
  },
  {
    title: 'Nghi thức',
    body: 'Con cháu thắp hương, khấn xin phép tổ tiên rồi mới hóa vàng. Vàng mã của thần linh được hóa trước, của gia tiên hóa sau.',
  },
  {
    title: 'Đôi mía tiễn ông bà',
    body: 'Dân gian coi đôi mía trên ban thờ ngày Tết như chiếc đòn gánh để tổ tiên gánh tiền vàng, đồ mã trở về.',
  },
  {
    title: 'Tâm thành là chính',
    body: 'Không nên đốt vàng mã quá nhiều, xa hoa. Nhà nước khuyến nghị hạn chế đốt vàng mã ở nơi thờ tự, lễ hội. Hóa vàng trong game không tạo khói, là một cách tưởng nhớ tổ tiên thân thiện với môi trường.',
  },
];

export const JOSS_SOURCES: { label: string; url: string }[] = [
  { label: 'VOH — Tìm hiểu về lễ hóa vàng mùng 3 Tết', url: 'https://voh.com.vn/thuong-thuc/le-hoa-vang-513164.html' },
  {
    label: 'Gia đình & Xã hội — Hóa vàng thế nào cho đúng cách',
    url: 'https://giadinh.suckhoedoisong.vn/hoa-vang-the-nao-cho-dung-cach-va-nhung-dieu-kieng-ky-1722508300005326.htm',
  },
  {
    label: 'Happynest — Cách hóa vàng đúng chuẩn',
    url: 'https://happynest.vn/doi-song/100092324/cach-hoa-vang-dung-chuan-va-nhung-dieu-kieng-ky-can-tranh-trong-phong-tuc-viet',
  },
  {
    label: 'LawNet — Hóa vàng là gì?',
    url: 'https://lawnet.vn/laws/hoa-vang-la-gi-ngay-dep-hoa-vang-nam-2025-hoa-vang-gay-hoa-hoan-thi-bi-xu-ly-nhu-the-nao-359102-198794.html',
  },
  { label: 'Đồ cúng tâm linh — Các loại tiền vàng mã', url: 'https://docungtamlinh.com.vn/cac-loai-tien-vang-ma/' },
  {
    label: 'Bộ VHTTDL — Khuyến nghị không đốt đồ mã, vàng mã ở cơ sở thờ tự',
    url: 'https://bvhttdl.gov.vn/khuyen-nghi-khong-dot-do-ma-vang-ma-trong-cac-co-so-tho-tu-di-tich-va-le-hoichuyen-bien-tu-nhan-thuc-den-hanh-dong-20191024091349218.htm',
  },
];

/** Seconds between two offerings entering the furnace. */
export const ITEM_BURN_SECONDS = 2.4;
/** Extra seconds for the fire to die down after the last offering. */
export const FIRE_TAIL_SECONDS = 2.5;
