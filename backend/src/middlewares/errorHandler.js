const AppError = require('../utils/AppError');

function notFound(req, res) {
  res.status(404).json({ success: false, message: '요청한 API를 찾을 수 없습니다.' });
}

// Express 5는 async 핸들러의 에러도 여기로 넘겨준다.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ success: false, message: err.message });
  }

  console.error(err);
  res.status(500).json({ success: false, message: '서버 오류가 발생했습니다.' });
}

module.exports = { notFound, errorHandler };
