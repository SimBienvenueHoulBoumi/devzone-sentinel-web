// Comparaison de forme entre la réponse du faux serveur et celle de la sentinelle réelle : seuls la présence des
// champs et leur type JSON comptent, jamais les valeurs (les données des deux côtés diffèrent).
// - null d'un côté : champ nullable, accepté ;
// - tableaux : chaque élément est rapproché de l'élément de l'autre côté qui lui ressemble le plus (les listes
//   mélangent parfois deux sortes d'entrées, comme le cluster courant et les clusters enregistrés) ;
// - un tableau vide d'un côté ne dit rien de ses éléments : il n'est pas comparé plus loin.

function kind(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function closest(
  item: unknown,
  candidates: unknown[],
  path: string,
  flip: boolean,
) {
  let best: string[] | undefined;
  for (const candidate of candidates) {
    const diffs = flip
      ? shapeDiff(candidate, item, path)
      : shapeDiff(item, candidate, path);
    if (!best || diffs.length < best.length) best = diffs;
    if (best.length === 0) break;
  }
  return best ?? [];
}

// shapeDiff renvoie les écarts lisibles, un par ligne ; une liste vide veut dire « même forme ».
export function shapeDiff(fake: unknown, real: unknown, path = "$"): string[] {
  const fakeKind = kind(fake);
  const realKind = kind(real);
  if (fakeKind === "null" || realKind === "null") return [];
  if (fakeKind !== realKind) {
    return [
      `${path}: ${fakeKind} in the fake API, ${realKind} in the real sentinel`,
    ];
  }
  if (fakeKind === "array") {
    const fakeItems = fake as unknown[];
    const realItems = real as unknown[];
    if (fakeItems.length === 0 || realItems.length === 0) return [];
    const diffs = new Set<string>();
    for (const item of fakeItems) {
      for (const d of closest(item, realItems, `${path}[]`, false))
        diffs.add(d);
    }
    for (const item of realItems) {
      for (const d of closest(item, fakeItems, `${path}[]`, true)) diffs.add(d);
    }
    return [...diffs];
  }
  if (fakeKind !== "object") return [];
  const fakeObject = fake as Record<string, unknown>;
  const realObject = real as Record<string, unknown>;
  const diffs: string[] = [];
  for (const key of Object.keys(fakeObject)) {
    if (!(key in realObject)) {
      diffs.push(`${path}.${key}: only in the fake API`);
      continue;
    }
    diffs.push(
      ...shapeDiff(fakeObject[key], realObject[key], `${path}.${key}`),
    );
  }
  for (const key of Object.keys(realObject)) {
    if (!(key in fakeObject))
      diffs.push(`${path}.${key}: only in the real sentinel`);
  }
  return diffs;
}
