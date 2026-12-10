import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useStockSearch } from "../../hooks/useStockSearch";
import { formatMarketValue } from "../../utils/format";
import Highlight from "../stock/Highlight";

// 상단바 종목 검색: 고르면 종목 상세 페이지로 이동. 어디서든 '/' 키로 바로 입력
function HeaderSearch() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const search = useStockSearch();
  const { q, results, active, visible, boxRef } = search;

  const go = (stock) => {
    search.reset();
    document.activeElement?.blur();
    navigate(`/stocks/${stock.stock_code}`);
  };

  useEffect(() => {
    const focusOnSlash = (event) => {
      const tag = document.activeElement?.tagName;
      if (event.key !== "/" || tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", focusOnSlash);
    return () => document.removeEventListener("keydown", focusOnSlash);
  }, []);

  return (
    <div className="header-search" ref={boxRef}>
      <svg className="header-search-icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input ref={inputRef} type="search" placeholder="종목 검색" aria-label="종목 검색 후 이동" {...search.inputProps(go)} />
      {!search.query && <kbd className="header-search-key">/</kbd>}

      {visible && (
        <ul className="stock-search-results" role="listbox">
          {results.length === 0 && <li className="stock-search-empty">검색 결과가 없습니다.</li>}
          {results.map((stock, index) => (
            <li
              key={stock.stock_code}
              role="option"
              aria-selected={index === active}
              className={`clickable ${index === active ? "active" : ""}`}
              onMouseEnter={() => search.setActive(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => go(stock)}
            >
              <div>
                <strong>
                  <Highlight text={stock.corp_name} query={q} />
                </strong>
                <span>
                  {stock.stock_code} · {stock.market}
                  {stock.market_value ? ` · 시총 ${formatMarketValue(stock.market_value)}` : ""}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default HeaderSearch;
