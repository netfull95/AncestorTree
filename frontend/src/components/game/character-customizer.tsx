/**
 * @project AncestorTree
 * @file src/components/game/character-customizer.tsx
 * @description Character customisation panel (display name, gender, age, hair + hair colour,
 *              top, trousers / skirt, colours, headwear, accessories, "Ngẫu nhiên") with a live 3D
 *              preview, plus the persisted config hook (localStorage 'game.character', validated,
 *              SSR-safe). The display name is prefilled from the signed-in account and stays
 *              editable. Mobile-first, grouped sections.
 * @version 2.1.0
 * @updated 2026-12-08
 */
'use client';

import { Component, useCallback, useId, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { useAuth } from '@/components/auth/auth-provider';
import { Shuffle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import {
  ACCESSORY_OPTIONS,
  AGE_IDS,
  AGE_LABELS,
  BOTTOM_COLORS,
  BOTTOM_OPTIONS,
  HAIR_OPTIONS,
  HEADWEAR_OPTIONS,
  PLAYER_NAME_MAX,
  TOP_COLORS,
  TOP_OPTIONS,
  changeCharacterBase,
  defaultBottom,
  defaultColorsFor,
  defaultHeadwear,
  allowedOptions,
  hairColorsFor,
  type WardrobeContext,
  normalizeCharacterConfig,
  type CharacterAccessory,
  type CharacterAge,
  type CharacterConfig,
  type CharacterGender,
  type CharacterHairColor,
  type CharacterTop,
  type WardrobeOption,
} from './character-config';
import { CharacterModel } from './character-model';
import {
  getCharacterServerSnapshot,
  getCharacterSnapshot,
  saveCharacterConfig,
  subscribeCharacter,
} from './character/character-storage';
import { cleanPlayerNameInput, sanitizePlayerName } from './character/player-name';

/** Returns the player's character config, persisted in localStorage ('game.character'). */
export function useCharacterConfig(): [CharacterConfig, (next: CharacterConfig) => void] {
  const config = useSyncExternalStore(subscribeCharacter, getCharacterSnapshot, getCharacterServerSnapshot);
  const setConfig = useCallback((next: CharacterConfig) => saveCharacterConfig(next), []);
  return [config, setConfig];
}

export interface CharacterCustomizerProps {
  value: CharacterConfig;
  onChange: (next: CharacterConfig) => void;
  /** Called when the player confirms ("Vào thăm nhà thờ") */
  onDone?: () => void;
}

// ─── Live 3D preview ──────────────────────────────────────────────────────────

const noopSubscribe = () => () => {};

/** true only after hydration on the client */
function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function Turntable({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += Math.min(delta, 0.1) * 0.6;
  });
  return <group ref={ref}>{children}</group>;
}

interface PreviewBoundaryState {
  failed: boolean;
}

/** Falls back to a short note if WebGL is unavailable or the scene throws. */
class PreviewBoundary extends Component<{ children: ReactNode }, PreviewBoundaryState> {
  state: PreviewBoundaryState = { failed: false };

  static getDerivedStateFromError(): PreviewBoundaryState {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
          Thiết bị không hiển thị được bản xem trước 3D.
        </div>
      );
    }
    return this.props.children;
  }
}

function CharacterPreview({ config }: { config: CharacterConfig }) {
  const isClient = useIsClient();
  return (
    <div className="h-56 w-full overflow-hidden rounded-lg bg-gradient-to-b from-amber-50 to-orange-100 sm:h-64 dark:from-stone-800 dark:to-stone-900">
      {isClient && (
        <PreviewBoundary>
          <Canvas
            dpr={[1, 1.5]}
            camera={{ position: [0, 0.95, 3.2], fov: 35 }}
            onCreated={({ camera }) => camera.lookAt(0, 0.82, 0)}
            gl={{ antialias: true, powerPreference: 'low-power' }}
            aria-label="Xem trước nhân vật"
          >
            <ambientLight intensity={1.1} />
            <directionalLight position={[2, 4, 3]} intensity={1.6} />
            <Turntable>
              <CharacterModel config={config} moving={false} />
            </Turntable>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
              <circleGeometry args={[0.6, 16]} />
              <meshStandardMaterial color="#d9c4a4" flatShading />
            </mesh>
          </Canvas>
        </PreviewBoundary>
      )}
    </div>
  );
}

