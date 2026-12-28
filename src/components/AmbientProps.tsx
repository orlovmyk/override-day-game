import type { ReactElement } from "react";
import { TvScreen } from "./TvChannels";
import { tr } from "../game/i18n";

export type AmbientPropId =
  | "cctv-camera"
  | "desk-folders"
  | "wall-intercom"
  | "fire-extinguisher"
  | "water-cooler"
  | "archive-boxes"
  | "power-strip"
  | "wall-thermostat"
  | "wall-medkit"
  | "wall-teletype"
  | "tv";

const IDS: string[] = ["tv", "wall-teletype", "wall-medkit", "wall-thermostat", "cctv-camera", "desk-folders", "wall-intercom", "fire-extinguisher", "water-cooler", "archive-boxes", "power-strip"];

export function isAmbientPropId(id: string): id is AmbientPropId {
  return IDS.indexOf(id) !== -1;
}

const FONT = "Inter, Helvetica Neue, Arial, sans-serif";

function Stops({ c }: { c: string[] }) {
  return (
    <>
      {c.map((col, i) => (
        <stop key={i} offset={Math.round((i * 100) / (c.length - 1)) + "%"} stopColor={col} />
      ))}
    </>
  );
}

function VGrad({ id, c }: { id: string; c: string[] }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <Stops c={c} />
    </linearGradient>
  );
}

function HGrad({ id, c }: { id: string; c: string[] }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
      <Stops c={c} />
    </linearGradient>
  );
}

function Cctv() {
  return (
    <svg viewBox="0 0 320 240" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <VGrad id="amb-cc-body" c={["#B8BDC2", "#A6ACB2", "#90969E"]} />
        <VGrad id="amb-cc-dark" c={["#454B52", "#353A40", "#262A30"]} />
        <VGrad id="amb-cc-lens" c={["#26323A", "#192026"]} />
        <VGrad id="amb-cc-plate" c={["#C4C8CC", "#9AA0A6"]} />
        <HGrad id="amb-cc-arm" c={["#555B62", "#9AA0A6", "#454B52"]} />
      </defs>
      <rect x="236" y="6" width="76" height="16" rx="3" fill="url(#amb-cc-plate)" stroke="#2B3036" strokeWidth="1.6" />
      <line x1="240" y1="8.5" x2="308" y2="8.5" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.3" />
      <circle cx="244" cy="14" r="2.6" fill="#555B62" stroke="#2B3036" strokeWidth="1" />
      <circle cx="304" cy="14" r="2.6" fill="#555B62" stroke="#2B3036" strokeWidth="1" />
      <rect x="264" y="22" width="20" height="40" fill="url(#amb-cc-arm)" stroke="#2B3036" strokeWidth="1.5" />
      <circle cx="274" cy="68" r="12" fill="#555B62" stroke="#2B3036" strokeWidth="1.6" />
      <circle cx="274" cy="68" r="5" fill="#868E96" stroke="#2B3036" strokeWidth="1" />
      <path d="M262 80 L182 89" stroke="#2B3036" strokeWidth="10" strokeLinecap="round" />
      <path d="M262 80 L182 89" stroke="#6A727A" strokeWidth="6" strokeLinecap="round" />
      <g transform="rotate(-18 150 120)">
        <rect x="64" y="84" width="170" height="76" rx="8" fill="url(#amb-cc-body)" stroke="#2B3036" strokeWidth="2" />
        <line x1="72" y1="87" x2="226" y2="87" stroke="#FFFFFF" strokeWidth="1.3" strokeOpacity="0.3" />
        <line x1="70" y1="157" x2="228" y2="157" stroke="#555B62" strokeWidth="1" strokeOpacity="0.55" />
        <rect x="58" y="92" width="22" height="60" rx="4" fill="url(#amb-cc-dark)" stroke="#15181C" strokeWidth="1.6" />
        <rect x="26" y="96" width="36" height="52" rx="5" fill="url(#amb-cc-dark)" stroke="#15181C" strokeWidth="1.8" />
        <circle cx="30" cy="122" r="18" fill="url(#amb-cc-lens)" stroke="#15181C" strokeWidth="1.8" />
        <circle cx="30" cy="122" r="10" fill="#15181C" stroke="#3B4046" strokeWidth="1" />
        <circle cx="26" cy="118" r="3" fill="#5CC4DB" fillOpacity="0.55" />
        <rect x="90" y="94" width="104" height="14" rx="2" fill="#2B3036" stroke="#15181C" strokeWidth="1.2" />
        <rect x="96" y="98" width="40" height="3" rx="1" fill="#E4E6E8" />
        <rect x="96" y="103" width="24" height="2" rx="1" fill="#9AA0A6" />
        <path d="M90 128H194M90 136H194M90 144H194" stroke="#767D85" strokeWidth="1.2" />
        <circle cx="76" cy="98" r="3" fill="#868E96" stroke="#2B3036" strokeWidth="1" />
        <circle cx="76" cy="146" r="3" fill="#868E96" stroke="#2B3036" strokeWidth="1" />
        <circle cx="214" cy="122" r="10" fill="#23282E" stroke="#15181C" strokeWidth="1.4" />
        <circle cx="214" cy="122" r="6" className="ambient-led-blink" fill="#A62626" stroke="#15181C" strokeWidth="1.2" />
        <circle cx="212" cy="120" r="2" className="ambient-led-blink" fill="#D95B26" />
      </g>
    </svg>
  );
}

