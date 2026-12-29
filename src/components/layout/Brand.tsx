// Marque : un D plein et un E en trois traits, de blocs assemblés, puis le nom. Le dessin est décoratif, le nom porte le sens.
// Posée sur le bandeau pétrole : ses deux couleurs ne servent pas sur fond clair.
export function Brand() {
  return (
    <span className="font-display text-paper flex items-center gap-2.5 text-xl font-bold">
      <svg aria-hidden="true" viewBox="0 0 26 26" className="size-6.5">
        <path d="M2 3h9a10 10 0 0 1 0 20H2z" className="fill-beacon" />
        <path
          d="M15 3h9v4h-9zM19 11h5v4h-5zM15 19h9v4h-9z"
          className="fill-reef"
        />
      </svg>
      devzone
    </span>
  );
}
