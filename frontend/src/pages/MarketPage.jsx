import MarketBoard from "../components/market/MarketBoard";
import SectorBoard from "../components/market/SectorBoard";

// 주가 탭: 주요 지수 + 등락률 순위 + 업종별 등락 (최근 거래일 종가 기준)
function MarketPage() {
  return (
    <div className="market-page">
      <div className="page-head">
        <div>
          <span className="eyebrow">MARKET</span>
          <h1>시장 요약</h1>
          <p className="muted">최근 거래일 종가 기준으로 주요 지수, 많이 오르고 내린 종목, 업종별 등락을 봐요. 공공데이터라 하루 1번(다음 날 오후 1시 이후) 갱신돼요.</p>
        </div>
      </div>
      <MarketBoard />
      <SectorBoard />
    </div>
  );
}

export default MarketPage;