function Folders() {
  return (
    <svg viewBox="0 0 320 240" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <VGrad id="amb-fo-steel" c={["#60676F", "#454B52"]} />
        <VGrad id="amb-fo-grey" c={["#B6BBC0", "#A5ABB1", "#969CA3"]} />
        <VGrad id="amb-fo-green" c={["#5D7060", "#495B4D"]} />
        <VGrad id="amb-fo-paper" c={["#E4E7EB", "#CFD4DA"]} />
      </defs>
      <rect x="10" y="184" width="288" height="48" rx="3" fill="url(#amb-fo-steel)" stroke="#23282E" strokeWidth="1.8" />
      <rect x="10" y="168" width="88" height="18" rx="3" fill="url(#amb-fo-steel)" stroke="#23282E" strokeWidth="1.8" />
      <line x1="16" y1="186.5" x2="292" y2="186.5" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.25" />
      <rect x="110" y="198" width="76" height="22" rx="2" fill="#E4E6E8" stroke="#2B3036" strokeWidth="1" />
      <rect x="118" y="204" width="44" height="3" rx="1" fill="#454B52" />
      <rect x="118" y="210" width="28" height="2.4" rx="1" fill="#9AA0A6" />
      <rect x="30" y="136" width="256" height="50" rx="3" fill="url(#amb-fo-green)" stroke="#23282E" strokeWidth="1.8" />
      <rect x="30" y="120" width="84" height="18" rx="3" fill="url(#amb-fo-green)" stroke="#23282E" strokeWidth="1.8" />
      <line x1="36" y1="138.5" x2="280" y2="138.5" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.25" />
      <line x1="34" y1="183" x2="282" y2="183" stroke="#2B3036" strokeWidth="1" strokeOpacity="0.55" />
      <rect x="40" y="148" width="56" height="12" rx="1.5" fill="#E4E6E8" stroke="#2B3036" strokeWidth="1" />
      <rect x="46" y="152" width="34" height="2.6" rx="1" fill="#454B52" />
      <rect x="20" y="92" width="270" height="46" rx="3" fill="url(#amb-fo-grey)" stroke="#2B3036" strokeWidth="1.8" />
      <rect x="20" y="76" width="90" height="18" rx="3" fill="url(#amb-fo-grey)" stroke="#2B3036" strokeWidth="1.8" />
      <line x1="26" y1="94.5" x2="284" y2="94.5" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.34" />
      <line x1="24" y1="135" x2="286" y2="135" stroke="#555B62" strokeWidth="1" strokeOpacity="0.55" />
      <rect x="34" y="82" width="46" height="7" rx="1" fill="#E4E6E8" />
      <rect x="196" y="102" width="70" height="26" rx="2" fill="#2B3036" stroke="#15181C" strokeWidth="1.2" />
      <text x="231" y="119" textAnchor="middle" fontFamily={FONT} fontSize="10" fontWeight="700" letterSpacing="1.4" fill="#E4E6E8">{tr("ФОРМА 7", "FORM 7")}</text>
      <rect x="28" y="14" width="250" height="80" rx="2" fill="url(#amb-fo-paper)" stroke="#2B3036" strokeWidth="1.4" />
      <line x1="32" y1="16.5" x2="274" y2="16.5" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.5" />
      <rect x="44" y="28" width="110" height="5" rx="1" fill="#454B52" />
      <rect x="44" y="40" width="150" height="3" rx="1" fill="#9AA0A6" />
      <rect x="44" y="49" width="130" height="3" rx="1" fill="#9AA0A6" />
      <rect x="44" y="58" width="90" height="3" rx="1" fill="#9AA0A6" />
      <rect x="44" y="70" width="60" height="3" rx="1" fill="#B2B7BC" />
      <rect x="196" y="28" width="66" height="40" rx="3" fill="none" stroke="#A62626" strokeWidth="2.4" />
      <rect x="201" y="33" width="56" height="30" rx="2" fill="none" stroke="#A62626" strokeWidth="1" />
      <text x="229" y="53" textAnchor="middle" fontFamily={FONT} fontSize="12" fontWeight="700" letterSpacing="1.6" fill="#A62626">{tr("ПРИНЯТО", "APPROVED")}</text>
    </svg>
  );
}

function Intercom() {
  return (
    <svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <VGrad id="amb-ic-body" c={["#B8BDC2", "#A6ACB2", "#90969E"]} />
        <VGrad id="amb-ic-face" c={["#C4C8CC", "#A3A9B0"]} />
        <VGrad id="amb-ic-grille" c={["#2B3036", "#1D2126"]} />
        <VGrad id="amb-ic-btn" c={["#D95B26", "#A62626"]} />
      </defs>
      <rect x="8" y="6" width="184" height="228" rx="8" fill="url(#amb-ic-body)" stroke="#2B3036" strokeWidth="2" />
      <line x1="16" y1="8.6" x2="184" y2="8.6" stroke="#FFFFFF" strokeWidth="1.3" strokeOpacity="0.3" />
      <rect x="18" y="16" width="164" height="208" rx="4" fill="url(#amb-ic-face)" stroke="#3B4046" strokeWidth="1.4" />
      <line x1="22" y1="18" x2="178" y2="18" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.28" />
      <g fill="#555B62" stroke="#2B3036" strokeWidth="1">
        <circle cx="30" cy="28" r="4" />
        <circle cx="170" cy="28" r="4" />
        <circle cx="30" cy="212" r="4" />
        <circle cx="170" cy="212" r="4" />
      </g>
      <rect x="34" y="42" width="132" height="22" rx="3" fill="#2B3036" stroke="#15181C" strokeWidth="1.2" />
      <text x="100" y="57.5" textAnchor="middle" fontFamily={FONT} fontSize="10.5" fontWeight="700" letterSpacing="2" fill="#E4E6E8">{tr("ВАХТА", "WATCH")}</text>
      <rect x="34" y="74" width="132" height="86" rx="4" fill="url(#amb-ic-grille)" stroke="#15181C" strokeWidth="1.6" />
      <g stroke="#454B52" strokeWidth="2.2" strokeLinecap="round">
        <path d="M44 88H156M44 100H156M44 112H156M44 124H156M44 136H156M44 148H156" />
      </g>
      <line x1="37" y1="76" x2="163" y2="76" stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.2" />
      <circle cx="62" cy="190" r="17" fill="#2B3036" stroke="#15181C" strokeWidth="1.4" />
      <circle cx="62" cy="190" r="13" fill="url(#amb-ic-btn)" stroke="#15181C" strokeWidth="1.2" />
      <path d="M52 184 A 12 12 0 0 1 72 184" fill="none" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.35" />
      <rect x="100" y="178" width="56" height="8" rx="2" fill="#2B3036" />
      <circle cx="108" cy="182" r="3" fill="#34D399" stroke="#15181C" strokeWidth="0.9" />
      <rect x="116" y="180.5" width="30" height="3" rx="1" fill="#555B62" />
      <rect x="100" y="194" width="56" height="3" rx="1" fill="#555B62" />
      <rect x="100" y="201" width="36" height="3" rx="1" fill="#767D85" />
    </svg>
  );
}

