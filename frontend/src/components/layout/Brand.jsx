import { Link } from "react-router-dom";
import { BRAND_NAME } from "../../utils/brand";

// 로고: 글자 '주목' + 라임 점
function Brand({ className = "" }) {
  return (
    <Link to="/" className={`brand ${className}`.trim()} aria-label={`${BRAND_NAME} 홈`}>
      {BRAND_NAME}
      <span className="brand-dot" aria-hidden="true" />
    </Link>
  );
}

export default Brand;
