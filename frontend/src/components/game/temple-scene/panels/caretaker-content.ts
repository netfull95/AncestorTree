/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/caretaker-content.ts
 * @description Static dialogue content for the caretaker (cụ từ) NPC: greeting, topic menu,
 *              etiquette, real-temple directions, visitor guide, incense guidance.
 * @version 1.0.0
 * @updated 2026-12-03
 */

// TODO(content): ALL lines below are DRAFTS pending clan approval (MINI-GAME-SPEC §4
// "Lời thoại — bản nháp"). Edit the wording here; the dialogue component has no copy.

export type CaretakerTopicId = 'etiquette' | 'visit' | 'guide' | 'incense' | 'feedback';

export interface CaretakerLink {
  label: string;
  href: string;
  kind: 'map' | 'directions';
}

export interface CaretakerTopic {
  id: CaretakerTopicId;
  /** Menu label (what the player asks) */
  label: string;
  /** Short hint under the label */
  hint: string;
  /** Caretaker lines, shown as speech bubbles */
  lines: string[];
  /** Optional bullet list shown after the lines */
  list?: { term: string; detail: string }[];
  links?: CaretakerLink[];
  /** Small footnote in muted text */
  note?: string;
}

export const REAL_TEMPLE = {
  name: 'Nhà thờ họ Phan',
  address: 'Duy Tiên, Ninh Bình',
  mapUrl: 'https://maps.app.goo.gl/H6KYHHiFLridpLCx8',
  directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=20.6063881,105.97789',
} as const;

/** Greeting lines; `name` is the player's display name (may be empty). */
export function caretakerGreeting(name?: string): string[] {
  const who = name?.trim() ? `cháu ${name.trim()}` : 'cháu';
  return [
    `Chào ${who}, cháu về thăm nhà thờ họ đấy à. Các cụ vui lắm.`,
    'Cháu muốn hỏi cụ điều gì nào?',
  ];
}

export const CARETAKER_TOPICS: CaretakerTopic[] = [
  {
    id: 'etiquette',
    label: 'Cách cư xử ở nhà thờ',
    hint: 'Giữ lễ nơi thờ tự',
    lines: [
      'Nhà thờ trong trò chơi tuy là không gian ảo, nhưng vẫn là nơi thờ phụng tổ tiên, cháu ạ.',
      'Cháu nói năng nhẹ nhàng, lễ phép. Chọn trang phục cho nhân vật kín đáo, chỉnh tề.',
      'Không đùa cợt, không làm trò phản cảm trước bàn thờ và những nơi thờ tự.',
      'Trò chuyện trong phòng chat thì tôn trọng mọi người, bất kể già trẻ, gần xa. Có gì chưa phải thì nhẹ nhàng góp ý với nhau.',
    ],
  },
  {
    id: 'visit',
    label: 'Về thăm nhà thờ thật',
    hint: 'Địa chỉ và chỉ đường',
    lines: [
      'Chơi ở đây cho biết thôi, có dịp thì cháu về tận nơi thắp nén hương cho các cụ nhé.',
      `${REAL_TEMPLE.name} ở ${REAL_TEMPLE.address}. Cụ chỉ đường cho cháu bằng bản đồ đây.`,
    ],
    links: [
      { label: 'Mở Google Maps', href: REAL_TEMPLE.mapUrl, kind: 'map' },
      { label: 'Chỉ đường', href: REAL_TEMPLE.directionsUrl, kind: 'directions' },
    ],
    note: 'Ngày giỗ tổ, ngày rằm và lễ tết nhà thờ thường có việc họ. Cháu nên hỏi trước ban liên lạc dòng họ hoặc cụ từ để về đúng lúc, không bỡ ngỡ.',
  },
  {
    id: 'guide',
    label: 'Hướng dẫn tham quan',
    hint: 'Cách đi lại và các nơi trong khuôn viên',
    lines: ['Cách đi lại thì thế này, cháu nhớ nhé:'],
    list: [
      { term: 'Đi lại', detail: 'Phím mũi tên hoặc W A S D. Trên điện thoại thì kéo nút tròn bên trái.' },
      { term: 'Xoay góc nhìn', detail: 'Giữ chuột rồi kéo, hoặc vuốt nửa bên phải màn hình.' },
      { term: 'Xem đồ vật', detail: 'Đến gần rồi bấm E, hoặc nút tương tác bên phải.' },
      { term: 'Nhảy', detail: 'Phím Space.' },
      { term: 'Chào hỏi', detail: 'Phím 1 vẫy tay, 2 chắp tay chào, 3 ngồi nghỉ.' },
      { term: 'Chụp ảnh', detail: 'Phím P.' },
      { term: 'Thắp hương', detail: 'Ở cửa giữa nhà thờ, trên hiên phía đông.' },
      { term: 'Lò hóa vàng', detail: 'Góc sân phía tây nam, cạnh nhà thờ — nơi hóa vàng sau khi lễ.' },
      { term: 'Ang nước & bể cá', detail: 'Phía đông sân, trước mặt nhà thờ. Cháu cho cá ăn được đấy.' },
      { term: 'Bảng tin', detail: 'Ngay trong cổng, bên tay phải — tin tức và ảnh của dòng họ.' },
      { term: 'Bảng vàng', detail: 'Đầu hiên phía nam nhà thờ — ghi danh con cháu có thành tích.' },
      { term: 'Phòng lưu niệm', detail: 'Trong dãy nhà bếp sát tường sau — ảnh kỷ niệm và sổ lưu bút.' },
    ],
  },
  {
    id: 'incense',
    label: 'Thắp hương thế nào ạ?',
    hint: 'Các bước thắp hương',
    lines: ['Thắp hương thì cháu cứ từ từ theo thứ tự này:'],
    list: [
      { term: '1', detail: 'Sửa sang y phục cho chỉnh tề, giữ lòng thanh tịnh.' },
      { term: '2', detail: 'Thắp hương số lẻ — thường là 1 hoặc 3 nén.' },
      { term: '3', detail: 'Hai tay cầm hương ngang trán, vái 3 vái.' },
      { term: '4', detail: 'Khấn tên mình, nơi ở, và điều muốn gửi tới tổ tiên.' },
      { term: '5', detail: 'Cắm hương ngay ngắn vào bát hương.' },
    ],
    note: 'Lễ xong, cháu ra lò hóa vàng ở góc sân phía tây nam để hóa vàng nhé.',
  },
  {
    id: 'feedback',
    label: 'Góp ý với cụ từ',
    hint: 'Gửi lời nhắn tới ban quản lý',
    lines: [
      'Cháu thấy chỗ nào chưa phải, hay muốn nhắn gì tới dòng họ, cứ nói với cụ. Cụ chuyển lại cho ban quản lý.',
    ],
  },
];

export const FEEDBACK_COPY = {
  nameLabel: 'Tên của cháu',
  messageLabel: 'Lời góp ý',
  messagePlaceholder: 'Cháu muốn nhắn gì tới dòng họ?',
  contactLabel: 'Liên hệ (không bắt buộc)',
  contactPlaceholder: 'Số điện thoại hoặc email, nếu muốn được hồi âm',
  contactHint: 'Chỉ ban quản lý dòng họ xem được.',
  submit: 'Gửi góp ý',
  sending: 'Đang gửi…',
  thanks: 'Cụ nhận được rồi. Cảm ơn cháu đã góp ý, cụ sẽ chuyển lại cho ban quản lý dòng họ.',
  sendAnother: 'Gửi góp ý khác',
  genericError: 'Chưa gửi được góp ý, cháu thử lại sau nhé.',
} as const;
