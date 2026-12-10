import { useEffect, useState } from "react";
import { chartApi } from "../../api/stockApi";
import { changeInfo, formatNumber, formatTradeDate } from "../../utils/format";

// 최근 거래일 종가 + 등락 (공공데이터, 실시간 아님)
function QuoteBadge({ stockCode }) {
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    let cancelled = false;
    chartApi
      .quote(stockCode)
      .then((response) => !cancelled && setQuote(response.data.quote))
      .catch(() => !cancelled && setQuote(null));
    return () => {
      cancelled = true;
    };
  }, [stockCode]);

  if (!quote) return null;
  const change = changeInfo(quote.change, quote.changeRate);

  return (
    <div className="quote">
      <strong>{formatNumber(quote.price)}원</strong>
      <span className={`change ${change.dir}`}>{change.text}</span>
      {quote.date && <span className="tag">{formatTradeDate(quote.date)} 종가</span>}
    </div>
  );
}

export default QuoteBadge;
