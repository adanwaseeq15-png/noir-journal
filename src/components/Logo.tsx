/**
 * Noir mark: a single-stroke "N" — up, diagonal, up — drawn like the
 * first and last legs of a balance curve, inside a rounded square.
 * Colors come from the theme variables, so the mark inverts cleanly
 * between the white and black themes.
 */
export default function Logo() {
  return (
    <span className="logo">
      <svg className="logo-mark" viewBox="0 0 44 44" aria-hidden="true">
        <rect x="1.5" y="1.5" width="41" height="41" rx="11" />
        <path d="M14 31 V13 L30 31 V13" />
      </svg>
      <span className="logo-type">
        Noir <span>Journal</span>
      </span>
    </span>
  );
}
