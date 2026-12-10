-- Clan identity confirmed by the project owner: Họ Phan, làng Điệp Sơn,
-- phường Duy Tiên, tỉnh Ninh Bình. Can also be run once in SQL Editor.
-- Keep user-maintained history/contact data; remove only the old seeded origin
-- and patriarch. The new clan's historical origin/patriarch are not yet supplied.
DO $phan_settings$
BEGIN
  ALTER TABLE public.clan_settings
    ALTER COLUMN clan_name SET DEFAULT 'Họ Phan',
    ALTER COLUMN clan_full_name SET DEFAULT 'Họ Phan làng Điệp Sơn, phường Duy Tiên, tỉnh Ninh Bình';

  UPDATE public.clan_settings
  SET clan_name = 'Họ Phan',
      clan_full_name = 'Họ Phan làng Điệp Sơn, phường Duy Tiên, tỉnh Ninh Bình',
      ancestral_hall_address = 'Làng Điệp Sơn, phường Duy Tiên, tỉnh Ninh Bình',
      clan_origin = CASE
        WHEN clan_origin = 'Yên Nhân Thôn, Dương Luật xã, Thạch Hà phủ (nay là Thôn Minh Hải, xã Thạch Hải, huyện Thạch Hà, tỉnh Hà Tĩnh)'
        THEN NULL ELSE clan_origin END,
      clan_patriarch = CASE
        WHEN clan_patriarch = 'Nguyễn Quốc Thắng' THEN NULL ELSE clan_patriarch END,
      updated_at = now()
  WHERE id = '00000000-0000-0000-0000-000000000001';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clan settings row is missing. Run the fresh installer first.';
  END IF;
END;
$phan_settings$;
