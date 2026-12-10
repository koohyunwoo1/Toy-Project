// DART 전자공시 Open API (https://opendart.fss.or.kr) — DART_API_KEY 필요
const AdmZip = require('adm-zip');

const BASE_URL = 'https://opendart.fss.or.kr/api';

function isConfigured() {
  return Boolean(process.env.DART_API_KEY);
}

// 전체 회사 고유번호 목록 (zip 안의 CORPCODE.xml). 상장사만 반환.
async function fetchCorpCodes() {
  const response = await fetch(`${BASE_URL}/corpCode.xml?crtfc_key=${process.env.DART_API_KEY}`);
  const buffer = Buffer.from(await response.arrayBuffer());

  // 키 오류 등은 zip이 아니라 XML/JSON 메시지로 온다 (zip은 'PK'로 시작)
  if (buffer.subarray(0, 2).toString() !== 'PK') {
    throw new Error(`DART 고유번호 요청 실패: ${buffer.toString('utf8').slice(0, 200)}`);
  }

  const xml = new AdmZip(buffer).getEntries()[0].getData().toString('utf8');
  const result = [];

  for (const [, block] of xml.matchAll(/<list>([\s\S]*?)<\/list>/g)) {
    const pick = (tag) => (block.match(new RegExp(`<${tag}>([^<]*)</${tag}>`)) || [])[1]?.trim() || '';
    const stockCode = pick('stock_code');

    if (stockCode) {
      result.push({ corpCode: pick('corp_code'), corpName: pick('corp_name'), stockCode });
    }
  }

  return result;
}

// 공시 목록. bgnDe/endDe는 'YYYYMMDD'
async function fetchDisclosures({ corpCode, bgnDe, endDe }) {
  const params = new URLSearchParams({
    crtfc_key: process.env.DART_API_KEY,
    corp_code: corpCode,
    bgn_de: bgnDe,
    end_de: endDe,
    page_count: '100',
  });

  const response = await fetch(`${BASE_URL}/list.json?${params}`);
  const data = await response.json();

  if (data.status === '013') return []; // 조회된 데이터 없음
  if (data.status !== '000') {
    throw new Error(`DART 공시 조회 실패 (${data.status}): ${data.message}`);
  }

  return data.list.map((item) => ({
    rceptNo: item.rcept_no,
    title: item.report_nm.trim(),
    filer: item.flr_nm,
    receivedYmd: item.rcept_dt,
    url: `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${item.rcept_no}`,
  }));
}

// 공시 원문. zip 안에 본문 문서(접수번호.xml)와 첨부가 들어 있다. 본문은 EUC-KR HTML 또는 UTF-8 DART XML
async function fetchDocument(rceptNo) {
  const params = new URLSearchParams({ crtfc_key: process.env.DART_API_KEY, rcept_no: rceptNo });
  const response = await fetch(`${BASE_URL}/document.xml?${params}`);
  const buffer = Buffer.from(await response.arrayBuffer());

  if (buffer.subarray(0, 2).toString() !== 'PK') {
    throw new Error(`DART 원문 요청 실패: ${buffer.toString('utf8').slice(0, 200)}`);
  }

  const entries = new AdmZip(buffer).getEntries().filter((e) => !e.isDirectory);
  const main = entries.find((e) => e.entryName === `${rceptNo}.xml`)
    || entries.sort((a, b) => b.header.size - a.header.size)[0];
  if (!main) throw new Error('DART 원문 파일이 비어 있습니다.');

  const raw = main.getData();
  // 문서 안에 charset=euc-kr 이라고 적혀 있어도 실제로는 UTF-8 인 경우가 많다.
  // UTF-8 로 엄격하게 읽어 보고, 깨지면 EUC-KR 로 다시 읽는다
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(raw);
  } catch {
    return new TextDecoder('euc-kr').decode(raw);
  }
}

module.exports = { isConfigured, fetchCorpCodes, fetchDisclosures, fetchDocument };
