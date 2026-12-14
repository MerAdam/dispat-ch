// Règles du jeu : types de moyens, motifs, questions et scénarios d'appel.
// Tout est simplifié et en partie fictif.

export type Poste = '118' | '144' | '117';
export const POSTES: Poste[] = ['118', '144', '117'];

/** [libellé, vitesse km/h, délai de départ en min, aérien ?] */
export const TY: Record<string, [string, number, number, boolean?]> = {
  TP: ['Tonne-pompe', 40, 1],
  ECH: ['Échelle', 36, 1],
  PR: ['Premiers secours', 48, 1],
  DES: ['Désincarcération', 40, 1],
  CH: ['Chimique et gaz', 38, 1],
  VOL: ['Volontaires, tonne-pompe', 40, 5],
  AMB: ['Ambulance', 48, 1],
  SMUR: ['SMUR, médecin', 55, 1],
  HELI: ['Hélicoptère', 190, 3, true],
  PAT: ['Patrouille', 48, 1],
  MOTO: ['Motard', 55, 1],
  BRI: ["Brigade d'intervention", 45, 2],
  CHIEN: ['Maître-chien', 45, 2],
};
/** Un moyen de type k peut être remplacé par ces types. */
export const EQ: Record<string, string[]> = { TP: ['TP', 'VOL'] };
export const fits = (k: string, t: string) => k === t || (EQ[k] || []).includes(t);

export interface Motif { id: string; l: string; need: Record<string, number>; d: number; p: Poste; kw: string }
const MOT_SRC: Record<Poste, [string, string, Record<string, number>, number][]> = {
  '118': [
    ['f_app', "Feu d'appartement", { TP: 2, ECH: 1, PR: 1 }, 20],
    ['f_veh', 'Feu de véhicule', { TP: 1 }, 10],
    ['f_pou', 'Feu de poubelle ou de container', { TP: 1 }, 6],
    ['inc', 'Accident, personne incarcérée', { DES: 1, TP: 1, PR: 1 }, 18],
    ['inond', 'Inondation de cave ou de local', { TP: 1 }, 12],
    ['asc', 'Personne bloquée dans un ascenseur', { PR: 1 }, 8],
    ['gaz', 'Odeur de gaz', { CH: 1, TP: 1 }, 12],
    ['brous', 'Feu de broussailles ou de champ', { TP: 2 }, 15],
    ['anim', 'Animal en difficulté', { PR: 1 }, 8],
    ['n118', "Pas d'engagement, appel non fondé", {}, 0],
  ],
  '144': [
    ['acr', 'Arrêt cardio-respiratoire', { AMB: 1, SMUR: 1 }, 15],
    ['thor', 'Douleur thoracique', { AMB: 1, SMUR: 1 }, 12],
    ['chute', 'Chute de personne âgée', { AMB: 1 }, 10],
    ['avp', 'Accident de la route avec blessé', { AMB: 1, SMUR: 1 }, 14],
    ['mal', 'Malaise', { AMB: 1 }, 8],
    ['resp', 'Difficulté respiratoire', { AMB: 1 }, 10],
    ['heli', 'Blessé grave, accès difficile', { HELI: 1, AMB: 1 }, 15],
    ['n144', "Pas d'engagement, conseil ou appel non fondé", {}, 0],
  ],
  '117': [
    ['camb', 'Cambriolage en cours', { PAT: 2, CHIEN: 1 }, 14],
    ['accm', 'Accident, dégâts matériels', { PAT: 1 }, 10],
    ['bag', 'Bagarre sur la voie publique', { PAT: 2 }, 10],
    ['tap', 'Tapage nocturne', { PAT: 1 }, 6],
    ['disp', 'Personne disparue', { PAT: 1, CHIEN: 1 }, 18],
    ['arme', 'Personne armée menaçante', { BRI: 1, PAT: 2 }, 15],
    ['ctr', 'Véhicule à contresens', { MOTO: 1, PAT: 1 }, 10],
    ['secu', "Sécurisation d'un périmètre", { PAT: 1 }, 12],
    ['n117', "Pas d'engagement, appel non fondé", {}, 0],
  ],
};
export const MOT: Record<string, Motif> = {};
export const MOTL = {} as Record<Poste, Motif[]>;
/** Mots-clés pour retrouver un motif en tapant. */
const KW: Record<string, string> = {
  f_app: 'feu incendie appartement immeuble fumee logement maison',
  f_veh: 'feu incendie voiture vehicule auto moto camion parking',
  f_pou: 'feu incendie poubelle container benne dechets',
  inc: 'accident route voiture incarceree coince desincarceration avp collision',
  inond: 'inondation eau cave fuite conduite degat',
  asc: 'ascenseur bloque coince personne',
  gaz: 'gaz odeur fuite',
  brous: 'feu incendie champ broussailles foret herbe',
  anim: 'animal chien chat sauvetage canal',
  n118: 'non fonde faux appel renseignement rien',
  acr: 'arret cardiaque respiratoire inconscient reanimation acr massage',
  thor: 'douleur poitrine thoracique coeur infarctus',
  chute: 'chute tombe personne agee hanche',
  avp: 'accident route blesse scooter voiture moto avp',
  mal: 'malaise evanoui perte connaissance',
  resp: 'respiration asthme essouffle detresse respiratoire',
  heli: 'helicoptere ravin acces difficile randonneur montagne',
  n144: 'non fonde conseil medecin rendez vous faux appel',
  camb: 'cambriolage vol effraction voleur',
  accm: 'accident degats materiels constat accrochage',
  bag: 'bagarre rixe coups violence',
  tap: 'tapage bruit musique voisins fete',
  disp: 'disparition personne disparue alzheimer enfant',
  arme: 'arme couteau pistolet menace',
  ctr: 'contresens autoroute circulation',
  secu: 'securisation perimetre bouclage',
  n117: 'non fonde faux appel cles renseignement',
};
for (const p of POSTES) MOTL[p] = MOT_SRC[p].map(([id, l, need, d]) => (MOT[id] = { id, l, need, d, p, kw: KW[id] || '' }));
export const isNul = (id: string) => !!id && !Object.keys(MOT[id].need).length;
/** Petits sinistres où les volontaires suffisent (bonus). */
export const MINOR = ['f_pou', 'inond', 'f_veh', 'brous'];

