// HTTP 상태코드를 함께 담는 에러. 서비스 계층에서 던지면 errorHandler가 응답으로 바꾼다.
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = AppError;
