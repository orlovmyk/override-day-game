import { useEffect, useState } from "react";
import { getCurrentTrack, getMusicMode, OFFICE_TRACKS, PUZZLE_TRACKS, setMusicTrack, subscribeMusicTracks, type MusicMode, type MusicThemeInfo } from "../audio/officeAmbient";
import { canVibrate, getAudioSettings, playFeedback, subscribeAudioSettings, updateAudioSettings, type AudioSettings } from "../audio/sfx";
import { setLang, toggleLang, tr, useLang } from "../game/i18n";

export function useAudioSettings(): AudioSettings {
  const [s, setS] = useState(getAudioSettings);
  useEffect(() => subscribeAudioSettings(setS), []);
  return s;
}

function useTrackState() {
  const read = () => `${getMusicMode()}:${getCurrentTrack("office")}:${getCurrentTrack("puzzles")}`;
  const [state, setState] = useState(read);
  useEffect(() => subscribeMusicTracks(() => setState(read())), []);
  return state;
}

function TrackRow({ label, mode, tracks, pick: savedPick }: { label: string; mode: MusicMode; tracks: readonly MusicThemeInfo[]; pick: number }) {
  const state = useTrackState();
  const [activeMode, officeNow, puzzlesNow] = state.split(":");
  const pick = mode === "puzzles" ? Number(puzzlesNow) : savedPick;
  const playing = activeMode === mode ? Number(mode === "office" ? officeNow : puzzlesNow) : -1;
  return (
    <div>
      <div className="mb-1 whitespace-nowrap">{label}</div>
      <div className={mode === "puzzles" ? "grid grid-cols-3 gap-1" : "flex gap-1"}>
        {tracks.map((t, i) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={pick === i}
            onClick={() => setMusicTrack(mode, i)}
            className={`h-9 min-w-0 flex-1 whitespace-nowrap border-2 px-1 text-[10px] uppercase sm:h-8 ${pick === i ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] text-[#e9e6da]"} ${playing === i && pick !== i ? "border-[#e3a812]" : ""}`}
          >
            {t.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="flex h-11 w-full shrink-0 items-center justify-between border-2 border-[#30353b] px-3 text-left sm:h-10">
      <span className="whitespace-nowrap">{label}</span>
      <span className={`w-10 text-right ${on ? "text-[#3dff9a]" : "text-[#868e96]"}`}>{on ? tr("ВКЛ", "ON") : tr("ВЫКЛ", "OFF")}</span>
    </button>
  );
}

function Slider({ label, value, disabled, onChange }: { label: string; value: number; disabled: boolean; onChange: (v: number) => void }) {
  return (
    <label className={`flex h-12 shrink-0 flex-col justify-center border-2 border-[#30353b] px-3 ${disabled ? "opacity-40" : ""}`}>
      <span className="flex justify-between whitespace-nowrap">
        <span>{label}</span>
        <span className="w-10 text-right tabular-nums">{Math.round(value * 100)}%</span>
      </span>
      <input type="range" min={0} max={100} step={1} value={Math.round(value * 100)} disabled={disabled} onChange={(e) => onChange(Number(e.target.value) / 100)} className="h-4 w-full accent-[#e3a812]" />
    </label>
  );
}

let settingsOpener: (() => void) | null = null;

/** App registers how to open the modal so in-flow buttons (ClockHeader) can trigger it. */
export function registerSettingsOpener(fn: (() => void) | null) {
  settingsOpener = fn;
}

/** In-flow 36x36 header button; a sliders glyph so it is not confused with the screwdriver ⚙ tool. */
export function InlineSettingsButton({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      aria-label={tr("Настройки", "Settings")}
      title={tr("Настройки", "Settings")}
      onClick={() => settingsOpener?.()}
      className={`flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#30353b] bg-[#0f1113] text-[#e9e6da] ${className}`}
    >
      <svg viewBox="0 0 12 12" aria-hidden="true" className="h-3.5 w-3.5">
        <path d="M1 3h10M1 6h10M1 9h10" stroke="currentColor" strokeWidth="1.4" />
        <rect x="2" y="1.8" width="2" height="2.4" fill="currentColor" />
        <rect x="7.5" y="4.8" width="2" height="2.4" fill="currentColor" />
        <rect x="4" y="7.8" width="2" height="2.4" fill="currentColor" />
      </svg>
    </button>
  );
}

/** In-flow 36x36 header button that returns to the Main Menu. */
export function InlineMainMenuButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={tr("Главное меню", "Main Menu")}
      title={tr("Главное меню", "Main Menu")}
      onClick={() => {
        playFeedback("objectClick");
        onClick();
      }}
      className={`flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#30353b] bg-[#0f1113] text-[#e9e6da] ${className}`}
    >
      <svg viewBox="0 0 12 12" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.4">
        <path d="M5 1.5H1.5v9H5" />
        <path d="M4.5 6h6M8 3.5 10.5 6 8 8.5" />
      </svg>
    </button>
  );
}

/** In-flow 36x36 header button showing the current language; toggles RU/EN. */
export function InlineLangButton({ className = "" }: { className?: string }) {
  const lang = useLang();
  return (
    <button
      type="button"
      aria-label={tr("Язык", "Language")}
      title={tr("Язык", "Language")}
      onClick={() => {
        playFeedback("objectClick");
        toggleLang();
      }}
      className={`h-9 w-9 shrink-0 border-2 border-[#30353b] bg-[#0f1113] font-mono text-[11px] font-bold text-[#e9e6da] ${className}`}
    >
      {lang === "ru" ? "RU" : "EN"}
    </button>
  );
}

export function SettingsButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={tr("Настройки", "Settings")}
      onClick={onClick}
      className={`fixed right-2 top-[13px] z-40 flex flex-col sm:top-0 ${className}`}
    >
      <span aria-hidden="true" className="pointer-events-none hidden shrink-0 sm:grid">
        <span className="col-start-1 row-start-1 h-2" />
        <span className="col-start-1 row-start-1" style={{ height: "env(safe-area-inset-top, 0px)" }} />
      </span>
      <span className="flex h-7 w-7 items-center justify-center border-2 border-[#30353b] bg-[#0f1113] font-mono text-sm leading-none text-[#e9e6da]">⚙</span>
    </button>
  );
}