// ─── Option controls ──────────────────────────────────────────────────────────

interface ChoiceOption<T extends string> {
  value: T;
  label: string;
}

const GENDER_OPTIONS: ChoiceOption<CharacterGender>[] = [
  { value: 'male', label: 'Nam' },
  { value: 'female', label: 'Nữ' },
];

const AGE_OPTIONS: ChoiceOption<CharacterAge>[] = AGE_IDS.map((value) => ({ value, label: AGE_LABELS[value] }));

/** Wardrobe options that suit the wearer (gender, age, current top), as choice options. */
function choicesFor<T extends string>(options: WardrobeOption<T>[], ctx: WardrobeContext): ChoiceOption<T>[] {
  return allowedOptions(options, ctx).map((o) => ({ value: o.id, label: o.label }));
}

interface ChoiceGroupProps<T extends string> {
  label: string;
  options: ChoiceOption<T>[];
  /** selected value(s) */
  value: T | readonly T[];
  onSelect: (value: T) => void;
  columns: 2 | 3 | 4;
}

const GRID_COLS = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
} as const;

function ChoiceGroup<T extends string>({ label, options, value, onSelect, columns }: ChoiceGroupProps<T>) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      <div className={cn('grid gap-2', GRID_COLS[columns])}>
        {options.map((o) => {
          const selected = typeof value === 'string' ? o.value === value : value.includes(o.value);
          return (
            <Button
              key={o.value}
              type="button"
              variant={selected ? 'default' : 'outline'}
              aria-pressed={selected}
              onClick={() => onSelect(o.value)}
              className="h-10 px-2 text-sm"
            >
              {o.label}
            </Button>
          );
        })}
      </div>
    </fieldset>
  );
}

interface SwatchGroupProps {
  label: string;
  swatches: { id: string; label: string; color: string }[];
  value: string;
  onSelect: (swatch: { id: string; color: string }) => void;
  /** compare by id (hair colour) instead of hex */
  byId?: boolean;
}

function SwatchGroup({ label, swatches, value, onSelect, byId }: SwatchGroupProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {swatches.map((sw) => {
          const selected = byId ? sw.id === value : sw.color.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={sw.id}
              type="button"
              title={sw.label}
              aria-label={sw.label}
              aria-pressed={selected}
              onClick={() => onSelect(sw)}
              className={cn(
                'size-9 rounded-full border-2 outline-none transition focus-visible:ring-[3px] focus-visible:ring-ring/50',
                selected ? 'border-primary ring-2 ring-primary/40' : 'border-border',
              )}
              style={{ backgroundColor: sw.color }}
            />
          );
        })}
      </div>
    </fieldset>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

// ─── Config changes ───────────────────────────────────────────────────────────

/** Keeps the (unsanitised, in-progress) display name when the look is normalised. */
function withName(look: CharacterConfig, name: string | undefined): CharacterConfig {
  return name === undefined ? look : { ...look, name };
}

/** Picking a top: áo dài / áo tứ thân bring their traditional colours, trousers and headwear. */
function changeTop(value: CharacterConfig, top: CharacterTop): CharacterConfig {
  const c = normalizeCharacterConfig(value);
  if (top === c.top) return value;
  const festive = (t: CharacterTop) => t === 'ao-dai' || t === 'ao-tu-than';
  const next: CharacterConfig = { ...c, top };
  if (festive(top) || festive(c.top)) {
    const colours = defaultColorsFor(c.gender, c.age, top);
    next.topColor = colours.topColor;
    next.bottomColor = colours.bottomColor;
    next.bottom = defaultBottom(c.gender, c.age, top);
    const oldHeadwear = defaultHeadwear(c.gender, c.age, c.top);
    if (c.headwear === oldHeadwear) next.headwear = defaultHeadwear(c.gender, c.age, top);
  }
  return withName(normalizeCharacterConfig(next), value.name);
}

