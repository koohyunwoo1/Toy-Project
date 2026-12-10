import { useCallback, useEffect, useRef, useState } from "react";

// fetchPage({ type, limit, offset }) → axios 응답 (data.items)
export function usePagedFeed(fetchPage, type, pageSize = 30) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(
    async (offset) => {
      const id = ++requestId.current;
      setLoading(true);
      try {
        const response = await fetchPage({ type: type || undefined, limit: pageSize, offset });
        if (id !== requestId.current) return; // 더 최신 요청이 있으면 무시
        const page = response.data.items;
        setItems((prev) => (offset === 0 ? page : [...prev, ...page]));
        setHasMore(page.length === pageSize);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [fetchPage, type, pageSize]
  );

  useEffect(() => {
    load(0);
  }, [load]);

  return {
    items,
    loading,
    hasMore,
    reload: () => load(0),
    loadMore: () => load(items.length),
  };
}