function WallThermostat() {
  const ticks = [-135, -90, -45, 0, 45, 90, 135];
  return (
    <svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <VGrad id="amb-th-body" c={["#B8BDC2", "#A6ACB2", "#90969E"]} />
        <VGrad id="amb-th-bezel" c={["#353A40", "#262A30"]} />
        <VGrad id="amb-th-grille" c={["#2B3036", "#1D2126"]} />
      </defs>
      <rect x="8" y="6" width="184" height="228" rx="8" fill="url(#amb-th-body)" stroke="#2B3036" strokeWidth="2" />
      <line x1="16" y1="8.6" x2="184" y2="8.6" stroke="#FFFFFF" strokeWidth="1.3" strokeOpacity="0.28" />
      <line x1="14" y1="231" x2="186" y2="231" stroke="#15181C" strokeWidth="2" strokeOpacity="0.6" />
      <g fill="#555B62" stroke="#2B3036" strokeWidth="1">
        <circle cx="24" cy="22" r="4" />
        <circle cx="176" cy="22" r="4" />
        <circle cx="24" cy="218" r="4" />
        <circle cx="176" cy="218" r="4" />
      </g>
      <circle cx="100" cy="100" r="66" fill="url(#amb-th-bezel)" stroke="#15181C" strokeWidth="1.6" />
      <circle cx="100" cy="100" r="57" fill="#E4E6E8" stroke="#15181C" strokeWidth="1.4" />
      <path d="M68.9 131.1 A 44 44 0 0 1 111.4 57.5" fill="none" stroke="#34D399" strokeWidth="7" />
      <path d="M138.1 78 A 44 44 0 0 1 131.1 131.1" fill="none" stroke="#A62626" strokeWidth="7" />
      <g stroke="#2B3036" strokeWidth="1.8" strokeLinecap="round">
        {ticks.map((a) => (
          <line key={a} x1="100" y1="49" x2="100" y2="54" transform={`rotate(${a} 100 100)`} />
        ))}
      </g>
      <line x1="93.6" y1="107.7" x2="125.7" y2="69.4" stroke="#A62626" strokeWidth="3" strokeLinecap="round" />
      <circle cx="100" cy="100" r="7" fill="#9AA0A6" stroke="#15181C" strokeWidth="1.4" />
      <circle cx="100" cy="100" r="2.5" fill="#454B52" />
      <rect x="34" y="182" width="104" height="30" rx="3" fill="url(#amb-th-grille)" stroke="#15181C" strokeWidth="1.4" />
      <g stroke="#454B52" strokeWidth="2.2" strokeLinecap="round">
        <path d="M42 190H130M42 197H130M42 204H130" />
      </g>
      <circle cx="160" cy="196" r="6" fill="#34D399" stroke="#15181C" strokeWidth="1.2" />
    </svg>
  );
}

function Extinguisher() {
  return (
    <svg viewBox="0 0 160 400" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <HGrad id="amb-ex-body" c={["#7E1D1D", "#A62626", "#B93A30", "#A62626", "#6E1919"]} />
        <HGrad id="amb-ex-metal" c={["#555B62", "#9AA0A6", "#454B52"]} />
        <VGrad id="amb-ex-head" c={["#454B52", "#353A40", "#262A30"]} />
        <radialGradient id="amb-ex-gauge" cx="45%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#E4E7EB" />
          <stop offset="100%" stopColor="#B2B7BC" />
        </radialGradient>
      </defs>
      <path d="M96 40 H140 V104" fill="none" stroke="#15181C" strokeWidth="11" strokeLinejoin="round" />
      <path d="M96 40 H140 V104" fill="none" stroke="#3B4046" strokeWidth="7" strokeLinejoin="round" />
      <rect x="128" y="100" width="24" height="16" rx="3" fill="#262A30" stroke="#15181C" strokeWidth="1.5" />
      <path d="M52 24 L100 14 L108 24" fill="none" stroke="#2B3036" strokeWidth="1.8" />
      <rect x="44" y="16" width="64" height="12" rx="3" fill="url(#amb-ex-metal)" stroke="#2B3036" strokeWidth="1.6" />
      <rect x="52" y="28" width="48" height="22" rx="3" fill="url(#amb-ex-head)" stroke="#15181C" strokeWidth="1.8" />
      <line x1="56" y1="30" x2="96" y2="30" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.22" />
      <circle cx="76" cy="39" r="4" fill="#C4C8CC" stroke="#2B3036" strokeWidth="1" />
      <rect x="38" y="50" width="76" height="14" rx="3" fill="url(#amb-ex-metal)" stroke="#2B3036" strokeWidth="1.6" />
      <rect x="30" y="62" width="92" height="330" rx="26" fill="url(#amb-ex-body)" stroke="#15181C" strokeWidth="2" />
      <line x1="48" y1="64.5" x2="104" y2="64.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.3" />
      <path d="M36 90 Q34 200 38 300" fill="none" stroke="#FFFFFF" strokeOpacity="0.07" strokeWidth="8" />
      <path d="M116 90 Q118 200 114 300" fill="none" stroke="#000" strokeOpacity="0.25" strokeWidth="8" />
      <circle cx="56" cy="92" r="17" fill="#2B3036" stroke="#15181C" strokeWidth="1.4" />
      <circle cx="56" cy="92" r="13" fill="url(#amb-ex-gauge)" stroke="#767D85" strokeWidth="1" />
      <path d="M46 98 A 11 11 0 0 1 66 98" fill="none" stroke="#2F7D5B" strokeWidth="3" />
      <path d="M52 84 A 11 11 0 0 1 60 82" fill="none" stroke="#D95B26" strokeWidth="3" />
      <line x1="56" y1="92" x2="62" y2="85" stroke="#15181C" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="56" cy="92" r="1.8" fill="#15181C" />
      <rect x="44" y="132" width="64" height="90" rx="2" fill="#E4E6E8" stroke="#2B3036" strokeWidth="1.2" />
      <rect x="44" y="132" width="64" height="16" fill="#2B3036" />
      <rect x="52" y="158" width="48" height="3" rx="1" fill="#454B52" />
      <rect x="52" y="167" width="48" height="3" rx="1" fill="#9AA0A6" />
      <rect x="52" y="176" width="34" height="3" rx="1" fill="#9AA0A6" />
      <rect x="52" y="190" width="20" height="20" rx="2" fill="#D4A024" stroke="#2B3036" strokeWidth="1" />
      <path d="M62 193 L54 207 H70 Z" fill="#1F2328" />
      <rect x="40" y="328" width="72" height="6" fill="#15181C" fillOpacity="0.28" />
      <line x1="34" y1="388" x2="118" y2="388" stroke="#555B62" strokeWidth="1" strokeOpacity="0.55" />
      <path d="M110 120 Q132 128 136 150 L136 190" fill="none" stroke="#2B3036" strokeWidth="1.4" />
      <rect x="124" y="190" width="24" height="26" rx="2" fill="#D4A024" stroke="#2B3036" strokeWidth="1.2" />
      <circle cx="136" cy="196" r="2" fill="#2B3036" />
    </svg>
  );
}

