// 공식 발표로 확인한 일정만 넣는다. 일정이 바뀌면 여기를 고치고 npm run db:migrate 를 다시 실행.

const BOK_SOURCE = 'https://www.bok.or.kr/portal/singl/crncyPolicyDrcMtg/listYear.do?menuNo=200755';
const FED_SOURCE = 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261112a.htm';

// 한국은행 금통위 통화정책방향 결정회의 (2026-10-29 의결)
const bokDates = ['2027-01-14', '2027-02-25', '2027-04-09', '2027-05-27', '2027-07-15', '2027-08-26', '2027-10-15', '2027-11-25'];

// FOMC: 이틀 회의 중 결정이 발표되는 둘째 날 (미국 동부시간, 2026-11-12 수정 일정)
const fomcDates = ['2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-11-17'];

const marketEvents = [
  ...bokDates.map((date) => ({
    event_date: date,
    title: '한국은행 기준금리 결정 (금통위)',
    category: 'KR_RATE',
    description: '금융통화위원회 통화정책방향 결정회의',
    source_url: BOK_SOURCE,
  })),
  ...fomcDates.map((date) => ({
    event_date: date,
    title: 'FOMC 기준금리 결정',
    category: 'US_RATE',
    description: '미국 동부시간 기준 발표일. 한국시간으로는 다음 날 새벽에 결과가 나온다.',
    source_url: FED_SOURCE,
  })),
  {
    event_date: '2027-10-27',
    title: 'FOMC 전략 회의 (금리 결정 없음)',
    category: 'US_RATE',
    description: '10월 26~27일 회의는 중장기 통화정책 전략만 논의하고 금리 결정은 발표하지 않는다.',
    source_url: FED_SOURCE,
  },
];

module.exports = marketEvents;
