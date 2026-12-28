import { useEffect } from "react";
import { tr, useLang } from "../game/i18n";

interface Props {
  onClose: () => void;
}

/** Desk folders: the ventilation inspection report that describes the route through the wall vent. */
export function FoldersModal({ onClose }: Props) {
  useLang();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2" onClick={onClose}>
      <div
        className="flex h-[480px] max-h-[calc(100vh-16px)] w-full max-w-[360px] flex-col border-2 border-[#30353b] bg-[#14171a] p-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex h-8 items-center justify-between border border-[#30353b] bg-[#1b1e21] px-2 font-mono text-[11px] font-bold tracking-wider text-[#c8cdd2]">
          <span className="whitespace-nowrap">{tr("ДЕЛО № 4-В", "FILE NO. 4-B")}</span>
          <button type="button" aria-label={tr("Закрыть", "Close")} onClick={onClose} className="press h-6 w-6 text-sm text-[#c8cdd2]">
            ✕
          </button>
        </div>
        <div className="relative min-h-0 flex-1 overflow-y-auto bg-[#e9e6da] p-3 font-mono text-[#1b1e21]">
          <div
            className="pointer-events-none absolute right-3 top-3 border-2 border-[#c0392b] px-2 py-0.5 text-sm font-bold tracking-widest text-[#c0392b]"
            style={{ transform: "rotate(-8deg)" }}
          >
            {tr("ДСП", "CONFIDENTIAL")}
          </div>
          <p className="pr-16 text-[13px] font-bold leading-snug">{tr("АКТ РЕВИЗИИ ВЕНТИЛЯЦИОННОЙ ШАХТЫ № 4-В", "VENTILATION SHAFT INSPECTION REPORT NO. 4-B")}</p>
          <p className="mt-2 text-[11px] leading-relaxed">{tr("ОТДЕЛ ФОРМ", "FORMS DEPARTMENT")}</p>
          <p className="text-[11px] leading-relaxed">{tr("ДАТА: 14.03.1998", "DATE: 14.03.1998")}</p>
          <hr className="my-2 border-[#1b1e21]/60" />
          <p className="text-[12px] leading-relaxed">
            {tr(
              "При плановом осмотре от решётки кабинета проследовать прямо до первого стыка, затем повернуть налево вдоль силового короба. Пройти прямо мимо заглушенного отвода, после чего свернуть направо к демпферу и ещё раз направо в ревизионный карман. Оставленную техниками перемычку списать по форме 12-А (форма утеряна). Примечание: боковые ответвления не маркированы и через 5–7 секций упираются в глухие перегородки.",
              "During a scheduled inspection, proceed straight from the office grate to the first junction, then turn left along the power conduit. Proceed straight past the sealed duct, then turn right at the damper and right once more into the service pocket. The jumper left behind by technicians is to be written off under form 12-A (form lost). Note: side branches are unmarked and end in solid partitions after 5–7 sections.",
            )}
          </p>
          <p className="mt-4 text-[11px]">{tr("Инспектор: ________", "Inspector: ________")}</p>
        </div>
      </div>
    </div>
  );
}
