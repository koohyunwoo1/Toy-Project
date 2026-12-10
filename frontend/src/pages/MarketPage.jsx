import MarketBoard from "../components/market/MarketBoard";
import SectorBoard from "../components/market/SectorBoard";

// 주가 탭: 주요 지수 + 급등·급락
function MarketPage() {
  return (
    <div className="market-page">
      <div className="page-head">
        <div>
          <span className="eyebrow">MARKET</span>
          <h1>오늘의 시장</h1>
          <p className="muted">주요 지수와 오늘 크게 오르고 내린 종목을 한눈에 봐요. 1분마다 자동으로 갱신돼요.</p>
        </div>
      </div>
      <MarketBoard />
      <SectorBoard />
    </div>
  );
}

export default MarketPage;
