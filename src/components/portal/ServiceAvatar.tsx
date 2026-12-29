// Fonds possibles d'une vignette ; le texte graphite y garde le contraste AA.
const BACKGROUNDS = [
  "bg-series-1/20",
  "bg-series-2/20",
  "bg-series-3/20",
  "bg-series-4/20",
  "bg-series-5/20",
  "bg-series-7/20",
];

// Vignette d'un service : son initiale sur une teinte tirée de son nom, donc la même partout et à chaque visite.
// Décorative : le nom est écrit à côté.
export function ServiceAvatar({ name }: { name: string }) {
  const sum = Array.from(name).reduce(
    (total, letter) => total + (letter.codePointAt(0) ?? 0),
    0,
  );
  return (
    <span
      aria-hidden="true"
      className={`font-display flex size-10 shrink-0 items-center justify-center rounded-lg text-lg font-semibold ${BACKGROUNDS[sum % BACKGROUNDS.length]}`}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