function Cooler({ burstKey }: { burstKey?: number }) {
  return (
    <svg viewBox="0 0 200 440" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <VGrad id="amb-co-body" c={["#B8BDC2", "#A6ACB2", "#90969E"]} />
        <VGrad id="amb-co-panel" c={["#C4C8CC", "#A3A9B0"]} />
        <VGrad id="amb-co-recess" c={["#2B3036", "#1D2126"]} />
        <HGrad id="amb-co-bottle" c={["#2E8EA8", "#5CC4DB", "#2E8EA8"]} />
        <VGrad id="amb-co-water" c={["#5CC4DB", "#2E8EA8"]} />
        <HGrad id="amb-co-tap" c={["#555B62", "#9AA0A6", "#454B52"]} />
      </defs>
      <rect x="70" y="8" width="60" height="22" rx="4" fill="#2E8EA8" stroke="#15181C" strokeWidth="1.6" />
      <path d="M44 30 H156 V150 Q156 170 136 170 H64 Q44 170 44 150 Z" fill="url(#amb-co-bottle)" fillOpacity="0.72" stroke="#23282E" strokeWidth="2" strokeLinejoin="round" />
      <path d="M50 76 H150 V150 Q150 164 134 164 H66 Q50 164 50 150 Z" fill="url(#amb-co-water)" fillOpacity="0.8" />
      <path d="M50 76 Q75 70 100 76 T150 76" fill="none" stroke="#E4E7EB" strokeWidth="1.2" strokeOpacity="0.6" />
      <g fill="#EAF7FB" fillOpacity="0.28" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1">
        <circle className="cooler-bubble-1" cx="78" cy="148" r="3.5" />
        <circle className="cooler-bubble-2" cx="104" cy="150" r="2.5" />
        <circle className="cooler-bubble-3" cx="124" cy="146" r="4.5" />
      </g>
      {burstKey && burstKey > 0 ? (
        <g key={burstKey} fill="#EAF7FB" fillOpacity="0.28" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1">
          <circle className="cooler-burst-1" cx="64" cy="150" r="3" />
          <circle className="cooler-burst-2" cx="86" cy="152" r="4.5" />
          <circle className="cooler-burst-3" cx="108" cy="148" r="2.5" />
          <circle className="cooler-burst-4" cx="126" cy="151" r="3.5" />
          <circle className="cooler-burst-5" cx="140" cy="147" r="2" />
        </g>
      ) : null}
      <line x1="56" y1="34" x2="56" y2="150" stroke="#FFFFFF" strokeWidth="3" strokeOpacity="0.2" />
      <path d="M44 30 H156" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.3" />
      <rect x="34" y="170" width="132" height="258" rx="6" fill="url(#amb-co-body)" stroke="#2B3036" strokeWidth="2" />
      <line x1="42" y1="172.6" x2="158" y2="172.6" stroke="#FFFFFF" strokeWidth="1.3" strokeOpacity="0.3" />
      <rect x="44" y="182" width="112" height="112" rx="4" fill="url(#amb-co-panel)" stroke="#3B4046" strokeWidth="1.4" />
      <line x1="48" y1="184" x2="152" y2="184" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.28" />
      <rect x="52" y="192" width="96" height="16" rx="2" fill="#2B3036" stroke="#15181C" strokeWidth="1.2" />
      <text x="100" y="203.6" textAnchor="middle" fontFamily={FONT} fontSize="8.5" fontWeight="700" letterSpacing="1.6" fill="#E4E6E8">{tr("ХОЛОД · ГОРЯЧ", "COLD · HOT")}</text>
      <rect x="52" y="218" width="42" height="64" rx="3" fill="url(#amb-co-recess)" stroke="#15181C" strokeWidth="1.2" />
      <rect x="106" y="218" width="42" height="64" rx="3" fill="url(#amb-co-recess)" stroke="#15181C" strokeWidth="1.2" />
      <rect x="62" y="226" width="22" height="22" rx="3" fill="url(#amb-co-tap)" stroke="#2B3036" strokeWidth="1.2" />
      <rect x="62" y="226" width="22" height="7" rx="2" fill="#2E8EA8" />
      <rect x="70" y="248" width="6" height="12" fill="url(#amb-co-tap)" stroke="#2B3036" strokeWidth="1" />
      <rect x="116" y="226" width="22" height="22" rx="3" fill="url(#amb-co-tap)" stroke="#2B3036" strokeWidth="1.2" />
      <rect x="116" y="226" width="22" height="7" rx="2" fill="#A62626" />
      <rect x="124" y="248" width="6" height="12" fill="url(#amb-co-tap)" stroke="#2B3036" strokeWidth="1" />
      <rect x="50" y="300" width="100" height="10" rx="2" fill="#555B62" stroke="#2B3036" strokeWidth="1.2" />
      <path d="M56 305H144" stroke="#2B3036" strokeWidth="1" strokeOpacity="0.5" />
      <rect x="44" y="322" width="112" height="94" rx="4" fill="url(#amb-co-panel)" stroke="#3B4046" strokeWidth="1.4" />
      <path d="M56 338H144M56 350H144M56 362H144M56 374H144M56 386H144" stroke="#767D85" strokeWidth="1.2" />
      <circle cx="148" cy="312" r="3.4" fill="#34D399" stroke="#15181C" strokeWidth="0.9" />
      <line x1="38" y1="424" x2="162" y2="424" stroke="#555B62" strokeWidth="1" strokeOpacity="0.55" />
      <rect x="2" y="214" width="28" height="104" rx="4" fill="url(#amb-co-panel)" stroke="#2B3036" strokeWidth="1.4" />
      <rect x="6" y="222" width="20" height="14" rx="2" fill="#E4E7EB" stroke="#767D85" strokeWidth="0.9" />
      <rect x="6" y="240" width="20" height="14" rx="2" fill="#E4E7EB" stroke="#767D85" strokeWidth="0.9" />
      <rect x="6" y="258" width="20" height="14" rx="2" fill="#E4E7EB" stroke="#767D85" strokeWidth="0.9" />
      <rect x="6" y="276" width="20" height="14" rx="2" fill="#CFD4DA" stroke="#767D85" strokeWidth="0.9" />
    </svg>
  );
}

