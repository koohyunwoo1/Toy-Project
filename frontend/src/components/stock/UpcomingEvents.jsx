import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { calendarApi } from "../../api/stockApi";
import { formatDay } from "../../utils/format";

function UpcomingEvents() {
  const [events, setEvents] = useState([]);

  useEffect(() => {
    calendarApi
      .upcoming()
      .then((response) => setEvents(response.data.events))
      .catch(() => setEvents([]));
  }, []);

  return (
    <section className="card">
      <div className="card-head">
        <h2>다가오는 경제 일정</h2>
        <Link to="/calendar" className="link-more">
          캘린더 →
        </Link>
      </div>

      {events.length === 0 ? (
        <p className="muted">예정된 일정이 없습니다.</p>
      ) : (
        <ul className="event-list">
          {events.map((event) => (
            <li key={event.id}>
              <span className={`event-dot ${event.category === "KR_RATE" ? "kr" : "us"}`} />
              <div>
                <strong>{event.title}</strong>
                <span>{formatDay(event.day)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default UpcomingEvents;
