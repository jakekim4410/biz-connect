const art = {
  buyer: (
    <>
      <path fill="#e1eaff" d="m14 61 30-12 37 12-30 13z" />
      <path fill="#fff" d="M19 57V26l22-9 16 7v34L37 67Z" />
      <path fill="#acc7ff" d="M19 26l18 7v34l-18-10z" />
      <path d="M37 33l20-9M25 36l6 2m-6 7 6 2m-6 7 6 2m13-18 6-2m-6 11 6-2" />
      <circle cx="64" cy="46" r="14" fill="#69f2da" />
      <path d="m74 56 9 9M58 46l4 4 8-9" />
    </>
  ),
  startup: (
    <>
      <path fill="#c3f7ee" d="m19 56-5 12 15-4 6-8-7-6z" />
      <path fill="#98baff" d="M32 39 17 38l11-11 17-2m4 25-1 15 11-11 2-17" />
      <path fill="white" d="M27 45Q43 15 74 13 71 43 41 59Z" />
      <path fill="#58e8d2" d="M56 17q9-4 18-4-1 10-5 18z" />
      <circle cx="50" cy="36" r="6" fill="#c9ddff" />
      <path d="M19 17v9m-5-5h10m49 32v10m-5-5h10" />
    </>
  ),
  match: (
    <>
      <rect
        x="11"
        y="20"
        width="46"
        height="40"
        rx="6"
        fill="#c6daff"
        transform="rotate(-9 34 40)"
      />
      <rect x="34" y="16" width="46" height="45" rx="6" fill="white" />
      <circle cx="57" cy="31" r="7" fill="#79eeda" />
      <path d="M44 50c3-12 23-12 26 0M22 35h6m-6 9h6" />
      <circle cx="72" cy="56" r="10" fill="#78eedc" />
      <path d="m79 64 6 6" />
    </>
  ),
  date: (
    <>
      <rect x="15" y="16" width="59" height="48" rx="8" fill="#fff" />
      <path fill="#c5d9ff" d="M15 30v-6q0-8 8-8h43q8 0 8 8v6z" />
      <path d="M30 10v11m28-11v11M27 40h5m9 0h5M27 51h5m9 0h5" />
      <circle cx="68" cy="54" r="15" fill="#63ead2" />
      <path d="m61 54 5 5 10-11" />
    </>
  ),
  video: (
    <>
      <rect x="11" y="14" width="69" height="46" rx="5" fill="#fff" />
      <path d="M18 52h55M45 60v7m-13 0h25" />
      <rect x="22" y="24" width="32" height="20" rx="5" fill="#abcaff" />
      <path fill="#59eed3" d="m54 31 14-7v20l-14-7z" />
    </>
  ),
  journal: (
    <>
      <rect x="16" y="16" width="47" height="51" rx="6" fill="#a9c9ff" />
      <rect x="24" y="11" width="47" height="51" rx="6" fill="#fff" />
      <path d="M35 24h23m-23 9h17m-17 9h10" />
      <path fill="#65efd6" d="m51 53 23-23 8 8-23 23-12 4z" />
      <path d="m69 35 8 8" />
    </>
  ),
  pass: (
    <>
      <path fill="#acc7ff" d="M9 27 69 14l7 32L16 59z" />
      <rect x="18" y="24" width="62" height="41" rx="6" fill="#fff" />
      <path
        fill="#65efd6"
        d="M62 29q1 13 14 15-12 1-14 15-2-13-14-15 12-2 14-15Z"
      />
      <path d="M28 38h14m-14 9h9m-9 8h18" />
    </>
  ),
};
export default function ServiceArt({ kind }: { kind: keyof typeof art }) {
  return (
    <svg
      className="service-art"
      viewBox="0 0 92 80"
      width="92"
      height="80"
      aria-hidden="true"
      stroke="#1744b8"
      strokeWidth="2.6"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {art[kind]}
    </svg>
  );
}