export const QS: Record<Poste, [string, string][]> = {
  '118': [['ou', 'Où êtes-vous exactement ?'], ['quoi', 'Que se passe-t-il ?'], ['vict', 'Y a-t-il des blessés ou des personnes bloquées ?'], ['det', 'Décrivez-moi ce que vous voyez.'], ['tel', 'Votre numéro de rappel ?']],
  '144': [['ou', 'Où êtes-vous exactement ?'], ['quoi', 'Que se passe-t-il ?'], ['cons', 'La personne est-elle consciente ? Respire-t-elle ?'], ['age', 'Quel âge a la personne ?'], ['tel', 'Votre numéro de rappel ?']],
  '117': [['ou', 'Où êtes-vous exactement ?'], ['quoi', 'Que se passe-t-il ?'], ['arme', 'Voyez-vous une arme ?'], ['desc', 'Pouvez-vous décrire les personnes ?'], ['tel', 'Votre numéro de rappel ?']],
};
export type Partenaire = Poste | 'SIG';
/** Phrase d'accueil de l'opérateur. */
export const ACCUEIL: Record<Poste, string> = { '118': "118 pompiers, j'écoute ?", '144': "144 urgences sanitaires, j'écoute ?", '117': "Police, 117, j'écoute ?" };
/** Ce que dit l'appelant quand on ne fait rien. */
export const IMPATIENCE = [
  'Allô ? Vous êtes toujours là ?',
  "Vous m'entendez ? Il faut venir vite !",
  "Mais qu'est-ce que vous faites ? Envoyez quelqu'un, s'il vous plaît !",
  "Bon, je raccroche si personne ne m'écoute…",
];
/** Phrase de l'opérateur une fois le départ engagé. */
export const RASSURER = 'Les secours sont en route.';
export const REPONSE_OK = ["D'accord.", 'Ok, merci.', 'Merci beaucoup.', 'Ok, ok… merci.', "D'accord, j'attends devant."];
/** Plus rare : l'appelant panique ou s'énerve. */
export const REPONSE_DEGEN = [
  'En route ? Mais ça fait des heures que j\'attends, dépêchez-vous !',
  "Mais ça empire, là ! Qu'est-ce que je fais en attendant ?",
  "Vous êtes sûrs ? Je ne vois personne arriver… J'ai peur !",
];
/** Si l'on ne dit pas à l'appelant que les secours arrivent. */
export const ATTENTE_ENGAGE = ["Allô ? Vous envoyez quelqu'un ?", 'Vous êtes encore là ? Ils viennent, oui ou non ?'];
export const ATTENTE_FIN = 'Euh… je peux raccrocher, maintenant ?';

