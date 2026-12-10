import { useEffect, useRef, useState } from "react";
import { stockApi } from "../api/stockApi";
import { errorMessage } from "../api/http";

// 종목 검색 공통 동작: 입력 200ms 후 검색, 바깥 클릭 시 닫기, ↑↓·Enter·Esc 키 처리
// inputProps(onPick): 입력창에 펼쳐 넣는 속성. onPick(stock) 은 Enter 로 고른 종목을 받는다
export function useStockSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [error, setError] = useState("");
  const boxRef = useRef(null);

  const q = query.trim();

  useEffect(() => {
    if (!q) return undefined;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const response = await stockApi.search(q);
        if (!cancelled) {
          setResults(response.data.stocks);
          setActive(0);
          setOpen(true);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err, "검색에 실패했습니다."));
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q]);

  useEffect(() => {
    const close = (event) => {
      if (boxRef.current && !boxRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const changeQuery = (value) => {
    setQuery(value);
    if (!value.trim()) setResults([]);
  };

  const reset = () => {
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  const handleKeyDown = (event, onPick) => {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open || results.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      onPick(results[active]);
    }
  };

  return {
    query,
    q,
    results,
    active,
    setActive,
    error,
    setError,
    boxRef,
    visible: open && Boolean(q),
    inputProps: (onPick) => ({
      value: query,
      onChange: (event) => changeQuery(event.target.value),
      onFocus: () => results.length && setOpen(true),
      onKeyDown: (event) => handleKeyDown(event, onPick),
      role: "combobox",
      "aria-expanded": open && Boolean(q),
    }),
    reset,
  };
}
