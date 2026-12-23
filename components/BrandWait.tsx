export default function BrandWait() {
  return (
    <div
      className="brand-wait"
      role="status"
      aria-label="불러오는 중 · Loading"
    >
      <svg
        width="76"
        height="48"
        viewBox="0 0 80 52"
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path
          pathLength="100"
          d="M40 26C49 15 53 9 60 9C76 9 79 35 62 39C53 41 47 33 40 26S27 11 18 13C1 17 4 43 20 43C27 43 31 37 40 26Z"
        />
      </svg>
      <span>BizConnect</span>
    </div>
  );
}