export function SettingsModal({ onClose, onDebug, onMainMenu }: { onClose: () => void; onDebug: () => void; onMainMenu?: () => void }) {
  const s = useAudioSettings();
  const lang = useLang();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0f1113]/90 p-2.5 sm:p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-label={tr("Настройки", "Settings")}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[calc(100%-64px)] max-h-[520px] w-full max-w-[380px] flex-col border-2 border-[#e3a812] bg-[#0f1113] p-2.5 font-mono text-xs font-bold text-[#e9e6da] sm:p-3"
      >
        <div className="mb-2 shrink-0 whitespace-nowrap text-[#e3a812]">{tr("НАСТРОЙКИ · ЗВУК", "SETTINGS · SOUND")}</div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          <div className="flex h-11 shrink-0 items-center justify-between border-2 border-[#30353b] px-3 sm:h-10">
            <span className="whitespace-nowrap">{tr("ЯЗЫК", "LANGUAGE")}</span>
            <span className="flex gap-1">
              {(["en", "ru"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={lang === l}
                  onClick={() => {
                    playFeedback("objectClick");
                    setLang(l);
                  }}
                  className={`h-8 w-10 border-2 text-[11px] sm:h-7 ${lang === l ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] text-[#e9e6da]"}`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </span>
          </div>
          <Toggle label={tr("МУЗЫКА", "MUSIC")} on={s.musicEnabled} onClick={() => updateAudioSettings({ musicEnabled: !s.musicEnabled })} />
          <Slider label={tr("ГРОМКОСТЬ МУЗЫКИ", "MUSIC VOLUME")} value={s.musicVolume} disabled={!s.musicEnabled} onChange={(v) => updateAudioSettings({ musicVolume: v })} />
          <div className="shrink-0 border-2 border-[#30353b] p-2">
            <TrackRow label={tr("ОФИС:", "OFFICE:")} mode="office" tracks={OFFICE_TRACKS} pick={s.officeTheme} />
            <div className="h-1.5" />
            <TrackRow label={tr("ПАЗЛЫ (DNB):", "PUZZLES (DNB):")} mode="puzzles" tracks={PUZZLE_TRACKS} pick={s.dnbTheme} />
            <div className="mt-1.5 text-[10px] font-normal text-[#868e96]">{tr("Автосмена: офис 3 мин, пазлы — новый трек при входе в ПК", "Auto-switch: office every 3 min, puzzles — new track on PC entry")}</div>
          </div>
          <Toggle label={tr("ЗВУКИ", "SOUNDS")} on={s.sfxEnabled} onClick={() => updateAudioSettings({ sfxEnabled: !s.sfxEnabled })} />
          <Slider
            label={tr("ГРОМКОСТЬ ЗВУКОВ", "SOUND VOLUME")}
            value={s.sfxVolume}
            disabled={!s.sfxEnabled}
            onChange={(v) => updateAudioSettings({ sfxVolume: v })}
          />
          {canVibrate() && <Toggle label={tr("ВИБРАЦИЯ", "VIBRATION")} on={s.hapticsEnabled} onClick={() => updateAudioSettings({ hapticsEnabled: !s.hapticsEnabled })} />}
        </div>
        <div className="mt-2 flex shrink-0 flex-col gap-2">
          {onMainMenu && (
            <button
              type="button"
              onClick={() => {
                playFeedback("objectClick");
                onMainMenu();
              }}
              className="h-11 w-full whitespace-nowrap border-2 border-[#30353b] bg-[#14171a] text-xs text-[#e9e6da] sm:h-9"
            >
              {tr("ГЛАВНОЕ МЕНЮ", "MAIN MENU")}
            </button>
          )}
          <div className="flex gap-2">
          <button
            type="button"
            onClick={onDebug}
            className="h-11 min-w-0 flex-1 whitespace-nowrap border-2 border-[#30353b] bg-[#14171a] text-xs text-[#e9e6da] sm:h-9"
          >
            {tr("ОТКРЫТЬ ДЕБАГ", "OPEN DEBUG")}
          </button>
          <button
            type="button"
            onClick={() => {
              playFeedback("objectClick");
              onClose();
            }}
            className="h-11 min-w-0 flex-1 whitespace-nowrap border-2 border-[#e3a812] bg-[#e3a812] text-sm text-[#14171a] sm:h-9 sm:text-xs"
          >
            {tr("ЗАКРЫТЬ", "CLOSE")}
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}
