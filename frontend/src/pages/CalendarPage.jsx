import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { calendarApi } from "../api/stockApi";
import { errorMessage } from "../api/http";
import { formatDay, todayKst } from "../utils/format";

const WEEKDAYS = ["일22", "월", "화", "수", "목", "금", "토"];

function shiftMonth(month, delta) {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return date.toISOString().slice(0, 7);
}

function buildCells(month) {
  const [y, m] = month.split("-").map(Number);
  const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Array(firstWeekday).fill(null);
  for (let d = 1; d <= days; d += 1) cells.push(`${month}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

function groupByDay(list) {
  return list.reduce((acc, item) => {
    (acc[item.day] ||= []).push(item);
    return acc;
  }, {});
}

function CalendarPage() {
  const today = todayKst();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [data, setData] = useState({ events: [], disclosures: [] });
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    calendarApi
      .month(month)
      .then((response) => setData(response.data))
      .catch((err) => setError(errorMessage(err, "일정을 불러오지 못했습니다.")));
  }, [month]);

  const eventsByDay = useMemo(() => groupByDay(data.events), [data.events]);
  const disclosuresByDay = useMemo(() => groupByDay(data.disclosures), [data.disclosures]);
  const cells = useMemo(() => buildCells(month), [month]);

  const move = (delta) => {
    const next = shiftMonth(month, delta);
    setMonth(next);
    setSelected(`${next}-01`);
  };

  const [y, m] = month.split("-");
  const selectedEvents = eventsByDay[selected] || [];
  const selectedDisclosures = disclosuresByDay[selected] || [];

  return (
    <div className="calendar-page">
      <section className="card">
        <div className="card-head">
          <div>
            <span className="eyebrow">CALENDAR</span>
            <h2>
              {y}년 {Number(m)}월
            </h2>
          </div>
          <div className="calendar-nav">
            <button type="button" className="btn-ghost" onClick={() => move(-1)} aria-label="이전 달">
              ←
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setMonth(today.slice(0, 7));
                setSelected(today);
              }}
            >
              오늘
            </button>
            <button type="button" className="btn-ghost" onClick={() => move(1)} aria-label="다음 달">
              →
            </button>
          </div>
        </div>

        <div className="calendar-legend">
          <span>
            <i className="event-dot kr" /> 한국은행 금통위
          </span>
          <span>
            <i className="event-dot us" /> FOMC
          </span>
          <span>
            <i className="event-dot disclosure" /> 관심종목 공시
          </span>
        </div>

        {error && <p className="form-error">{error}</p>}

        <div className="calendar-grid">
          {WEEKDAYS.map((w) => (
            <div key={w} className="calendar-weekday">
              {w}
            </div>
          ))}
          {cells.map((day, index) =>
            day ? (
              <button
                key={day}
                type="button"
                className={[
                  "calendar-cell",
                  day === today && "today",
                  day === selected && "selected",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => setSelected(day)}
              >
                <span className="calendar-date">{Number(day.slice(8))}</span>
                {(eventsByDay[day] || []).map((event) => (
                  <span key={event.id} className={`calendar-chip ${event.category === "KR_RATE" ? "kr" : "us"}`}>
                    {event.category === "KR_RATE" ? "금통위" : "FOMC"}
                  </span>
                ))}
                {disclosuresByDay[day] && (
                  <span className="calendar-chip disclosure">공시 {disclosuresByDay[day].length}</span>
                )}
              </button>
            ) : (
              <div key={`empty-${index}`} className="calendar-cell empty" />
            )
          )}
        </div>
      </section>

      <section className="card calendar-detail">
        <h2>{formatDay(selected)}</h2>

        {selectedEvents.length === 0 && selectedDisclosures.length === 0 && (
          <p className="muted">이 날은 등록된 일정이 없어요.</p>
        )}

        {selectedEvents.length > 0 && (
          <ul className="event-list">
            {selectedEvents.map((event) => (
              <li key={event.id}>
                <span className={`event-dot ${event.category === "KR_RATE" ? "kr" : "us"}`} />
                <div>
                  <strong>{event.title}</strong>
                  <span>{event.description}</span>
                  {event.source_url && (
                    <a href={event.source_url} target="_blank" rel="noreferrer">
                      공식 일정 보기
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {selectedDisclosures.length > 0 && (
          <>
            <h3>관심종목 공시</h3>
            <ul className="event-list">
              {selectedDisclosures.map((item) => (
                <li key={item.id}>
                  <span className="event-dot disclosure" />
                  <div>
                    <Link to={`/stocks/${item.stock_code}`}>
                      <strong>{item.corp_name}</strong>
                    </Link>
                    <Link to={`/feed/${item.id}`}>{item.title}</Link>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

export default CalendarPage;