/** Ce qu'un partenaire doit savoir quand on le prévient (bonne réponse et leurres). */
export const DEMANDES_PART: Record<Partenaire, string[]> = {
  '117': ['Circulation et constat', 'Sécurisation du périmètre', 'Personne agressive sur place', 'Recherche de personne'],
  '144': ['Blessé à prendre en charge', 'Personne intoxiquée par la fumée', 'Personne en arrêt cardiaque', 'Personne en malaise'],
  '118': ['Désincarcération', 'Feu à éteindre', 'Ouverture de porte', 'Sauvetage d\'animal'],
  SIG: ['Coupure du gaz', "Coupure de l'eau", "Coupure de l'électricité"],
};
/** Bonne réponse selon le motif réel et le partenaire. */
export const BESOIN_PART: Record<string, Partial<Record<Partenaire, string>>> = {
  f_app: { '144': 'Personne intoxiquée par la fumée' },
  inc: { '144': 'Blessé à prendre en charge', '117': 'Circulation et constat' },
  inond: { SIG: "Coupure de l'eau" },
  gaz: { SIG: 'Coupure du gaz', '117': 'Sécurisation du périmètre' },
  avp: { '117': 'Circulation et constat', '118': 'Désincarcération' },
  bag: { '144': 'Blessé à prendre en charge' },
  arme: { '144': 'Blessé à prendre en charge' },
};
export const LIGNE: Record<Partenaire, string> = { '117': 'CECAL police', '144': 'Centrale 144', '118': 'CTA 118 pompiers', SIG: 'Piquet SIG' };

export const PARTS: Record<Poste, Partenaire[]> = { '118': ['144', '117', 'SIG'], '144': ['118', '117'], '117': ['118', '144'] };
export const PN: Record<Partenaire, string> = { '118': 'Pompiers 118', '144': 'Sanitaire 144', '117': 'Police 117', SIG: 'SIG, gaz et eau' };
export const NAME: Record<Poste, string> = { '118': 'Pompiers', '144': 'Sanitaire', '117': 'Police' };

/** Où peut avoir lieu l'appel : u = zone urbaine, r = campagne, hw = autoroute. */
export type Pool = 'u' | 'r' | 'hw' | '*';
/** Type de lieu exigé près de l'adresse (voir les bits calculés par le script de données). */
export type Lieu = 'eau' | 'bar' | 'magasin' | 'arret' | 'parking' | 'axe';
/** Détails du lieu, pour personnaliser la phrase de l'appelant. */
export interface LieuX { eau?: string }
export interface Scenario {
  m: string;
  pool: Pool;
  lieu?: Lieu;
  o: (L: string, X: LieuX) => string;
  /** Phrase d'un deuxième appelant qui voit le même événement depuis ailleurs (doublon). */
  d?: (L: string) => string;
  a: Record<string, string>;
  pa?: Partenaire[];
  x?: Partial<Record<Partenaire, string>>;
  xf?: boolean;
}