function Boxes() {
  return (
    <svg viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <VGrad id="amb-bx-a" c={["#9B8666", "#867353", "#6F5F45"]} />
        <VGrad id="amb-bx-b" c={["#A8926F", "#927E5E", "#7A6A4E"]} />
        <VGrad id="amb-bx-lid" c={["#B09A76", "#9B8666"]} />
        <VGrad id="amb-bx-label" c={["#E4E7EB", "#CFD4DA"]} />
      </defs>
      <rect x="16" y="184" width="288" height="128" rx="3" fill="url(#amb-bx-a)" stroke="#23282E" strokeWidth="1.8" />
      <rect x="8" y="168" width="304" height="24" rx="3" fill="url(#amb-bx-lid)" stroke="#23282E" strokeWidth="1.8" />
      <line x1="14" y1="170.5" x2="306" y2="170.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.28" />
      <line x1="20" y1="308" x2="300" y2="308" stroke="#2B3036" strokeWidth="1" strokeOpacity="0.55" />
      <rect x="112" y="198" width="96" height="10" rx="5" fill="#2B3036" stroke="#15181C" strokeWidth="1.2" />
      <rect x="72" y="220" width="176" height="68" rx="2" fill="url(#amb-bx-label)" stroke="#2B3036" strokeWidth="1.2" />
      <rect x="72" y="220" width="176" height="3" fill="#FFFFFF" fillOpacity="0.5" />
      <text x="160" y="252" textAnchor="middle" fontFamily={FONT} fontSize="26" fontWeight="700" letterSpacing="5" fill="#2B3036">{tr("АРХИВ", "ARCHIVE")}</text>
      <rect x="84" y="262" width="80" height="3" rx="1" fill="#9AA0A6" />
      <rect x="84" y="270" width="52" height="3" rx="1" fill="#B2B7BC" />
      <rect x="40" y="76" width="240" height="94" rx="3" fill="url(#amb-bx-b)" stroke="#23282E" strokeWidth="1.8" />
      <rect x="32" y="60" width="256" height="22" rx="3" fill="url(#amb-bx-lid)" stroke="#23282E" strokeWidth="1.8" />
      <line x1="38" y1="62.5" x2="282" y2="62.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.28" />
      <line x1="44" y1="166" x2="276" y2="166" stroke="#2B3036" strokeWidth="1" strokeOpacity="0.55" />
      <rect x="64" y="94" width="192" height="60" rx="2" fill="url(#amb-bx-label)" stroke="#2B3036" strokeWidth="1.2" />
      <rect x="64" y="94" width="192" height="3" fill="#FFFFFF" fillOpacity="0.5" />
      <rect x="64" y="94" width="8" height="60" fill="#A62626" />
      <text x="164" y="130" textAnchor="middle" fontFamily={FONT} fontSize="19" fontWeight="700" letterSpacing="2" fill="#2B3036">{tr("ОТДЕЛ 4", "DEPT. 4")}</text>
      <rect x="84" y="138" width="130" height="3" rx="1" fill="#9AA0A6" />
      <rect x="84" y="145" width="86" height="2.4" rx="1" fill="#B2B7BC" />
      <rect x="84" y="4" width="152" height="56" rx="3" fill="url(#amb-bx-a)" stroke="#23282E" strokeWidth="1.8" />
      <line x1="90" y1="6.5" x2="230" y2="6.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.28" />
      <rect x="128" y="22" width="64" height="24" rx="2" fill="url(#amb-bx-label)" stroke="#2B3036" strokeWidth="1" />
      <rect x="136" y="29" width="36" height="3" rx="1" fill="#454B52" />
      <rect x="136" y="36" width="24" height="2.4" rx="1" fill="#9AA0A6" />
      <circle cx="104" cy="32" r="4" fill="#555B62" stroke="#2B3036" strokeWidth="1" />
      <circle cx="216" cy="32" r="4" fill="#555B62" stroke="#2B3036" strokeWidth="1" />
    </svg>
  );
}

