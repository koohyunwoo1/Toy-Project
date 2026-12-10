import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { publicApi } from "../../api/stockApi";
import { errorMessage } from "../../api/http";
import { SECTOR_KINDS, formatRate, rateClass } from "../../utils/sector";

const SORTS = [
  { value: "up", label: "상승순" },
  { value: "down", label: "하락순" },
];

const STEP = 20; // 처음엔 20개, '더 보기'로 20개씩

// 업종·테마별 평균 등락률 — 누르면 소속 종목을 급등순으로 보여주는 페이지로
function SectorBoard() {
  const [kind, setKind] = useState("industry");
  const [sort, setSort] = useState("up");
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(STEP);

  useEffect(() => {
    let cancelled = false;
    publicApi
      .sectors(kind)
      .then((response) => {
        if (cancelled) return;
        setGroups(response.data.groups);
        setError("");
      })
      .catch((err) => !cancelled && setError(errorMessage(err, "업종·테마 시세를 불러오지 못했어요.")));
    return () => {
      cancelled = true;
    };
  }, [kind]);

  const changeKind = (value) => {
    setKind(value);
    setGroups(null);
    setShown(STEP);
  };

  const sorted = groups
    ? [...groups].sort((a, b) => (sort === "up" ? b.changeRate - a.changeRate : a.changeRate - b.changeRate))
    : [];
  // 막대 길이 기준: 지금 목록에서 가장 크게 움직인 값
  const maxAbs = Math.max(1, ...sorted.map((g) => Math.abs(g.changeRate)));

  return (
    <section className="card sectors">
      <div className="card-head">
        <div>
          <span className="eyebrow">SECTOR</span>
          <h2>업종 · 테마별 등락</h2>
          <p className="muted sectors-sub">소속 종목의 평균 등락률이에요. 누르면 종목을 급등순으로 볼 수 있어요.</p>
        </div>
        <div className="sectors-controls">
          <div className="tabs" role="tablist" aria-label="업종 또는 테마">
            {SECTOR_KINDS.map((k) => (
              <button
                key={k.value}
                type="button"
                role="tab"
                aria-selected={kind === k.value}
                className={kind === k.value ? "active" : ""}
                onClick={() => changeKind(k.value)}
              >
                {k.label}
              </button>
            ))}
          </div>
          <div className="tabs" role="tablist" aria-label="정렬">
            {SORTS.map((s) => (
              <button
                key={s.value}
                type="button"
                role="tab"
                aria-selected={sort === s.value}
                className={sort === s.value ? "active" : ""}
                onClick={() => setSort(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}
      {!groups && !error && <p className="muted">불러오는 중...</p>}

      {groups && (
        <>
          <ol className="sector-list">
            {sorted.slice(0, shown).map((g, i) => {
              const dir = rateClass(g.changeRate);
              return (
                <li key={g.no}>
                  <Link to={`/market/${kind}/${g.no}`}>
                    <span className="rank">{i + 1}</span>
                    <span className="sector-name">
                      {g.name}
                      <small>
                        {g.totalCount}종목 · <em className="up">▲{g.riseCount}</em> <em className="down">▼{g.fallCount}</em>
                      </small>
                    </span>
                    <span className="sector-bar" aria-hidden="true">
                      <i className={dir} style={{ width: `${(Math.abs(g.changeRate) / maxAbs) * 100}%` }} />
                    </span>
                    <span className={`change ${dir}`}>{formatRate(g.changeRate)}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
          {shown < sorted.length && (
            <button type="button" className="btn-ghost btn-block" onClick={() => setShown(shown + STEP)}>
              더 보기 ({shown}/{sorted.length})
            </button>
          )}
        </>
      )}
    </section>
  );
}

export default SectorBoard;
