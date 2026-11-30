"use client";

import { useTranslations } from "next-intl";
import { SplitWords } from "./split-words";

type HomeJourneyStageProps = {
  stageRef: React.RefObject<HTMLElement | null>;
  phase: number;
  onSelectPhase: (phaseIdx: number) => void;
};

const PHASE_KEYS = ["p0", "p1", "p2", "p3"] as const;
const SIDEBAR_KEYS = [
  { key: "r0", status: "selected" },
  { key: "r1", status: "pass" },
  { key: "r2", status: "pass" },
  { key: "r3", status: "wait" },
  { key: "r4", status: "pass" },
  { key: "r5", status: "error" },
] as const;

const ROW_TIMELINE = [
  { key: "r0", left: "0%", width: "7.14%", isFocus: false },
  { key: "r1", left: "7.14%", width: "21.43%", isFocus: false },
  { key: "r2", left: "28.57%", width: "7.14%", isFocus: false },
  { key: "r3", left: "35.71%", width: "50%", isFocus: true },
  { key: "r4", left: "85.71%", width: "14.29%", isFocus: false },
] as const;

export function HomeJourneyStage({
  stageRef,
  phase,
  onSelectPhase,
}: HomeJourneyStageProps) {
  const t = useTranslations("home.landing.journey");

  const safePhaseKey = PHASE_KEYS[phase] ?? "p0";

  const durationState =
    phase === 0
      ? { cls: "v-chip--wait", label: t("chips.pending") }
      : { cls: "v-chip--active v-chip--duration-lit", label: t("chips.totalDuration") };

  const statusState =
    phase === 0
      ? { cls: "v-chip--wait", label: t("chips.pending"), dot: "status-dot" }
      : phase === 1
        ? {
            cls: "v-chip--wait",
            label: t("chips.scheduled"),
            dot: "status-dot status-dot--active",
          }
        : phase === 2
          ? {
              cls: "v-chip--active",
              label: t("chips.inProgress"),
              dot: "status-dot status-dot--active",
            }
          : {
              cls: "v-chip--pass v-chip--completed",
              label: t("chips.completed"),
              dot: "status-dot status-dot--pass",
            };

  return (
    <section
      ref={stageRef}
      className="stage stage-journey"
      id="cach-hoat-dong"
      aria-label={t("title")}
    >
      <div className="stage-sticky journey-sticky">
        <div className="journey-grid">
          <div className="journey-copy-scroll">
            <h2 className="display-head journey-title" data-split aria-label={t("title")}>
              <SplitWords text={t("title")} />
            </h2>

            <div className="journey-live" aria-live="polite">
              <span
                className={`journey-live__dot ${phase === 3 ? "is-complete" : ""}`}
                aria-hidden="true"
              />
              <span>{t(`phaseLive.${safePhaseKey}`)}</span>
            </div>

            <div className="journey-cues" aria-label={t("title")}>
              {PHASE_KEYS.map((key, idx) => {
                const isDone = idx < phase;
                const isCurrent = idx === phase;
                const isFinalCompleted = phase === 3 && idx === 3;

                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => onSelectPhase(idx)}
                    aria-pressed={isCurrent}
                    className={`cue-item ${isDone ? "is-done" : ""} ${isCurrent ? "is-current" : ""}`}
                  >
                    <span className="cue-item__main">
                      <span className="cue-item__num">0{idx + 1}</span>
                      <span className="cue-item__label">{t(`cues.${key}`)}</span>
                    </span>

                    {isDone ? (
                      <span className="cue-item__check" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                          <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.4" />
                          <path
                            d="M5 8.1L7 10.1L11.2 5.9"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="square"
                          />
                        </svg>
                      </span>
                    ) : isFinalCompleted ? (
                      <span className="v-chip v-chip--pass v-chip--completed cue-item__badge">
                        <span className="v-chip__dot" />
                        <span>{t("chips.cueCompleted")}</span>
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="journey-card-scroll">
            <div className="journey-card" data-phase={phase}>
              <div className="journey-card__header">
                <span className="journey-card__id">{t("cardId")}</span>
                <div className="journey-card__chips">
                  <span className={`v-chip ${durationState.cls}`}>
                    <span className="v-chip__dot" />
                    <span>{durationState.label}</span>
                  </span>
                  <span className={`v-chip ${statusState.cls}`}>
                    <span className="v-chip__dot" />
                    <span>{statusState.label}</span>
                  </span>
                </div>
              </div>

              <div className="journey-card__body">
                <aside className="journey-sidebar">
                  {SIDEBAR_KEYS.map((item) => {
                    const dotClass =
                      item.status === "selected"
                        ? statusState.dot
                        : item.status === "pass"
                          ? "status-dot status-dot--pass"
                          : item.status === "error"
                            ? "status-dot status-dot--error"
                            : "status-dot";
                    return (
                      <div
                        key={item.key}
                        className={`proj-item ${item.status === "selected" ? "is-selected" : ""}`}
                      >
                        <span className="proj-item__left">
                          <span className={dotClass} />
                          {t(`sidebar.${item.key}.id`)}
                        </span>
                        <span>{t(`sidebar.${item.key}.label`)}</span>
                      </div>
                    );
                  })}
                </aside>

                <div className="journey-table-wrap">
                  <table className="journey-table">
                    <colgroup>
                      <col style={{ width: "36%" }} />
                      <col style={{ width: "46%" }} />
                      <col style={{ width: "18%" }} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th scope="col">{t("columns.stage")}</th>
                        <th scope="col">{t("columns.start")}</th>
                        <th scope="col">{t("columns.duration")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ROW_TIMELINE.map((tl) => (
                        <tr
                          key={tl.key}
                          className={`journey-row ${tl.isFocus ? "is-focus-row" : ""}`}
                        >
                          <td>
                            <span className="journey-row__name">
                              <span>{t(`rows.${tl.key}.name`)}</span>
                              {tl.isFocus ? (
                                <span className="v-chip v-chip--active journey-row__chip">
                                  <span className="v-chip__dot" />
                                  {t("chips.inProgress")}
                                </span>
                              ) : null}
                            </span>
                          </td>
                          <td>
                            <div className="journey-row__start">
                              <span className="journey-row__day">
                                {t(`rows.${tl.key}.day`)}
                              </span>
                              <div className="tl-bar">
                                <div
                                  className="tl-bar__fill"
                                  style={{ left: tl.left, width: tl.width }}
                                />
                              </div>
                            </div>
                          </td>
                          <td>{t(`rows.${tl.key}.duration`)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
