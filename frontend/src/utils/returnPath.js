// 로그인 후 돌아갈 주소. 우리 사이트 안의 경로만 허용한다 ('//다른사이트' 같은 주소 차단)
export function returnPath(location) {
  const from = location.state?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : "/";
}