function WallMedkitOpen() {
  const tablets: ReactElement[] = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      tablets.push(<circle key={r * 4 + c} cx={54 + c * 12} cy={121 + r * 13} r="3.4" fill={(r + c) % 2 ? "#E3A812" : "#F2F2F2"} stroke="#8A9096" strokeWidth="0.6" />);
    }
  }
  return (
    <svg viewBox="0 0 220 200" xmlns="http://www.w3.org/2000/svg" overflow="visible" className="overflow-visible">
      <defs>
        <VGrad id="amb-mk-body" c={["#E4E6E8", "#CFD4DA", "#B8BDC2"]} />
        <VGrad id="amb-mk-door" c={["#D9DCE0", "#C4C9CF"]} />
        <VGrad id="amb-mk-hinge" c={["#9AA0A6", "#6A7078"]} />
        <VGrad id="amb-mk-inner" c={["#2B3036", "#3A3F45", "#2B3036"]} />
      </defs>
      <rect x="8" y="8" width="204" height="184" rx="8" fill="url(#amb-mk-body)" stroke="#15181C" strokeWidth="2.2" />
      <line x1="16" y1="11" x2="204" y2="11" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.85" />
      <line x1="14" y1="189" x2="206" y2="189" stroke="#2B3036" strokeWidth="2" strokeOpacity="0.7" />
      <rect x="26" y="26" width="168" height="148" rx="4" fill="url(#amb-mk-inner)" stroke="#15181C" strokeWidth="1.6" />
      <rect x="28" y="28" width="164" height="6" fill="#15181C" fillOpacity="0.35" />
      <rect x="186" y="34" width="6" height="138" fill="#15181C" fillOpacity="0.3" />
      <rect x="28" y="96" width="162" height="5" fill="#D9DCE0" stroke="#15181C" strokeWidth="1" />
      <rect x="28" y="150" width="162" height="5" fill="#D9DCE0" stroke="#15181C" strokeWidth="1" />
      <rect x="28" y="101" width="162" height="4" fill="#15181C" fillOpacity="0.3" />
      <rect x="28" y="155" width="162" height="4" fill="#15181C" fillOpacity="0.3" />
      <rect x="56" y="56" width="22" height="40" rx="4" fill="#B5651D" stroke="#5C300A" strokeWidth="1.2" />
      <rect x="56" y="56" width="6" height="40" rx="3" fill="#8A4A12" />
      <rect x="58" y="46" width="18" height="10" rx="2" fill="#F4F4F0" stroke="#8A9096" strokeWidth="1" />
      <rect x="59" y="68" width="16" height="16" rx="1.5" fill="#F4F4F0" stroke="#8A4A12" strokeWidth="0.8" />
      <line x1="62" y1="73" x2="72" y2="73" stroke="#8A4A12" strokeWidth="1" />
      <line x1="62" y1="78" x2="70" y2="78" stroke="#8A4A12" strokeWidth="1" />
      <circle cx="132" cy="78" r="17" fill="#F4F4F0" stroke="#8A9096" strokeWidth="1.2" />
      <circle cx="132" cy="78" r="11" fill="none" stroke="#C8C8C0" strokeWidth="1.2" />
      <circle cx="132" cy="78" r="6" fill="none" stroke="#C8C8C0" strokeWidth="1.2" />
      <circle cx="132" cy="78" r="2.2" fill="#C8C8C0" />
      <path d="M147 82 H166 V90 H146 Z" fill="#F4F4F0" stroke="#8A9096" strokeWidth="1" />
      <rect x="42" y="108" width="56" height="40" rx="4" fill="#C9CED3" stroke="#6A7078" strokeWidth="1.2" />
      {tablets}
      <rect x="128" y="132" width="40" height="18" rx="9" fill="#E8C9A0" stroke="#A8845A" strokeWidth="1.1" />
      <rect x="138" y="132" width="20" height="18" fill="#F4E3C4" stroke="#A8845A" strokeWidth="0.8" />
      <g fill="#A8845A">
        <circle cx="132" cy="138" r="0.9" />
        <circle cx="132" cy="144" r="0.9" />
        <circle cx="164" cy="138" r="0.9" />
        <circle cx="164" cy="144" r="0.9" />
      </g>
      <rect x="-142" y="26" width="168" height="148" rx="4" fill="url(#amb-mk-door)" stroke="#2B3036" strokeWidth="1.6" />
      <rect x="-130" y="38" width="144" height="124" rx="2" fill="none" stroke="#8A9096" strokeWidth="1" />
      <rect x="-136" y="88" width="12" height="24" rx="2" fill="#6A7078" stroke="#2B3036" strokeWidth="1.1" />
      <rect x="-20" y="50" width="46" height="22" rx="2" fill="url(#amb-mk-hinge)" stroke="#15181C" strokeWidth="1.2" />
      <rect x="-20" y="128" width="46" height="22" rx="2" fill="url(#amb-mk-hinge)" stroke="#15181C" strokeWidth="1.2" />
      <rect x="20" y="50" width="12" height="22" rx="2" fill="url(#amb-mk-hinge)" stroke="#15181C" strokeWidth="1.2" />
      <rect x="20" y="128" width="12" height="22" rx="2" fill="url(#amb-mk-hinge)" stroke="#15181C" strokeWidth="1.2" />
      <g fill="#6A7078" stroke="#2B3036" strokeWidth="1">
        <circle cx="19" cy="19" r="3.2" />
        <circle cx="201" cy="19" r="3.2" />
        <circle cx="19" cy="181" r="3.2" />
        <circle cx="201" cy="181" r="3.2" />
      </g>
    </svg>
  );
}

