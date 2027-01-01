// Classes communes des liens : un lien se reconnaît et réagit de la même façon sur toutes les pages.
const LINK_BASE =
  "text-signal-strong hover:text-lagoon focus-visible:outline-signal rounded-sm font-medium underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2";

// Lien dans une phrase : toujours souligné, la couleur seule ne suffit pas à le distinguer du texte voisin.
export const TEXT_LINK_CLASS = `${LINK_BASE} underline`;

// Lien seul, dans une cellule ou un en-tête : sa place suffit à le distinguer, il se souligne au survol.
export const LINK_CLASS = `${LINK_BASE} hover:underline`;

// Lien placé dans l'action d'un panneau, à la taille des boutons.
export const PANEL_LINK_CLASS = `${LINK_CLASS} text-sm`;
