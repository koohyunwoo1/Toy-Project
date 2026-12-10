// Claude API로 종목 브리핑 생성 (ANTHROPIC_API_KEY 필요)
const Anthropic = require('@anthropic-ai/sdk');
const AppError = require('../utils/AppError');

const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5';

const SYSTEM_PROMPT = `너는 한국 주식 투자자를 위한 리서치 어시스턴트다.
주어진 종목의 최근 DART 공시 목록과 뉴스 헤드라인만 근거로 브리핑을 작성한다.
- 목록에 없는 사실을 지어내지 않는다. 헤드라인만으로 판단하기 어려우면 그렇다고 쓴다.
- 주가 전망, 목표가, 매수·매도 권유는 쓰지 않는다.
- 같은 사건을 다룬 여러 기사는 하나로 묶는다.
- 문장은 짧고 평이한 한국어로 쓴다.`;

const BRIEFING_SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string', description: '이 종목의 최근 상황을 한 문장으로 요약' },
    points: {
      type: 'array',
      description: '핵심 이슈 3~5개, 중요한 순서대로',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string', description: '이슈 설명 1~2문장' },
          source_ids: { type: 'array', items: { type: 'integer' }, description: '근거가 된 항목 id' },
        },
        required: ['text', 'source_ids'],
        additionalProperties: false,
      },
    },
    disclosure_notes: {
      type: 'array',
      description: '투자자가 알아야 할 공시를 쉬운 말로 풀어쓴 설명 (최대 3개, 없으면 빈 배열)',
      items: {
        type: 'object',
        properties: {
          source_id: { type: 'integer' },
          explanation: { type: 'string', description: '이 공시가 무엇이고 왜 중요한지 1~2문장' },
        },
        required: ['source_id', 'explanation'],
        additionalProperties: false,
      },
    },
    sentiment: { type: 'string', enum: ['POSITIVE', 'NEUTRAL', 'NEGATIVE', 'MIXED'] },
    sentiment_reason: { type: 'string', description: '분위기를 그렇게 판단한 이유 한 문장' },
  },
  required: ['headline', 'points', 'disclosure_notes', 'sentiment', 'sentiment_reason'],
  additionalProperties: false,
};

let client;

function getClient() {
  if (!client) {
    try {
      client = new Anthropic();
    } catch {
      throw new AppError(503, 'Claude API 키가 설정되지 않았습니다. backend/.env 에 ANTHROPIC_API_KEY 를 넣어 주세요.');
    }
  }
  return client;
}

function formatItems(items) {
  const line = (item) =>
    `- [id:${item.id}] ${item.published_at.toISOString().slice(0, 10)} | ${item.publisher || '-'} | ${item.title}`;

  const disclosures = items.filter((item) => item.source_type === 'DISCLOSURE');
  const news = items.filter((item) => item.source_type === 'NEWS');

  return [
    '[DART 공시]',
    disclosures.length ? disclosures.map(line).join('\n') : '- 없음',
    '',
    '[뉴스 헤드라인]',
    news.length ? news.map(line).join('\n') : '- 없음',
  ].join('\n');
}

async function generateBriefing({ stock, items }) {
  const userContent = `종목: ${stock.corp_name} (${stock.stock_code}, ${stock.market || '시장 미상'})
아래는 최근 7일간 수집한 자료다.

${formatItems(items)}

위 자료로 브리핑을 작성해 줘.`;

  let response;
  try {
    response = await getClient().beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // 안전 분류기가 거절하면 서버가 다른 모델로 자동 재시도
      output_config: {
        effort: 'low', // 헤드라인 요약은 깊은 추론이 필요 없어 비용·속도를 우선
        format: { type: 'json_schema', schema: BRIEFING_SCHEMA },
      },
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Anthropic.AuthenticationError) {
      throw new AppError(503, 'Claude API 키가 올바르지 않습니다.');
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new AppError(429, 'Claude API 요청 한도를 넘었습니다. 잠시 후 다시 시도해 주세요.');
    }
    if (error instanceof Anthropic.APIError) {
      console.error('Claude API 오류:', error.status, error.message);
      throw new AppError(502, 'AI 브리핑 생성 중 오류가 발생했습니다.');
    }
    if (error?.constructor?.name === 'CredentialsError') {
      throw new AppError(503, 'Claude API 키가 설정되지 않았습니다. backend/.env 에 ANTHROPIC_API_KEY 를 넣어 주세요.');
    }
    throw error;
  }

  if (response.stop_reason === 'refusal') {
    throw new AppError(502, 'AI가 이 요청에 대한 브리핑을 거절했습니다.');
  }
  if (response.stop_reason === 'max_tokens') {
    throw new AppError(502, 'AI 응답이 너무 길어 중간에 잘렸습니다.');
  }

  const textBlock = response.content.find((block) => block.type === 'text');
  return { content: JSON.parse(textBlock.text), model: response.model };
}

module.exports = { generateBriefing };
