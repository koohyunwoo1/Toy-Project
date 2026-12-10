// DART 공시 원문(HTML 또는 DART 전용 XML)을 화면에 넣어도 안전한 HTML 로 바꾼다.
// - 허용한 태그만 새로 만들어 내고, 속성은 colspan/rowspan/정렬만 남긴다 (스크립트·이벤트·링크·스타일 전부 제거)
// - 태그 사이의 글자에 남은 '<', '>' 는 이스케이프한다
const KEEP = new Set(['div', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'p', 'br', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'b', 'strong', 'u', 'pre']);
// DART XML 전용 태그 → HTML 태그
const RENAME = { te: 'td', tu: 'td', title: 'h3', 'cover-title': 'h2', h1: 'h2', h5: 'h4', h6: 'h4' };
const VOID = new Set(['br']);
const CELL = new Set(['td', 'th']);
const ALIGN = { left: 'ta-l', center: 'ta-c', right: 'ta-r' };

function cellAttrs(raw) {
  const out = [];
  for (const name of ['colspan', 'rowspan']) {
    const m = raw.match(new RegExp(`${name}\\s*=\\s*["']?(\\d{1,2})`, 'i'));
    if (m && Number(m[1]) > 1) out.push(`${name}="${Number(m[1])}"`);
  }
  const align = raw.match(/align\s*=\s*["']?(left|center|right)/i);
  if (align) out.push(`class="${ALIGN[align[1].toLowerCase()]}"`);
  return out.length ? ` ${out.join(' ')}` : '';
}

function escapeText(text) {
  return text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function sanitizeDocument(source, maxLength = 600_000) {
  const cleaned = source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<(head|script|style|noscript|iframe|object|svg|math)\b[\s\S]*?<\/\1\s*>/gi, '')
    // DART XML 머리말(서식 버전·회사명·요약 메타데이터). 화면 제목과 겹치거나 의미 없는 값이라 뺀다
    .replace(/<(document-name|formula-version|company-name|summary)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(img|image)\b[^>]*>/gi, '');

  const tagPattern = /<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g;
  let html = '';
  let last = 0;

  for (const match of cleaned.matchAll(tagPattern)) {
    html += escapeText(cleaned.slice(last, match.index));
    last = match.index + match[0].length;

    const closing = match[1] === '/';
    const name = match[2].toLowerCase();
    const tag = RENAME[name] || name;
    if (!KEEP.has(tag)) continue; // 모르는 태그는 버리고 글자만 남긴다

    if (VOID.has(tag)) html += closing ? '' : '<br>';
    else if (closing) html += `</${tag}>`;
    else html += `<${tag}${CELL.has(tag) ? cellAttrs(match[3]) : ''}>`;
  }
  html += escapeText(cleaned.slice(last));

  html = html
    .replace(/[ \t]*\n[\s]*/g, '\n') // 들여쓰기 공백 정리
    .replace(/<(p|div)>(\s|&nbsp;|<br>)*<\/\1>/g, '') // 빈 문단 제거
    .trim();

  if (html.length <= maxLength) return { html, truncated: false };
  // 너무 긴 문서(사업보고서 등)는 앞부분만. 잘린 태그는 브라우저가 알아서 닫는다
  const cut = html.lastIndexOf('</tr>', maxLength);
  return { html: html.slice(0, cut > 0 ? cut + 5 : maxLength), truncated: true };
}

module.exports = { sanitizeDocument };
