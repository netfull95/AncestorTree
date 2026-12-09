/**
 * @project AncestorTree
 * @file src/app/(clan)/ho-phan/ho-phan-content.ts
 * @description Editable static content for the "Họ Phan làng Điệp Sơn" clan landing page.
 *              Every item marked `placeholder: true` is waiting for real content from the clan.
 * @version 1.0.0
 * @updated 2026-12-08
 */

// ─────────────────────────────────────────────────────────────────────────────
// HOW TO UPDATE: replace the text below with real content, then set
// `placeholder: false` (or delete the flag). Placeholder items render with a
// small "Đang cập nhật" marker so visitors know the content is provisional.
// ─────────────────────────────────────────────────────────────────────────────

export interface TimelineMilestone {
  /** Short label for the period, e.g. "Thế kỷ XVI" or "1995"; empty string hides the badge */
  period: string;
  title: string;
  description: string;
  placeholder?: boolean;
}

export interface AnnualCeremony {
  name: string;
  /** Lunar/solar date text, e.g. "Ngày 10 tháng Ba âm lịch" */
  date: string;
  description: string;
  placeholder?: boolean;
}

export interface TempleInfo {
  name: string;
  address: string;
  mapsUrl: string;
  directionsUrl: string;
  description: string;
  placeholder?: boolean;
}

// TODO(ho-phan): nội dung chờ dòng họ cung cấp — câu châm ngôn / gia huấn
export const HERO_MOTTO = 'Uống nước nhớ nguồn';
export const HERO_MOTTO_SUB = 'Gìn giữ nếp nhà — tiếp bước cha ông';
export const HERO_LOCATION = 'Duy Tiên, Ninh Bình';

// TODO(ho-phan): nội dung chờ dòng họ cung cấp — lời tựa (used when clan_settings.clan_description is empty)
export const FOREWORD_PLACEHOLDER: string[] = [
  'Cây có cội, nước có nguồn. Con cháu họ Phan làng Điệp Sơn dù làm ăn sinh sống nơi đâu vẫn luôn hướng về quê cha đất tổ, nơi các bậc tiền nhân đã khai khẩn, dựng nghiệp và để lại nếp nhà cho đời sau.',
  'Trang gia phả điện tử này được lập ra để ghi chép, gìn giữ và truyền lại cội nguồn dòng họ — để mỗi người con họ Phan biết mình từ đâu đến, cùng nhau giữ gìn truyền thống hiếu nghĩa, hiếu học của cha ông.',
];

// TODO(ho-phan): nội dung chờ dòng họ cung cấp — fallback when clan_settings fields are empty
export const ORIGIN_FALLBACK = {
  origin: 'Làng Điệp Sơn, Duy Tiên, Ninh Bình',
  patriarch: 'Đang cập nhật',
  foundingYear: 'Đang cập nhật',
};

// TODO(ho-phan): nội dung chờ dòng họ cung cấp — các mốc lịch sử dòng họ
export const TIMELINE: TimelineMilestone[] = [
  {
    period: 'Đời thứ nhất',
    title: 'Thủy tổ khai sáng dòng họ',
    description: 'Cụ Thủy tổ họ Phan — người đặt nền móng cho dòng họ. Thông tin về tên húy, năm sinh và hành trạng đang được ban liên lạc sưu tầm.',
    placeholder: true,
  },
  {
    period: '',
    title: 'Lập nghiệp tại làng Điệp Sơn',
    description: 'Các bậc tiền nhân về khai khẩn, lập nghiệp tại làng Điệp Sơn, mở đầu cho các chi, các nhánh họ Phan nơi đây.',
    placeholder: true,
  },
  {
    period: '',
    title: 'Xây dựng nhà thờ họ',
    description: 'Con cháu đồng lòng dựng nhà thờ họ làm nơi thờ phụng tổ tiên và sum họp dòng tộc.',
    placeholder: true,
  },
  {
    period: '',
    title: 'Trùng tu nhà thờ họ',
    description: 'Nhà thờ họ được tôn tạo, trùng tu nhờ công đức của con cháu gần xa.',
    placeholder: true,
  },
  {
    period: '',
    title: 'Biên soạn gia phả',
    description: 'Ban liên lạc dòng họ sưu tầm, biên soạn và hiệu đính gia phả họ Phan làng Điệp Sơn.',
    placeholder: true,
  },
  {
    period: '2026',
    title: 'Ra mắt gia phả điện tử',
    description: 'Gia phả được số hóa thành gia phả điện tử, kèm nhà thờ họ ảo để con cháu ở xa cũng có thể về thăm, thắp nén hương tưởng nhớ tổ tiên.',
  },
];

// TODO(ho-phan): nội dung chờ dòng họ cung cấp — mô tả nhà thờ họ (address/maps links are confirmed)
export const TEMPLE: TempleInfo = {
  name: 'Nhà thờ họ Phan',
  address: 'Nhà thờ họ Phan, Duy Tiên, Ninh Bình',
  mapsUrl: 'https://maps.app.goo.gl/H6KYHHiFLridpLCx8',
  directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=20.6063881,105.97789',
  description: 'Nơi thờ phụng các bậc tiên tổ họ Phan làng Điệp Sơn, cũng là nơi con cháu sum họp vào những ngày giỗ tổ, lễ Tết. Thông tin về lịch sử xây dựng, kiến trúc và các hiện vật đang được cập nhật.',
  placeholder: true,
};

// TODO(ho-phan): nội dung chờ dòng họ cung cấp — ngày lễ chính xác (âm lịch) và nghi thức
export const CEREMONIES: AnnualCeremony[] = [
  {
    name: 'Giỗ Tổ',
    date: 'Ngày giỗ đang cập nhật',
    description: 'Ngày con cháu khắp nơi về nhà thờ họ dâng hương tưởng nhớ cụ Thủy tổ.',
    placeholder: true,
  },
  {
    name: 'Tết Nguyên đán',
    date: 'Mùng 1 tháng Giêng âm lịch',
    description: 'Con cháu về thắp hương mừng xuân, chúc thọ các cụ cao niên trong họ.',
    placeholder: true,
  },
  {
    name: 'Tiết Thanh minh',
    date: 'Tháng Ba âm lịch — ngày cụ thể đang cập nhật',
    description: 'Tảo mộ, sửa sang phần mộ tổ tiên, tưởng nhớ người đã khuất.',
    placeholder: true,
  },
  {
    name: 'Rằm tháng Bảy',
    date: 'Ngày 15 tháng Bảy âm lịch',
    description: 'Lễ Vu Lan báo hiếu, dâng hương tưởng nhớ ông bà, cha mẹ.',
    placeholder: true,
  },
];

// TODO(ho-phan): nội dung chờ dòng họ cung cấp — fallback contact (used when clan_settings contact fields are empty)
export const CONTACT_PLACEHOLDER = 'Thông tin liên hệ đang được cập nhật';
