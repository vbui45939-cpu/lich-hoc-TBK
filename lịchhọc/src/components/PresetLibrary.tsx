import { useState } from 'react';
import { Check } from 'lucide-react';
import {
  CARD_STYLE_META,
  PRESET_GROUP_ORDER,
  PRESET_GROUPS,
  THEME_PRESETS,
  THEME_PRESET_ORDER,
} from '../engine/themePresets';
import type { ThemePresetGroup, ThemePresetId } from '../types/schedule';

interface PresetLibraryProps {
  activePreset: ThemePresetId | null;
  onApplyPreset: (presetId: ThemePresetId) => void;
  layout?: 'menu' | 'onboarding';
}

const SHORT_GROUP_LABELS: Record<ThemePresetGroup | 'all', string> = {
  featured: 'Nổi bật',
  fandom: 'Fandom',
  anime: 'Anime',
  mascot: 'Linh vật',
  classic: 'Cổ điển',
  all: 'Tất cả',
};

function findGroupForPreset(presetId: ThemePresetId | null): ThemePresetGroup {
  if (!presetId) return 'featured';
  for (const g of PRESET_GROUP_ORDER) {
    if (PRESET_GROUPS[g].includes(presetId)) return g;
  }
  return 'featured';
}

export function PresetLibrary({
  activePreset,
  onApplyPreset,
  layout = 'menu',
}: PresetLibraryProps) {
  const isOnboarding = layout === 'onboarding';
  const [activeTab, setActiveTab] = useState<ThemePresetGroup | 'all'>(() =>
    findGroupForPreset(activePreset)
  );

  const visibleIds: ThemePresetId[] =
    activeTab === 'all' ? THEME_PRESET_ORDER : PRESET_GROUPS[activeTab];

  const renderPresetCard = (id: ThemePresetId) => {
    const preset = THEME_PRESETS[id];
    const isActive = activePreset === id;
    const defaultStyleLabel = preset.defaultCardStyle
      ? CARD_STYLE_META[preset.defaultCardStyle].shortLabel
      : null;

    return (
      <div
        key={id}
        style={{
          backgroundColor: preset.previewBg,
          borderColor: isActive ? preset.accentHex : preset.previewBorder,
          color: preset.previewText,
          boxShadow: isActive ? `0 0 0 2px ${preset.accentHex}33` : undefined,
        }}
        className="rounded-2xl border p-2.5 flex flex-col gap-2 transition-all duration-150 relative overflow-hidden"
      >
        {/* Subtle built-in wallpaper thumbnail */}
        {preset.backgroundImage && (
          <img
            src={preset.backgroundImage}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover transition-opacity"
            style={{ opacity: preset.isDark ? 0.36 : 0.44 }}
          />
        )}
        {!preset.backgroundImage && preset.patternStyle === 'blueprint' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(30,136,229,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,136,229,0.09) 1px, transparent 1px)',
              backgroundSize: '14px 14px',
            }}
          />
        )}
        {!preset.backgroundImage && preset.patternStyle === 'cyber' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(6,182,212,0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(168,85,247,0.08) 1px, transparent 1px)',
              backgroundSize: '14px 14px',
            }}
          />
        )}

        {/* Header bar */}
        <div
          style={{
            backgroundColor: preset.previewHeaderBg,
            borderColor: preset.previewBorder,
          }}
          className="relative z-10 rounded-xl border px-2.5 py-1.5 flex items-center justify-between gap-2 backdrop-blur-[1px]"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11.5px] font-bold leading-tight truncate">
                {preset.name}
              </span>
              {defaultStyleLabel && (
                <span
                  style={{
                    borderColor: `${preset.accentHex}55`,
                    color: preset.previewMuted,
                  }}
                  className="text-[9px] font-medium px-1.5 py-0.5 rounded-md border leading-none whitespace-nowrap shrink-0"
                >
                  {defaultStyleLabel}
                </span>
              )}
            </div>
            <div
              style={{ color: preset.previewMuted }}
              className="text-[10px] leading-tight truncate mt-0.5"
            >
              {preset.tagline}
            </div>
          </div>
          {isActive && (
            <span
              style={{
                backgroundColor: preset.accentHex,
                color: preset.accentTextHex,
              }}
              className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
              aria-label="Đang áp dụng"
            >
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
          )}
        </div>

        {/* Sample schedule cards preview */}
        <div className="relative z-10 flex flex-col gap-1">
          {preset.sampleCards.map((card, idx) => (
            <div
              key={idx}
              style={{
                backgroundColor: card.bg,
                borderColor: card.border,
                color: card.text,
                borderStyle: card.dashed ? 'dashed' : 'solid',
              }}
              className="rounded-lg border px-2 py-1 flex items-center justify-between gap-1.5"
            >
              <div className="min-w-0 flex-1 flex items-center gap-1.5">
                <span className="font-mono text-[9px] opacity-75 shrink-0 tabular-nums">
                  {card.time}
                </span>
                <span className="text-[10px] font-semibold truncate">{card.title}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!isOnboarding && (
                  <span
                    style={{
                      backgroundColor: card.badgeBg,
                      color: card.badgeText,
                    }}
                    className="px-1 py-0.5 rounded text-[8.5px] font-semibold leading-none"
                  >
                    {card.badge}
                  </span>
                )}
                <span className="text-xs leading-none" aria-hidden="true">
                  {card.sticker}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Footer: swatch dots + suggested stickers + 1-tap apply button */}
        <div
          className="relative z-10 flex items-center justify-between gap-2 pt-0.5 rounded-lg px-1 py-0.5"
          style={{
            backgroundColor: preset.isDark ? 'rgba(15,23,42,0.58)' : 'rgba(255,255,255,0.68)',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="flex items-center -space-x-1 shrink-0">
              {preset.swatchHexes.map((hex, i) => (
                <span
                  key={i}
                  style={{
                    backgroundColor: hex,
                    borderColor: preset.previewBorder,
                  }}
                  className="w-3.5 h-3.5 rounded-full border"
                />
              ))}
            </div>
            <span
              className="text-[11px] leading-none truncate"
              title={`Sticker gợi ý: ${preset.suggestedStickers.join(' ')}`}
            >
              {preset.suggestedStickers.join('')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onApplyPreset(id)}
            style={{
              backgroundColor: isActive ? preset.accentHex : 'transparent',
              borderColor: preset.accentHex,
              color: isActive ? preset.accentTextHex : preset.previewText,
            }}
            className="px-2.5 py-1 rounded-lg border text-[10.5px] font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 cursor-pointer"
          >
            {isActive ? 'Đang dùng' : 'Áp dụng ngay'}
          </button>
        </div>
      </div>
    );
  };

  const tabOptions: Array<ThemePresetGroup | 'all'> = [
    ...PRESET_GROUP_ORDER,
    'all',
  ];

  return (
    <div className="flex flex-col gap-2.5">
      {/* Compact Group Filter Tabs */}
      <div className="flex items-center gap-1 flex-wrap">
        {tabOptions.map((tab) => {
          const active = activeTab === tab;
          const count =
            tab === 'all' ? THEME_PRESET_ORDER.length : PRESET_GROUPS[tab].length;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              aria-pressed={active}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer border ${
                active
                  ? 'theme-accent-btn border-transparent shadow-xs'
                  : 'theme-soft theme-text-muted border-[var(--theme-border)] hover:opacity-100'
              }`}
            >
              {SHORT_GROUP_LABELS[tab]} ({count})
            </button>
          );
        })}
      </div>

      {/* Preset Grid */}
      <div
        className={
          isOnboarding
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
            : 'grid grid-cols-1 gap-2'
        }
      >
        {visibleIds.map(renderPresetCard)}
      </div>
    </div>
  );
}
