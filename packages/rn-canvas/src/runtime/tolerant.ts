/**
 * Objet d'exemple « tolérant » : une propriété qui n'existe pas renvoie une valeur neutre au lieu
 * de `undefined`, pour qu'un écran qui lit plus de champs que l'exemple n'en donne (`item.client.email`,
 * `Object.keys(item.details)`, `facture.date.split('/')`) s'affiche au lieu de planter.
 *
 * La valeur neutre est vide dans tous les usages courants : texte `''`, liste `[]` (`.map`, `.filter`,
 * `for…of`), longueur 0, appel sans effet. Les propriétés qui existent gardent leur valeur ; les
 * objets imbriqués sont tolérants à leur tour. Chaque lecture manquante est signalée (`onFill`), pour
 * que l'éditeur puisse dire à l'écran que ces données sont de démonstration.
 *
 * Identité stable : la même lecture donne toujours le même objet (valeurs neutres et enveloppes mises
 * en cache). Sinon, un `useEffect` qui dépend de `facture.client.email` se relancerait à chaque rendu et
 * l'écran partirait en boucle (« Maximum update depth exceeded »).
 */
type Fill = (path: string) => void;
interface Cache {
  onFill: Fill;
  /** Valeurs neutres par chemin. */
  placeholders: Map<string, unknown>;
  /** Enveloppes par objet d'origine. */
  wrapped: WeakMap<object, unknown>;
}

const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;

const noItems = () => ({ next: () => ({ done: true as const, value: undefined }) });
const empty = () => '';
const list = () => [] as unknown[];
const none = () => undefined;

/** Méthodes courantes lues sur une valeur absente : leur résultat vaut « rien » dans leur type. */
const NEUTRAL: Record<string, unknown> = {
  length: 0,
  toString: empty,
  valueOf: empty,
  toJSON: none,
  then: undefined,
  $$typeof: undefined,
  // listes
  map: list, filter: list, flatMap: list, slice: list, concat: list, sort: list, reverse: list,
  forEach: none, find: none, some: () => false, includes: () => false, every: () => true, join: empty,
  // textes
  split: () => [''], trim: empty, replace: empty, toLowerCase: empty, toUpperCase: empty, substring: empty,
  padStart: empty, toFixed: empty, toLocaleString: empty, toLocaleDateString: empty,
};

function placeholder(path: string, cache: Cache): unknown {
  const known = cache.placeholders.get(path);
  if (known) return known;
  // Cible fonction : une valeur absente peut aussi être appelée (`item.getName()`).
  const target = (() => undefined) as unknown as object;
  const made = new Proxy(target, {
    get(_, key) {
      if (typeof key === 'symbol') {
        if (key === Symbol.toPrimitive) return empty;
        if (key === Symbol.iterator) return noItems;
        return undefined;
      }
      if (key in NEUTRAL) return NEUTRAL[key];
      cache.onFill(`${path}.${key}`);
      return placeholder(`${path}.${key}`, cache);
    },
    apply: () => placeholder(`${path}()`, cache),
    has: () => false,
    ownKeys: () => [],
    getOwnPropertyDescriptor: () => undefined,
  });
  cache.placeholders.set(path, made);
  return made;
}

function wrap<T>(value: T, cache: Cache, path: string): T {
  if (!isPlain(value)) return value;
  const known = cache.wrapped.get(value);
  if (known) return known as T;
  const made = new Proxy(value, {
    get(object, key, receiver) {
      if (typeof key === 'symbol') return Reflect.get(object, key, receiver);
      if (key in object) return wrap(Reflect.get(object, key, receiver), cache, path ? `${path}.${key}` : key);
      // Lectures de contrôle (JSON, thenable, React) : comme un objet ordinaire.
      if (key === 'then' || key === 'toJSON' || key === '$$typeof' || key === 'constructor') return Reflect.get(object, key, receiver);
      const full = path ? `${path}.${key}` : key;
      cache.onFill(full);
      return placeholder(full, cache);
    },
  });
  cache.wrapped.set(value, made);
  return made as T;
}

/**
 * `value` enveloppé : ses propriétés existantes inchangées, les absentes neutres. Hors objet simple : tel quel.
 * Un même `cache` pour tous les objets d'un écran garde l'identité des valeurs d'un rendu à l'autre.
 */
export function tolerant<T>(value: T, onFill: Fill, path = '', cache?: Cache): T {
  return wrap(value, cache ?? { onFill, placeholders: new Map(), wrapped: new WeakMap() }, path);
}

/** Cache partagé par les paramètres d'un écran. */
export function tolerantCache(onFill: Fill): Cache {
  return { onFill, placeholders: new Map(), wrapped: new WeakMap() };
}
