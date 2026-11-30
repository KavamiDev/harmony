// "Today, Léa is at Camille's" + the next two weeks, from the custody cycle.
import {
  addDays,
  type CustodyPlan,
  custodyOn,
  custodyRange,
  fmtDay,
  fmtHandover,
  handovers,
  mondayOf,
  type Override,
  type Side,
  todayLocal,
} from "@harmony/domain";
import { Icon } from "./art";

export const SIDE_STYLE: Record<Side, { dot: string; soft: string; text: string }> = {
  A: { dot: "bg-side-a", soft: "bg-side-a-soft", text: "text-side-a" },
  B: { dot: "bg-side-b", soft: "bg-side-b-soft", text: "text-side-b" },
};

export default function TodayCard({
  plan,
  child,
  names,
  handoverTime,
  overrides = [],
}: {
  plan: CustodyPlan;
  child: string;
  names: Record<Side, string>;
  handoverTime: string;
  overrides?: Override[];
}) {
  const today = todayLocal();
  const side = custodyOn(plan, today, overrides);
  const week = custodyRange(plan, mondayOf(today), addDays(mondayOf(today), 13), overrides);
  const next = handovers(plan, today, addDays(today, 28), overrides)[0];

  return (
    <section aria-labelledby="today" className="card overflow-hidden md:col-span-2">
      <div className={`${SIDE_STYLE[side].soft} border-b-[3px] border-ink px-6 pt-6 pb-4`}>
        <div className="flex flex-wrap items-center gap-3">
          <span aria-hidden="true" className="flex items-center gap-2">
            <span className={`tile size-10 bg-white ${SIDE_STYLE.A.text}`}>
              <Icon name="home" className="size-6" />
            </span>
            <span className="tracking-[0.3em] text-muted">···</span>
            <span className={`tile size-10 bg-white ${SIDE_STYLE.B.text}`}>
              <Icon name="home" className="size-6" />
            </span>
          </span>
          <p className="sticker ml-auto text-sm first-letter:uppercase">
            {fmtDay(today, { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
        <h1 id="today" className="mt-4 font-display text-3xl font-bold sm:text-4xl">
          Aujourd'hui, {child} est chez <span className={SIDE_STYLE[side].text}>{names[side]}</span>
        </h1>
        {next && (
          <p className="mt-2 text-muted">
            Prochain changement :{" "}
            <b className="text-ink">
              {fmtDay(next.date, { weekday: "long", day: "numeric", month: "long" })}
            </b>
            , chez {names[next.to]}, à {fmtHandover(handoverTime)}.
          </p>
        )}
      </div>
      <div className="px-4 pt-4 pb-5 sm:px-6">
        <ol aria-label="Les deux prochaines semaines" className="grid grid-cols-7 gap-1.5">
          {week.map((d) => (
            <li
              key={d.date}
              aria-label={`${fmtDay(d.date, { weekday: "long", day: "numeric" })} : chez ${names[d.side]}`}
              className={dayClass(d.side, d.date === today)}
            >
              <span
                className={`block text-[11px] font-semibold uppercase ${d.date === today ? "text-ink" : "text-muted"}`}
              >
                {fmtDay(d.date, { weekday: "short" }).replace(".", "")}
              </span>
              <span className="block font-display text-lg font-bold">
                {fmtDay(d.date, { day: "numeric" })}
              </span>
              <span
                className={`mx-auto mt-1 block size-2.5 rounded-full border-2 border-ink ${SIDE_STYLE[d.side].dot}`}
              />
            </li>
          ))}
        </ol>
        <div className="mt-3 flex gap-4 text-sm text-muted">
          {(["A", "B"] as Side[]).map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className={`size-2.5 rounded-full ${SIDE_STYLE[s].dot}`} />
              Chez {names[s]}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Today is a tilted sun sticker (muted text would fail contrast on it); other days take the parent's tint. */
function dayClass(side: Side, isToday: boolean): string {
  const base = "rounded-2xl border-[2.5px] border-ink py-2 text-center";
  return isToday
    ? `${base} -rotate-3 scale-105 bg-sun shadow-[3px_3px_0_var(--color-ink)]`
    : `${base} ${SIDE_STYLE[side].soft}`;
}