function WallMedkit({ open = false }: { open?: boolean }) {
  if (open) return <WallMedkitOpen />;
  return (
    <svg viewBox="0 0 220 200" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <VGrad id="amb-mk-body" c={["#E4E6E8", "#CFD4DA", "#B8BDC2"]} />
        <VGrad id="amb-mk-door" c={["#D9DCE0", "#C4C9CF"]} />
        <VGrad id="amb-mk-hinge" c={["#9AA0A6", "#6A7078"]} />
      </defs>
      <rect x="8" y="8" width="204" height="184" rx="8" fill="url(#amb-mk-body)" stroke="#15181C" strokeWidth="2.2" />
      <line x1="16" y1="11" x2="204" y2="11" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.85" />
      <line x1="14" y1="189" x2="206" y2="189" stroke="#2B3036" strokeWidth="2" strokeOpacity="0.7" />
      <rect x="26" y="26" width="168" height="148" rx="4" fill="url(#amb-mk-door)" stroke="#2B3036" strokeWidth="1.6" />
      <rect x="32" y="32" width="156" height="136" rx="3" fill="none" stroke="#8A9096" strokeWidth="1.2" />
      <line x1="28" y1="28" x2="192" y2="28" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.6" />
      <path d="M99 54 H121 V79 H146 V101 H121 V126 H99 V101 H74 V79 H99 Z" fill="#A62626" stroke="#1F2328" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M101 56 H119" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.3" />
      <g fill="#6A7078" stroke="#2B3036" strokeWidth="1">
        <circle cx="19" cy="19" r="3.2" />
        <circle cx="201" cy="19" r="3.2" />
        <circle cx="19" cy="181" r="3.2" />
        <circle cx="201" cy="181" r="3.2" />
      </g>
      <g stroke="#15181C" strokeWidth="1">
        <line x1="16.6" y1="19" x2="21.4" y2="19" />
        <line x1="198.6" y1="19" x2="203.4" y2="19" />
        <line x1="16.6" y1="181" x2="21.4" y2="181" />
        <line x1="198.6" y1="181" x2="203.4" y2="181" />
      </g>
      <rect x="20" y="50" width="12" height="22" rx="2" fill="url(#amb-mk-hinge)" stroke="#15181C" strokeWidth="1.2" />
      <rect x="20" y="128" width="12" height="22" rx="2" fill="url(#amb-mk-hinge)" stroke="#15181C" strokeWidth="1.2" />
      <rect x="182" y="88" width="14" height="24" rx="3" fill="url(#amb-mk-hinge)" stroke="#15181C" strokeWidth="1.4" />
      <rect x="186" y="94" width="6" height="12" rx="1.5" fill="#2B3036" />
    </svg>
  );
}

function WallTeletype() {
  const keys: ReactElement[] = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      keys.push(<rect key={r * 4 + c} x={57 + c * 28} y={128 + r * 24} width="22" height="18" rx="2.5" fill="#2B3036" stroke="#15181C" strokeWidth="1" />);
    }
  }
  return (
    <svg viewBox="0 0 220 200" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <VGrad id="amb-tt-body" c={["#B8BDC2", "#A6ACB2", "#90969E"]} />
      </defs>
      <rect x="8" y="8" width="204" height="184" rx="8" fill="url(#amb-tt-body)" stroke="#15181C" strokeWidth="2.2" />
      <line x1="16" y1="11" x2="204" y2="11" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.85" />
      <line x1="14" y1="189" x2="206" y2="189" stroke="#2B3036" strokeWidth="2" strokeOpacity="0.7" />
      <rect x="24" y="26" width="172" height="90" rx="4" fill="#0f2a1a" stroke="#2B3036" strokeWidth="2" />
      <line x1="34" y1="48" x2="150" y2="48" stroke="#7dffb0" strokeWidth="3" strokeOpacity="0.6" />
      <line x1="34" y1="64" x2="120" y2="64" stroke="#7dffb0" strokeWidth="3" strokeOpacity="0.45" />
      <line x1="34" y1="80" x2="136" y2="80" stroke="#7dffb0" strokeWidth="3" strokeOpacity="0.3" />
      <text x="34" y="104" fontFamily="monospace" fontSize="12" fill="#7dffb0" fillOpacity="0.85">&gt;</text>
      <rect x="48" y="94" width="8" height="12" fill="#7dffb0" fillOpacity="0.9" />
      {keys}
      <circle cx="184" cy="38" r="3" fill="#e3a812" stroke="#15181C" strokeWidth="0.8" />
      <g fill="#6A7078" stroke="#2B3036" strokeWidth="1">
        <circle cx="15" cy="15" r="3" />
        <circle cx="205" cy="15" r="3" />
        <circle cx="15" cy="185" r="3" />
        <circle cx="205" cy="185" r="3" />
      </g>
    </svg>
  );
}

