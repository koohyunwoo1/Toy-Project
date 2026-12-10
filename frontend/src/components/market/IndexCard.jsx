import Sparkline from "../stock/Sparkline";
import { changeInfo, formatNumber } from "../../utils/format";

// 지수 현재값 + 등락 + 최근 60거래일 미니 차트 (랜딩·주가 탭 공용)
// asOf: 다른 지수와 기준 시각이 다를 때만 넘겨서 따로 표시 (예: 선물은 15:45 마감)
function IndexCard({ index, asOf }) {
  const change = changeInfo(index.change, index.changeRate, 2);
  return (
    <div className="index-card">
      <div>
        <span className="index-name">
          {index.name}
          {index.note && <small>{index.note}</small>}
        </span>
        <strong>{formatNumber(index.value, 2)}</strong>
        <span className={`change ${change.dir}`}>{change.text}</span>
        {asOf && <span className="index-asof">{asOf} 기준</span>}
      </div>
      <Sparkline
        points={index.spark}
        color={change.dir === "down" ? "var(--down)" : "var(--up)"}
        label={`${index.name} 최근 60거래일 흐름`}
      />
    </div>
  );
}

export default IndexCard;
