/**
 * Leaderboard/multiplayer names: Nazi words and codes, the N-word, racist slurs and names of Nazi leaders,
 * dictators and terrorists are refused (29.11.2026). Ordinary swear words are allowed on purpose.
 * The database checks the same patterns (public.name_is_hateful, supabase/migrations/20261130_hate_names.sql);
 * keep both lists in step.
 */
const LETTERS: RegExp[] = [
  /hitler/,
  /nazi(?![mrfl])/,
  /siegheil/,
  /heilh/,
  /hakenkreuz/,
  /swastika/,
  /gestapo/,
  /waffenss/,
  /nsdap/,
  /reichsfuehrer/,
  /fuehrer/,
  /fuhrer/,
  /holocaust/,
  /auschwitz/,
  /gaskammer/,
  /zyklonb/,
  /endloesung/,
  /untermensch/,
  /arier/,
  /whitepower/,
  /whitepride/,
  /kukluxklan/,
  /kkk/,
  /judenraus/,
  /judensau/,
  /sieghei/,
  /n+i+g{2,}/,
  /nigg/,
  /n+e+g+e+r/,
  /negro/,
  /kanake/,
  /kanacke/,
  /zigeuner/,
  /bimbo/,
  /schlitzauge/,
  /kameltreiber/,
  /polacke/,
  /musel/,
  /kike/,
  /chink/,
  /wetback/,
  /sandnig/,
  /himmler/,
  /goebbels/,
  /goering/,
  /mengele/,
  /eichmann/,
  /heydrich/,
  /mussolini/,
  /stalin(?!grad)/,
  /polpot/,
  /breivik/,
  /binladen/,
  /baghdadi/,
  /zarqawi/
];
const WITH_DIGITS: RegExp[] = [/1488/, /hh88/, /88hh/, /14words/];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" };

function letters(name: string) {
  return name
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[0134578@$]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z]/g, "");
}

export function isHatefulName(name: string): boolean {
  const l = letters(name);
  const d = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return LETTERS.some((r) => r.test(l)) || WITH_DIGITS.some((r) => r.test(d));
}