function toggleAccessory(value: CharacterConfig, id: CharacterAccessory): CharacterConfig {
  const current = normalizeCharacterConfig(value).accessories;
  const accessories = current.includes(id) ? current.filter((a) => a !== id) : [...current, id];
  return withName(normalizeCharacterConfig({ ...value, accessories }), value.name);
}

function pickOne<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** Random outfit for the current gender / age (event handler only). */
function randomLook(value: CharacterConfig): CharacterConfig {
  const { gender, age } = normalizeCharacterConfig(value);
  const top = pickOne(allowedOptions(TOP_OPTIONS, { gender, age })).id;
  const ctx: WardrobeContext = { gender, age, top };
  const festive = top === 'ao-dai' || top === 'ao-tu-than';
  const bottom = pickOne(allowedOptions(BOTTOM_OPTIONS, ctx)).id;
  const hair = pickOne(allowedOptions(HAIR_OPTIONS, ctx)).id;
  const hairColor: CharacterHairColor =
    age === 'elder'
      ? pickOne(['bac', 'trang', 'bac'] as const)
      : age === 'adult'
        ? pickOne(['den', 'nau-den', 'bac'] as const)
        : pickOne(['den', 'den', 'nau-den', 'nau'] as const);
  const headwear = Math.random() < 0.55 ? 'none' : pickOne(allowedOptions(HEADWEAR_OPTIONS, ctx)).id;
  // Accessories are filtered by age in normalizeCharacterConfig (gậy only for elders, túi not for kids).
  const accessories: CharacterAccessory[] = [];
  if (Math.random() < 0.7) accessories.push('gay');
  if (Math.random() < (age === 'elder' ? 0.5 : 0.2)) accessories.push('kinh');
  if (Math.random() < 0.25) accessories.push('tui');
  const colours = festive && Math.random() < 0.5 ? defaultColorsFor(gender, age, top) : null;
  return withName(
    normalizeCharacterConfig({
      gender,
      age,
      top,
      bottom,
      hair,
      hairColor,
      headwear,
      accessories,
      topColor: colours?.topColor ?? pickOne(TOP_COLORS).color,
      bottomColor: colours?.bottomColor ?? pickOne(BOTTOM_COLORS).color,
    }),
    value.name,
  );
}

// ─── Display name ─────────────────────────────────────────────────────────────

/** Name of the signed-in account (profile full_name, then auth metadata), sanitised; '' for guests. */
function useAccountName(): string {
  const { user, profile } = useAuth();
  const metaName: unknown = user?.user_metadata?.full_name;
  const raw = profile?.full_name || (typeof metaName === 'string' ? metaName : '');
  return sanitizePlayerName(raw);
}

function NameField({ value, accountName, onChange }: { value: CharacterConfig; accountName: string; onChange: (next: CharacterConfig) => void }) {
  const id = useId();
  // Until the player edits it, the field shows the account name.
  const shown = value.name ?? accountName;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Tên hiển thị</Label>
      <Input
        id={id}
        value={shown}
        maxLength={PLAYER_NAME_MAX}
        autoComplete="nickname"
        placeholder="Nhập tên của bạn"
        onChange={(e) => onChange({ ...value, name: cleanPlayerNameInput(e.target.value) })}
        onBlur={() => {
          // An empty name falls back to the account name (or none for guests).
          const clean = sanitizePlayerName(shown) || undefined;
          if (clean !== value.name) onChange({ ...value, name: clean });
        }}
      />
      <p className="text-xs text-muted-foreground">Người chơi khác sẽ thấy tên này. Tối đa {PLAYER_NAME_MAX} ký tự.</p>
    </div>
  );
}

// ─── Panel ────────────────────────────────────────────────────────────────────

