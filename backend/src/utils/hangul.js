// 한글 초성 추출: '삼성전자' → 'ㅅㅅㅈㅈ'
const CHOSUNG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

function toChosung(text = '') {
  return [...text]
    .map((ch) => {
      const code = ch.charCodeAt(0) - 0xac00;
      return code >= 0 && code <= 11171 ? CHOSUNG[Math.floor(code / 588)] : ch.toLowerCase();
    })
    .join('');
}

// 입력이 전부 초성(ㄱ~ㅎ)인지
function isChosungOnly(text) {
  return /^[ㄱ-ㅎ]+$/.test(text);
}

module.exports = { toChosung, isChosungOnly };