export const SCEN: Record<Poste, Scenario[]> = {
  '118': [
    { m: 'f_app', pool: 'u', d: (L) => `Je vois de la fumée sortir d'un immeuble en face de chez moi, ${L} !`, o: (L) => `Il y a de la fumée noire qui sort d'une fenêtre de mon immeuble, ${L} ! Ça sent le brûlé partout.`, a: { quoi: 'Le feu est au troisième étage, chez mes voisins. On voit des flammes maintenant.', vict: "Ma voisine âgée est peut-être encore à l'intérieur, elle ne répond pas !", det: "La fumée envahit la cage d'escalier, on ne peut plus descendre." }, pa: ['144'], x: { '144': 'resp' } },
    { m: 'f_veh', pool: 'u', lieu: 'parking', d: (L) => `Il y a une voiture qui brûle sur le parking, je suis juste à côté, ${L}.`, o: (L) => `Une voiture est en feu sur le parking, ${L} !`, a: { quoi: 'Le moteur brûle, il y a des petites explosions.', vict: 'Non, le conducteur est sorti, il va bien.', det: "Elle est garée tout près d'autres voitures." } },
    { m: 'f_pou', pool: 'u', o: (L) => `Un container à poubelles brûle devant chez moi, ${L}.`, a: { quoi: "C'est un gros container, les flammes font un mètre.", vict: 'Non, personne.', det: 'Il est contre une haie, mais loin des maisons.' } },
    { m: 'inc', pool: 'u', lieu: 'axe', d: (L) => `Je viens de voir un gros accident, ${L}, il y a quelqu'un de coincé !`, o: (L) => `Accident grave ! Deux voitures, ${L}, quelqu'un est coincé dans sa voiture !`, a: { quoi: 'Choc frontal. Une voiture est sur le toit.', vict: "Le conducteur est coincé, il saigne de la tête. L'autre est sorti.", det: "Il y a de l'essence qui coule par terre et ça bloque la route." }, pa: ['144', '117'], x: { '144': 'avp', '117': 'accm' } },
    { m: 'inond', pool: 'u', o: (L) => `Ma cave est inondée et l'eau monte, ${L}.`, a: { quoi: "Une conduite a éclaté je crois, il y a vingt centimètres d'eau.", vict: "Non, personne n'est blessé.", det: "L'eau arrive vers le tableau électrique et ça jaillit encore du tuyau." }, pa: ['SIG'] },
    { m: 'asc', pool: 'u', o: (L) => `Je suis bloqué dans l'ascenseur avec ma fille, ${L}.`, a: { quoi: "Il s'est arrêté entre deux étages.", vict: 'Non, on va bien, mais elle a très peur.', det: 'La lumière marche encore.' } },
    { m: 'gaz', pool: 'u', d: (L) => `Ça sent le gaz jusque dans la rue, ${L}.`, o: (L) => `Ça sent très fort le gaz dans l'immeuble, ${L}.`, a: { quoi: "L'odeur est dans tout le hall d'entrée.", vict: "Personne n'a de malaise, mais il y a beaucoup d'habitants.", det: 'Il faudrait faire sortir les gens et bloquer la rue, non ?' }, pa: ['SIG', '117'], x: { '117': 'secu' } },
    { m: 'brous', pool: 'r', d: (L) => `On voit de la fumée qui monte d'un champ, depuis ${L}.`, o: (L) => `Il y a un feu dans les champs, ${L}, ça s'étend vite avec la bise !`, a: { quoi: 'Les herbes sèches brûlent sur une grande surface.', vict: 'Non, personne.', det: 'Le feu avance vers une ferme.' } },
    { m: 'anim', pool: 'u', lieu: 'eau', o: (L, X) => `Un chien est tombé dans ${X.eau || "l'eau"} et n'arrive pas à remonter, ${L}.`, a: { quoi: 'Il nage mais les berges sont en béton.', vict: 'Non, juste le chien.', det: 'Il fatigue, il faut faire vite.' } },
    { m: 'n118', pool: 'u', o: () => "Euh, bonjour… c'est pour savoir à quelle heure ferme la piscine ?", a: { quoi: 'Ben, je voulais juste les horaires de la piscine.', vict: 'Non non, tout va bien.', det: 'Rien, je suis chez moi.' } },
  ],
  '144': [
    { m: 'acr', pool: 'u', o: (L) => `Mon mari s'est effondré, il ne respire plus ! ${L} !`, a: { quoi: "Il est tombé d'un coup dans le salon.", cons: "Il ne répond pas, je crois qu'il ne respire plus !", age: 'Il a 67 ans.' } },
    { m: 'thor', pool: 'u', o: (L) => `J'ai une douleur très forte dans la poitrine, ça serre… ${L}.`, a: { quoi: 'Ça a commencé il y a vingt minutes, ça descend dans le bras gauche.', cons: "Je suis conscient mais j'ai du mal à respirer.", age: '52 ans.' } },
    { m: 'chute', pool: 'u', o: (L) => `Ma mère est tombée dans la salle de bain, elle n'arrive pas à se relever, ${L}.`, a: { quoi: 'Elle a glissé en sortant de la douche.', cons: 'Oui, elle parle, elle a très mal à la hanche.', age: '89 ans.' } },
    { m: 'avp', pool: 'u', lieu: 'axe', d: (L) => `Il y a un scooter par terre après un accident, ${L} !`, o: (L) => `Accident entre un scooter et une voiture, ${L} ! Le scooter est par terre.`, a: { quoi: 'Le scootériste a été projeté sur la chaussée.', cons: 'Il bouge un peu, il gémit.', age: 'Un jeune, vingt ans peut-être.' }, pa: ['117'], x: { '117': 'accm' } },
    { m: 'mal', pool: 'u', lieu: 'arret', o: (L) => `Une dame a fait un malaise à l'arrêt de bus, ${L}.`, a: { quoi: 'Elle est tombée par terre, mais elle reprend ses esprits.', cons: 'Elle se réveille, elle est toute pâle.', age: "Une quarantaine d'années." } },
    { m: 'resp', pool: 'u', o: (L) => `Mon fils a du mal à respirer, il siffle, ${L}.`, a: { quoi: 'Il est asthmatique, son spray ne fait plus rien.', cons: 'Oui, il est conscient mais il respire très vite.', age: '8 ans.' } },
    { m: 'heli', pool: 'r', lieu: 'eau', o: (L, X) => `Un promeneur est tombé dans le talus au bord de ${X.eau || 'la rivière'}, ${L} !`, a: { quoi: "Il a chuté d'une dizaine de mètres, on ne peut pas descendre le chercher.", cons: 'Il est conscient mais ne sent plus ses jambes.', age: "Une soixantaine d'années." } },
    { m: 'n144', pool: 'u', o: () => 'Bonjour, je voudrais prendre rendez-vous chez un dermatologue.', a: { quoi: "J'ai un grain de beauté qui me démange depuis des mois.", cons: "Oui, c'est moi qui appelle, je vais bien.", age: '35 ans.' } },
  ],
  '117': [
    { m: 'camb', pool: 'u', o: (L) => `(chuchote) Il y a quelqu'un qui essaie d'entrer chez mes voisins par la fenêtre, ${L} !`, a: { quoi: 'Ils sont deux, ils viennent de casser la vitre.', arme: "Je ne vois pas d'arme.", desc: 'Deux hommes en noir, avec des capuches.' } },
    { m: 'accm', pool: 'u', lieu: 'axe', o: (L) => `Petit accrochage, ${L}, l'autre conducteur refuse de faire le constat.`, a: { quoi: "Il m'a embouti à l'arrière et il veut partir.", arme: 'Non, rien de ce genre.', desc: 'Un homme, voiture grise immatriculée en France.' } },
    { m: 'bag', pool: 'u', lieu: 'bar', d: (L) => `Il y a une grosse bagarre, ça crie, ${L} !`, o: (L) => `Une bagarre devant le bar, ${L}, ils sont plusieurs !`, a: { quoi: "Cinq ou six personnes se frappent, il y en a un par terre.", arme: "Je crois que l'un a une bouteille cassée.", desc: "Des jeunes, une vingtaine d'années." }, pa: ['144'], x: { '144': 'mal' } },
    { m: 'tap', pool: 'u', o: (L) => `Les voisins font la fête depuis 23 heures, ${L}, la musique est insupportable.`, a: { quoi: "Ça fait trois heures que ça dure, j'ai sonné, ils n'ouvrent pas.", arme: 'Non.', desc: 'Je ne les connais pas, ce sont des étudiants.' } },
    { m: 'disp', pool: 'u', o: (L) => `Mon père, qui a la maladie d'Alzheimer, a disparu de la maison, ${L}.`, a: { quoi: 'Il est parti il y a deux heures, sans manteau.', arme: 'Non, bien sûr.', desc: '80 ans, veste bleue et casquette grise.' } },
    { m: 'arme', pool: 'u', lieu: 'magasin', d: (L) => `Un homme avec un couteau menace des gens devant un magasin, ${L} !`, o: (L) => `Un homme menace les clients avec un couteau, ${L} !`, a: { quoi: 'Il crie et agite un couteau devant le magasin.', arme: 'Oui, un grand couteau de cuisine.', desc: 'Un homme, la trentaine, t-shirt rouge.' }, pa: ['144'], x: { '144': 'mal' } },
    { m: 'ctr', pool: 'hw', o: (L) => `Une voiture roule à contresens, ${L} !`, a: { quoi: 'Elle roule vite, les autres font des appels de phares.', arme: 'Je ne sais pas, je suis au volant !', desc: 'Une petite voiture blanche.' } },
    { m: 'n117', pool: 'u', o: () => "J'ai perdu mes clés, vous pouvez venir m'ouvrir la porte ?", a: { quoi: 'Je suis devant chez moi et je n\'ai plus mes clés.', arme: 'Non !', desc: "Il n'y a que moi." } },
  ],
};