function PowerStrip() {
  return (
    <svg viewBox="0 0 400 96" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <VGrad id="amb-ps-body" c={["#B8BDC2", "#A6ACB2", "#90969E"]} />
        <VGrad id="amb-ps-sock" c={["#2B3036", "#1D2126"]} />
        <radialGradient id="amb-ps-btn" cx="45%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#D95B26" />
          <stop offset="100%" stopColor="#A62626" />
        </radialGradient>
      </defs>
      <path d="M2 60 H40" stroke="#15181C" strokeWidth="9" strokeLinecap="round" />
      <path d="M2 60 H40" stroke="#2B3036" strokeWidth="5" strokeLinecap="round" />
      <rect x="36" y="48" width="14" height="24" rx="3" fill="#2B3036" stroke="#15181C" strokeWidth="1.4" />
      <rect x="48" y="14" width="344" height="68" rx="8" fill="url(#amb-ps-body)" stroke="#2B3036" strokeWidth="2" />
      <line x1="56" y1="16.6" x2="384" y2="16.6" stroke="#FFFFFF" strokeWidth="1.3" strokeOpacity="0.3" />
      <line x1="54" y1="79" x2="386" y2="79" stroke="#555B62" strokeWidth="1" strokeOpacity="0.55" />
      <g fill="#555B62" stroke="#2B3036" strokeWidth="1">
        <circle cx="60" cy="26" r="3" />
        <circle cx="380" cy="26" r="3" />
        <circle cx="60" cy="70" r="3" />
        <circle cx="380" cy="70" r="3" />
      </g>
      <g stroke="#15181C" strokeWidth="1.4" fill="url(#amb-ps-sock)">
        <rect x="76" y="28" width="58" height="42" rx="4" />
        <rect x="150" y="28" width="58" height="42" rx="4" />
        <rect x="224" y="28" width="58" height="42" rx="4" />
      </g>
      <g fill="#767D85" stroke="#15181C" strokeWidth="0.9">
        <rect x="90" y="40" width="5" height="16" rx="1" />
        <rect x="115" y="40" width="5" height="16" rx="1" />
        <rect x="164" y="40" width="5" height="16" rx="1" />
        <rect x="189" y="40" width="5" height="16" rx="1" />
        <rect x="238" y="40" width="5" height="16" rx="1" />
        <rect x="263" y="40" width="5" height="16" rx="1" />
      </g>
      <g fill="#9AA0A6">
        <circle cx="105" cy="63" r="1.8" />
        <circle cx="179" cy="63" r="1.8" />
        <circle cx="253" cy="63" r="1.8" />
      </g>
      <rect x="298" y="22" width="40" height="8" rx="2" fill="#2B3036" />
      <text x="318" y="29" textAnchor="middle" fontFamily={FONT} fontSize="6" fontWeight="700" letterSpacing="1" fill="#9AA0A6">16A 250V</text>
      <circle cx="350" cy="48" r="20" fill="#2B3036" stroke="#15181C" strokeWidth="1.6" />
      <circle cx="350" cy="48" r="15" fill="url(#amb-ps-btn)" stroke="#15181C" strokeWidth="1.4" />
      <path d="M342 43 A 10 10 0 0 1 356 41" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.35" />
      <circle cx="346" cy="44" r="3" fill="#D95B26" fillOpacity="0.8" />
    </svg>
  );
}

function OfficeTv({ channel, screen }: { channel: number; screen: "live" | "black" }) {
  return (
    <span className="relative block h-full w-full">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 289" className="block h-full w-full">
      <defs>
        <linearGradient id="amb-tv-wall-shadow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0F141A" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#0F141A" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="amb-tv-bezel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#454B52" />
          <stop offset="50%" stopColor="#353A40" />
          <stop offset="100%" stopColor="#262A30" />
        </linearGradient>
      </defs>
      <style>{`@keyframes ambTvLed { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } } .amb-tv-led { animation: ambTvLed 3.2s ease-in-out infinite; } @media (prefers-reduced-motion: reduce) { .amb-tv-led { animation: none; } }`}</style>
      <rect x="10" y="278" width="492" height="10" rx="3" fill="url(#amb-tv-wall-shadow)" />
      <rect x="4" y="4" width="504" height="277" rx="7" fill="url(#amb-tv-bezel)" stroke="#15181C" strokeWidth="2.2" />
      <line x1="12" y1="6.5" x2="500" y2="6.5" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.22" />
      <rect x="11" y="10" width="490" height="262" rx="4" fill="none" stroke="#555B62" strokeWidth="1" />
      <rect x="16" y="15" width="479" height="253.5" rx="2" fill="#15181C" stroke="#1F2328" strokeWidth="1.4" />
      <rect x="236" y="273.5" width="40" height="3" rx="1.5" fill="#6A727A" />
      <circle cx="486" cy="275" r="3" fill="#34D399" className="amb-tv-led" />
      <rect x="462" y="273.5" width="14" height="3" rx="1" fill="#555B62" />
    </svg>
    {screen === "live" && (
      <span
        className="pointer-events-none absolute overflow-hidden"
        style={{ left: "3.125%", top: "5.1903%", width: "93.5547%", height: "87.7163%", boxShadow: "none", filter: "none" }}
      >
        <TvScreen channel={channel} />
      </span>
    )}
    </span>
  );
}

export function AmbientPropSvg({ id, className, burstKey, tvChannel = 0, tvScreen = "live", medkitOpen = false }: { id: AmbientPropId; className?: string; burstKey?: number; tvChannel?: number; tvScreen?: "live" | "black"; medkitOpen?: boolean }) {
  const cls = "ambient-prop " + (className || "block h-auto w-full") + (id === "wall-medkit" ? " overflow-visible" : "");
  const style = { boxShadow: "none", filter: "none" } as const;
  const svg =
    id === "cctv-camera" ? <Cctv /> :
    id === "desk-folders" ? <Folders /> :
    id === "wall-intercom" ? <Intercom /> :
    id === "fire-extinguisher" ? <Extinguisher /> :
    id === "water-cooler" ? <Cooler burstKey={burstKey} /> :
    id === "archive-boxes" ? <Boxes /> :
    id === "wall-thermostat" ? <WallThermostat /> :
    id === "wall-medkit" ? <WallMedkit open={medkitOpen} /> :
    id === "wall-teletype" ? <WallTeletype /> :
    id === "tv" ? <OfficeTv channel={tvChannel} screen={tvScreen} /> :
    <PowerStrip />;
  return (
    <span className={cls} aria-hidden="true" style={{ ...style, display: "block" }}>
      {svg}
    </span>
  );
}
