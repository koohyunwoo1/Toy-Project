import { errorMessage } from "../../api/http";
import { useWatchlistStore } from "../../stores/watchlistStore";
import { useStockSearch } from "../../hooks/useStockSearch";
import { formatMarketValue, securityLabel } from "../../utils/format";
import Highlight from "./Highlight";

// 종목명·코드·초성·줄임말(삼전, 하닉)로 검색해서 관심종목에 추가
function StockSearch({ onAdded }) {
  const addToWatchlist = useWatchlistStore((state) => state.add);
  const watchItems = useWatchlistStore((state) => state.items);
  const isWatched = (code) => watchItems.some((item) => item.stock_code === code);
  const search = useStockSearch();
  const { q, results, active, visible, boxRef } = search;

  const handleAdd = async (stock) => {
    if (isWatched(stock.stock_code)) return;
    search.setError("");
    try {
      await addToWatchlist(stock.stock_code);
      search.reset();
      onAdded?.(stock);
    } catch (err) {
      search.setError(errorMessage(err, "관심종목 추가에 실패했습니다."));
    }
  };

  return (
    <div className="stock-search" ref={boxRef}>
      <input type="search" placeholder="종목 검색 (예: 하이, 삼전, ㅅㅅㅈㅈ)" aria-label="관심종목 검색" {...search.inputProps(handleAdd)} />

      {visible && (
        <ul className="stock-search-results" role="listbox">
          {results.length === 0 && <li className="stock-search-empty">검색 결과가 없습니다.</li>}
          {results.map((stock, index) => (
            <li
              key={stock.stock_code}
              role="option"
              aria-selected={index === active}
              className={index === active ? "active" : ""}
              onMouseEnter={() => search.setActive(index)}
            >
              <div>
                <strong>
                  <Highlight text={stock.corp_name} query={q} />
                </strong>
                <span>
                  {stock.stock_code} · {stock.market}
                  {securityLabel(stock.security_type) && ` · ${securityLabel(stock.security_type)}`}
                  {stock.market_value ? ` · 시총 ${formatMarketValue(stock.market_value)}` : ""}
                </span>
              </div>
              {isWatched(stock.stock_code) ? (
                <span className="tag">등록됨</span>
              ) : (
                <button type="button" className="btn-small" onClick={() => handleAdd(stock)}>
                  + 추가
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {search.error && <p className="form-error">{search.error}</p>}
    </div>
  );
}

export default StockSearch;
