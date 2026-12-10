import { useEffect, useState } from "react";
import { chartApi } from "../../api/stockApi";
import { changeInfo, formatNumber } from "../../utils/format";

// 종목 현재가 + 등락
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
      {quote.marketStatus === "CLOSE" && <span className="tag">장 마감</span>}
    </div>
  );
}

export default QuoteBadge;