export function CharacterCustomizer({ value, onChange, onDone }: CharacterCustomizerProps) {
  const accountName = useAccountName();
  const look = normalizeCharacterConfig(value);
  const { gender, age } = look;
  const ctx: WardrobeContext = { gender, age, top: look.top };
  const update = (patch: Partial<CharacterConfig>) => onChange(withName(normalizeCharacterConfig({ ...look, ...patch }), value.name));
  const done = () => {
    // Commit the (prefilled or edited) name before entering the game.
    const name = sanitizePlayerName(value.name || accountName) || undefined;
    if (name !== value.name) onChange({ ...value, name });
    onDone?.();
  };
  return (
    <Card className="mx-auto w-full max-w-md gap-4 py-4">
      <CardHeader className="px-4">
        <CardTitle>Tạo nhân vật</CardTitle>
        <CardDescription>Chọn dáng vẻ của bạn khi về thăm nhà thờ họ.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 px-4">
        <div className="relative">
          <CharacterPreview config={value} />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="absolute right-2 bottom-2 shadow"
            onClick={() => onChange(randomLook(value))}
          >
            <Shuffle className="size-4" aria-hidden />
            Ngẫu nhiên
          </Button>
        </div>
        <NameField value={value} accountName={accountName} onChange={onChange} />
        <Section title="Dáng người">
          <ChoiceGroup
            label="Giới tính"
            options={GENDER_OPTIONS}
            value={gender}
            onSelect={(g) => onChange(withName(changeCharacterBase(value, { gender: g }), value.name))}
            columns={2}
          />
          <ChoiceGroup
            label="Độ tuổi"
            options={AGE_OPTIONS}
            value={look.age}
            onSelect={(age) => onChange(withName(changeCharacterBase(value, { age }), value.name))}
            columns={4}
          />
        </Section>
        <Section title="Mái tóc">
          <ChoiceGroup label="Kiểu tóc" options={choicesFor(HAIR_OPTIONS, ctx)} value={look.hair} onSelect={(hair) => update({ hair })} columns={3} />
          <SwatchGroup
            label="Màu tóc"
            swatches={hairColorsFor(age)}
            value={look.hairColor}
            byId
            onSelect={(sw) => update({ hairColor: sw.id as CharacterHairColor })}
          />
        </Section>
        <Section title="Trang phục">
          <ChoiceGroup
            label="Áo"
            options={choicesFor(TOP_OPTIONS, { gender, age })}
            value={look.top}
            onSelect={(top) => onChange(changeTop(value, top))}
            columns={3}
          />
          <ChoiceGroup
            label="Quần / váy"
            options={choicesFor(BOTTOM_OPTIONS, ctx)}
            value={look.bottom}
            onSelect={(bottom) => update({ bottom })}
            columns={3}
          />
          <SwatchGroup label="Màu áo" swatches={TOP_COLORS} value={look.topColor} onSelect={(sw) => update({ topColor: sw.color })} />
          <SwatchGroup
            label="Màu quần / váy"
            swatches={BOTTOM_COLORS}
            value={look.bottomColor}
            onSelect={(sw) => update({ bottomColor: sw.color })}
          />
        </Section>
        <Section title="Mũ khăn & phụ kiện">
          <ChoiceGroup
            label="Mũ / khăn"
            options={choicesFor(HEADWEAR_OPTIONS, ctx)}
            value={look.headwear}
            onSelect={(headwear) => update({ headwear })}
            columns={3}
          />
          <ChoiceGroup
            label="Phụ kiện (chọn nhiều)"
            options={choicesFor(ACCESSORY_OPTIONS, ctx)}
            value={look.accessories}
            onSelect={(id) => onChange(toggleAccessory(value, id))}
            columns={3}
          />
        </Section>
      </CardContent>
      <CardFooter className="px-4">
        <Button type="button" size="lg" className="w-full" onClick={done}>
          Vào thăm nhà thờ
        </Button>
      </CardFooter>
    </Card>
  );
}
