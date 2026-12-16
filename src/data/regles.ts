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
  PM: ['Police municipale', 45, 1],
};
/** Un moyen de type k peut être remplacé par ces types. */
export const EQ: Record<string, string[]> = { TP: ['TP', 'VOL'], PM: ['PM', 'PAT'] };
export const fits = (k: string, t: string) => k === t || (EQ[k] || []).includes(t);

export interface Motif { id: string; l: string; need: Record<string, number>; d: number; p: Poste; kw: string }
const MOT_SRC: Record<Poste, [string, string, Record<string, number>, number, string][]> = {
  '118': [
    ['f_app', "Feu d'appartement", { TP: 2, ECH: 1, PR: 1 }, 20, 'feu incendie appartement immeuble fumee logement maison cuisine'],
    ['f_veh', 'Feu de véhicule', { TP: 1 }, 10, 'feu incendie voiture vehicule auto moto camion bus parking'],
    ['f_pou', 'Feu de poubelle ou de container', { TP: 1 }, 6, 'feu incendie poubelle container benne dechets'],
    ['fumee', 'Fumée suspecte', { TP: 1 }, 8, 'fumee odeur brule suspecte'],
    ['alarm', 'Alarme incendie automatique', { TP: 1, ECH: 1 }, 8, 'alarme detecteur incendie automatique sirene'],
    ['inc', 'Accident / Personne incarcérée', { DES: 1, TP: 1, PR: 1 }, 18, 'accident route voiture incarceree coince desincarceration avp collision'],
    ['hydro', 'Hydrocarbures sur la chaussée', { CH: 1 }, 10, 'huile essence hydrocarbures chaussee pollution'],
    ['inond', 'Inondation de cave ou de local', { TP: 1 }, 12, 'inondation eau cave fuite conduite degat'],
    ['asc', 'Personne bloquée dans un ascenseur', { PR: 1 }, 8, 'ascenseur bloque coince personne'],
    ['ouvp', 'Ouverture de porte / Personne en détresse', { PR: 1 }, 10, 'porte ouverture personne agee chute detresse'],
    ['gaz', 'Odeur de gaz', { CH: 1, TP: 1 }, 12, 'gaz odeur fuite'],
    ['brous', 'Feu de broussailles ou de champ', { TP: 2 }, 15, 'feu incendie champ broussailles foret herbe'],
    ['arbre', 'Arbre tombé sur la chaussée', { TP: 1 }, 12, 'arbre branche tombe chaussee route tempete'],
    ['anim', 'Animal en difficulté', { PR: 1 }, 8, 'animal chien chat cygne sauvetage riviere arbre noyade'],
    ['n118', "Pas d'engagement, appel non fondé", {}, 0, 'non fonde faux appel renseignement rien'],
  ],
  '144': [
    ['acr', 'Arrêt cardio-respiratoire', { AMB: 1, SMUR: 1 }, 15, 'arret cardiaque respiratoire inconscient reanimation acr massage'],
    ['thor', 'Douleur thoracique', { AMB: 1, SMUR: 1 }, 12, 'douleur poitrine thoracique coeur infarctus'],
    ['avc', 'Suspicion d\'AVC', { AMB: 1, SMUR: 1 }, 12, 'avc attaque paralysie parole visage'],
    ['chute', 'Chute de personne âgée', { AMB: 1 }, 10, 'chute tombe personne agee hanche'],
    ['chut', 'Chute', { AMB: 1 }, 10, 'chute tombe echelle escalier trebuche glisse hauteur'],
    ['avp', 'Accident de la route avec blessé', { AMB: 1, SMUR: 1 }, 14, 'accident route blesse scooter voiture moto avp pieton'],
    ['mal', 'Malaise', { AMB: 1 }, 8, 'malaise evanoui perte connaissance'],
    ['resp', 'Difficulté respiratoire', { AMB: 1 }, 10, 'respiration asthme essouffle detresse respiratoire'],
    ['conv', 'Convulsions', { AMB: 1 }, 10, 'convulsions epilepsie crise'],
    ['intox', 'Intoxication', { AMB: 1 }, 10, 'intoxication overdose medicaments alcool drogue'],
    ['accou', 'Accouchement', { AMB: 1, SMUR: 1 }, 15, 'accouchement enceinte contractions bebe'],
    ['plaie', 'Plaie ou blessure', { AMB: 1 }, 8, 'plaie blessure coupure saigne fracture'],
    ['heli', 'Blessé grave, accès difficile', { HELI: 1, AMB: 1 }, 15, 'helicoptere ravin acces difficile randonneur riviere'],
    ['n144', "Pas d'engagement, conseil ou appel non fondé", {}, 0, 'non fonde conseil medecin rendez vous faux appel'],
  ],
  '117': [
    ['camb', 'Cambriolage en cours', { PAT: 2 }, 14, 'cambriolage vol effraction voleur'],
    ['volar', "Vol à l'arraché", { PAT: 1 }, 10, 'vol arrache sac telephone'],
    ['accm', 'Accident / Dégâts matériels', { PM: 1 }, 10, 'accident degats materiels constat accrochage'],
    ['bag', 'Bagarre', { PAT: 2 }, 10, 'bagarre rixe coups violence'],
    ['viod', 'Violences domestiques', { PAT: 2 }, 15, 'violence domestique conjugale dispute cris'],
    ['agrt', 'Agression dans les transports publics', { PAT: 2 }, 12, 'agression bus tram transports tpg'],
    ['ivre', 'Personne ivre ou perturbatrice', { PM: 1 }, 8, 'ivre alcool perturbateur'],
    ['tap', 'Tapage nocturne', { PM: 1 }, 6, 'tapage bruit musique voisins fete'],
    ['disp', 'Personne disparue', { PAT: 1, CHIEN: 1 }, 18, 'disparition personne disparue alzheimer enfant'],
    ['arme', 'Personne armée menaçante', { BRI: 1, PAT: 2 }, 15, 'arme couteau pistolet menace'],
    ['ctr', 'Véhicule à contresens', { MOTO: 1, PAT: 1 }, 10, 'contresens autoroute circulation'],
    ['susp', 'Individu suspect', { PAT: 1 }, 8, 'suspect rode individu louche'],
    ['gib', 'Collision avec du gibier', { PAT: 1 }, 10, 'gibier chevreuil sanglier cerf renard percute collision animal garde faune'],
    ['const', 'Constat', { PM: 1 }, 8, 'constat litige accrochage parti fuite refuse tiers'],
    ['indes', 'Indésirable', { PM: 1 }, 8, 'indesirable alcoolise perturbateur mendiant faire descendre sortir client'],
    ['fuite', 'Délit de fuite', { PAT: 1 }, 10, 'delit fuite accident parti renverse plaque'],
    ['etal', "Vol à l'étalage", { PM: 1 }, 8, 'vol etalage magasin vigile retenu supermarche'],
    ['vand', 'Dommages à la propriété', { PM: 1 }, 8, 'vandalisme dommages degradation casse tags vitre'],
    ['stup', 'Trafic de stupéfiants', { PAT: 2 }, 10, 'drogue deal dealer trafic stupefiants'],
    ['harc', 'Menaces ou harcèlement', { PAT: 1 }, 10, 'menace harcelement suit insulte ex'],
    ['excv', 'Conduite dangereuse', { PAT: 1, MOTO: 1 }, 10, 'conduite dangereuse vitesse rodeo zigzag'],
    ['escr', 'Escroquerie en cours', { PAT: 1 }, 12, 'escroquerie arnaque faux policier neveu argent'],
    ['n117', "Pas d'engagement, appel non fondé", {}, 0, 'non fonde faux appel cles renseignement'],
  ],
};
export const MOT: Record<string, Motif> = {};
export const MOTL = {} as Record<Poste, Motif[]>;
for (const p of POSTES) MOTL[p] = MOT_SRC[p].map(([id, l, need, d, kw]) => (MOT[id] = { id, l, need, d, p, kw }));
export const isNul = (id: string) => !!id && !Object.keys(MOT[id].need).length;
/** Petits sinistres où les volontaires suffisent (bonus). */
export const MINOR = ['f_pou', 'inond', 'f_veh', 'brous', 'fumee', 'arbre'];

/** Précision demandée après le motif, pour certains motifs. */
const VEH = ['VL seul', 'VL / VL', 'VL / PL', 'VL / 2 roues', 'VL / piéton', 'Bus ou tram impliqué'];
export const PREC: Record<string, string[]> = {
  inc: [...VEH, 'PL seul', 'PL / 2 roues', 'PL / piéton'], avp: VEH, accm: VEH,
  anim: ['Chute dans l\'eau', 'Noyade', 'Sur un arbre'],
  const: ['Litige', 'Fuite'],
  gib: ['Animal mort', 'Animal blessé', 'Bus ou tram impliqué'],
  indes: ['Transports publics', 'Commerce'],
  f_veh: ['Voiture', 'Poids lourd', 'Bus', 'Deux-roues'],
  f_app: ['Cuisine', 'Chambre ou salon', "Cage d'escalier", 'Cave', 'Balcon', 'Autre', 'Inconnu'],
  chute: ['Domicile', 'Voie publique', 'EMS ou foyer'],
  mal: ['Voie publique', 'Domicile', 'Transports publics', 'Commerce'],
  bag: ['Rue', 'Bar ou établissement', 'Transports publics'],
  intox: ['Médicaments', 'Alcool', 'Drogue', 'Monoxyde de carbone'],
  plaie: ['Coupure', 'Fracture', 'Morsure', 'Brûlure'],
};
export const QS: Record<Poste, [string, string][]> = {
  '118': [['ou', 'Où êtes-vous exactement ?'], ['quoi', 'Que se passe-t-il ?'], ['vict', 'Y a-t-il des blessés ou des personnes bloquées ?'], ['det', 'Décrivez-moi ce que vous voyez.'], ['tel', 'Votre numéro de rappel ?']],
  '144': [['ou', 'Où êtes-vous exactement ?'], ['quoi', 'Que se passe-t-il ?'], ['cons', 'La personne est-elle consciente ? Respire-t-elle ?'], ['age', 'Quel âge a la personne ?'], ['tel', 'Votre numéro de rappel ?']],
  '117': [['ou', 'Où êtes-vous exactement ?'], ['quoi', 'Que se passe-t-il ?'], ['arme', 'Voyez-vous une arme ?'], ['desc', 'Pouvez-vous décrire les personnes ?'], ['tel', 'Votre numéro de rappel ?']],
};
/** Façons variées de poser chaque question (une est tirée au hasard pour chaque appel). */
export const QV: Record<string, string[]> = {
  ou: ['Où êtes-vous exactement ?', "Quelle est l'adresse exacte ?", 'Vous êtes à quelle adresse ?', "Donnez-moi l'adresse précise, s'il vous plaît."],
  quoi: ['Que se passe-t-il ?', 'Racontez-moi ce qui se passe.', "Qu'est-ce qui s'est passé exactement ?", "D'accord, expliquez-moi la situation."],
  tel: ['Votre numéro de rappel ?', 'À quel numéro puis-je vous rappeler ?', 'Donnez-moi un numéro où vous joindre, au cas où.'],
  vict: ['Y a-t-il des blessés ou des personnes bloquées ?', "Quelqu'un est blessé ou coincé ?", "Il reste des gens à l'intérieur ?"],
  det: ['Décrivez-moi ce que vous voyez.', "Qu'est-ce que vous voyez d'où vous êtes ?", 'Comment ça évolue ?'],
  cons: ['La personne est-elle consciente ? Respire-t-elle ?', "Est-ce qu'elle vous répond ? Elle respire normalement ?", 'Elle est réveillée ? Elle respire ?'],
  age: ['Quel âge a la personne ?', 'Elle a quel âge, environ ?'],
  arme: ['Voyez-vous une arme ?', "Est-ce qu'il y a une arme ou un objet dangereux ?", 'Ils sont armés ?'],
  desc: ['Pouvez-vous décrire les personnes ?', 'À quoi ressemblent-ils ? Vêtements, taille…', 'Vous pouvez me donner un signalement ?'],
};
/** Questions accordées au genre de la victime, une fois que l'appelant l'a donné. */
export const QGENRE: Record<string, Record<'h' | 'f' | 'p', string[]>> = {
  cons: { h: ['Il est conscient ? Il respire ?', "Est-ce qu'il vous répond ? Il respire normalement ?", 'Il est réveillé ? Il respire ?'], f: ['Elle est consciente ? Elle respire ?', "Est-ce qu'elle vous répond ? Elle respire normalement ?", 'Elle est réveillée ? Elle respire ?'], p: ['Les victimes sont conscientes ? Elles respirent ?', 'Tout le monde vous répond ? Ils respirent normalement ?'] },
  age: { h: ['Il a quel âge, environ ?', 'Quel âge a-t-il ?'], f: ['Elle a quel âge, environ ?', 'Quel âge a-t-elle ?'], p: ['Quel âge ont-ils, environ ?', 'Les victimes ont quel âge, à peu près ?'] },
};
const MASC = /\b(il|lui|mon mari|mon père|mon fils|mon grand-père|mon ami|mon copain|mon frère|mon colocataire|un homme|un monsieur|un jeune homme|un jeune|le conducteur|le chauffeur|un ouvrier|un client|un passager|un cycliste|un motard|le motard|un supporter|un garçon|un vieux|le scootériste|un scootériste|un ado)\b/i;
const FEM = /\b(elle|ma femme|ma mère|ma fille|ma grand-mère|ma sœur|ma colocataire|ma copine|une femme|une dame|une jeune femme|la conductrice|une vieille dame|une résidente|une cliente|une passagère|la maman|une piétonne)\b/i;
/** Genre de la victime d'après une phrase de l'appelant (le premier indice trouvé), sans les « il y a », « il faut »… */
const PLUR = /\b(plusieurs|ils sont|elles sont|deux blessés|toute la famille|on est (tous|quatre|trois)|deux passagers)\b/i;
export function genreTiers(t: string): 'h' | 'f' | 'p' | undefined {
  const s = t.replace(/\bil (y a|y avait|faut|fait|est \d+|reste|semble|paraît)\b/gi, ' ');
  const h = s.search(MASC), f = s.search(FEM), pl = s.search(PLUR);
  if (pl >= 0 && (h < 0 || pl <= h) && (f < 0 || pl <= f)) return 'p';
  if (h < 0 && f < 0) return undefined;
  if (h < 0) return 'f'; if (f < 0) return 'h';
  return h < f ? 'h' : 'f';
}
/** Entre partenaires (TPG, 144, 118, 117), on se tutoie. */
export const QTU: Record<string, string[]> = {
  ou: ["C'est quelle adresse exactement, à la hauteur de l'arrêt ?", "Tu me donnes l'adresse exacte ?"],
  quoi: ["Qu'est-ce qui se passe ?", 'Dis-moi ce que tu as.'],
  tel: ['Tu me donnes un numéro pour te rappeler ?', 'Je te rappelle sur quel numéro ?'],
  vict: ['Il y a des blessés ou des gens bloqués ?', 'Des passagers blessés ?'],
  det: ['Tu peux me décrire ce que tu vois ?', 'Ça évolue comment de ton côté ?'],
  cons: ['La personne est consciente ? Elle respire ?', 'Elle te répond ? Elle respire bien ?'],
  age: ['Elle a quel âge, à peu près ?'],
  arme: ['Tu vois une arme ?', 'Ils sont armés ?'],
  desc: ['Tu peux me les décrire ?', "Tu as un signalement de l'auteur ?"],
};
/** Conducteurs TPG : professionnels mais pas partenaires, on les vouvoie. */
export const QVO: Record<string, string[]> = {
  ou: ["Vous êtes à quel arrêt exactement ? Il me faut l'adresse.", "C'est quelle adresse, à la hauteur de l'arrêt ?"],
  quoi: ["Qu'est-ce qui se passe dans le véhicule ?", 'Décrivez-moi la situation.'],
  tel: ['Vous avez un numéro pour vous rappeler ?', 'Je vous rappelle sur quel numéro ?'],
  vict: ['Il y a des blessés parmi les passagers ?', 'Des passagers blessés ?'],
  det: ['Vous pouvez me décrire ce que vous voyez ?', 'Ça évolue comment ?'],
  cons: ['La personne est consciente ? Elle respire ?', 'Elle vous répond ? Elle respire bien ?'],
  age: ['Elle a quel âge, à peu près ?'],
  arme: ['Vous voyez une arme ?', 'Ils sont armés ?'],
  desc: ['Vous pouvez me les décrire ?', "Vous avez un signalement de l'auteur ?"],
};
/** Quand l'appelant parle de lui-même : on lui dit « vous ». */
export const QMOI: Record<string, string[]> = {
  cons: ['Comment vous sentez-vous ? Vous arrivez à respirer ?', 'Vous respirez normalement ? Vous vous sentez partir ?', 'Vous êtes seul ? Comment ça va, là, tout de suite ?'],
  age: ['Quel âge avez-vous ?', 'Vous avez quel âge ?'],
  vict: ['Vous êtes blessé ?'],
};
/** Questions propres à un motif. */
export const QM: Record<string, Record<string, string[]>> = {
  disp: { desc: ['Décrivez-moi la personne disparue : âge, vêtements, signes particuliers ?', 'Comment est-elle habillée ? À quoi ressemble-t-elle ?'] },
  volar: { desc: ["À quoi ressemblait l'auteur ? Il est parti par où ?", "Vous pouvez décrire le voleur et sa direction de fuite ?"] },
  camb: { desc: ['Vous voyez les auteurs ? Vous pouvez les décrire ?'] },
  viod: { arme: ["Est-ce qu'il a une arme ou un objet dangereux ?"], desc: ["Pouvez-vous me décrire l'auteur ?"] },
  accm: { desc: ["Vous avez la description du véhicule ou la plaque ?"] },
  ctr: { desc: ['Quel type de véhicule ? Quelle couleur ?'] },
  excv: { desc: ['Quel type de véhicule ? Vous avez la plaque ?'] },
  fuite: { desc: ['Vous avez la plaque ou la description du véhicule ?'] },
  gib: { desc: ['Quel animal ? Il est encore sur la route ?', "C'était quel animal ? Où est-il maintenant ?"] },
  const: { desc: ["Vous avez la plaque ou la description de l'autre véhicule ?", "Pouvez-vous décrire l'autre conducteur ?"] },
  indes: { desc: ['Pouvez-vous décrire la personne ?', 'À quoi ressemble cette personne ?'] },
  escr: { desc: ['Pouvez-vous décrire la personne qui doit venir ?'] },
  stup: { desc: ['Pouvez-vous décrire les personnes ?'] },
  conv: { age: ["Quel âge a l'enfant ?", 'Il a quel âge ?'] },
  accou: { cons: ['Elle est consciente ? Elle respire bien ?'], age: ['Quel âge a-t-elle ? Premier bébé ?'] },
};
/** Questions qui n'ont pas de sens pour ce motif. */
export const QCACHE: Record<string, string[]> = { disp: ['arme'], tap: ['arme'], accm: ['arme'], ctr: ['arme'], const: ['arme'], gib: ['arme'], excv: ['arme'], fuite: ['arme'], escr: ['arme'], n117: ['arme'], susp: [] };
/** Information indispensable : si on ne l'a pas demandée, les équipes la réclament. */
export const REQ: Record<string, string> = {
  disp: 'desc', volar: 'desc', camb: 'desc', agrt: 'desc', susp: 'desc', fuite: 'desc', stup: 'desc', arme: 'arme', viod: 'arme',
  acr: 'cons', avp: 'cons', mal: 'cons', avc: 'cons', f_app: 'vict', inc: 'vict', gaz: 'det',
};
export const INFO_DEM: Record<string, string> = {
  desc: "Il nous faut un signalement : à quoi ressemble la personne recherchée ?",
  arme: "Avant d'entrer, on doit savoir : l'individu est-il armé ?",
  cons: "L'équipe se prépare : la victime est-elle consciente, elle respire ?",
  vict: "Y a-t-il encore des personnes à l'intérieur ou bloquées ?",
  det: "On a besoin de précisions sur ce qui se passe sur place.",
};
/** Motifs où l'appelant n'a aucune raison de paniquer. */
export const CALMES = ['n118', 'n144', 'n117', 'const', 'indes', 'etal', 'vand', 'tap', 'accm', 'ivre', 'susp', 'hydro', 'alarm', 'fumee', 'anim', 'arbre', 'f_pou'];
export type Partenaire = Poste | 'SIG' | 'TPG' | 'PRESSE' | 'FAUNE';
/** Phrase d'accueil de l'opérateur. */
export const ACCUEIL: Record<Poste, string> = { '118': "118 pompiers, j'écoute ?", '144': "144 urgences sanitaires, j'écoute ?", '117': "Police, 117, j'écoute ?" };
/** Ce que dit l'appelant quand on ne fait rien. */
export const IMPATIENCE = [
  'Allô ? Vous êtes toujours là ?',
  "Vous m'entendez ? Il faut venir vite !",
  "Mais qu'est-ce que vous faites ? Envoyez quelqu'un, s'il vous plaît !",
  "Bon, je raccroche si personne ne m'écoute…",
];
/** Pour calmer un appelant paniqué. */
export const CALMER = 'Calmez-vous, je suis là pour vous aider. Respirez avec moi.';
export const CALME_OK = ["D'accord… d'accord… (respire)", 'Oui… pardon… je respire.', "Ok… ok… je me calme, je vous écoute.", '(souffle) Oui… je suis là.'];
export const CALME_KO = ['MAIS JE PEUX PAS ME CALMER ! VENEZ !', "Comment voulez-vous que je me calme ?! Faites quelque chose !", "J'y arrive pas… j'y arrive pas…"];
/** Réponses d'un appelant trop paniqué pour répondre. */
export const PANIQUE = ['Je… je sais pas ! Venez vite !', "J'arrive pas à réfléchir, faites quelque chose !", '(pleure) Je sais pas… je sais pas…', 'VITE ! VENEZ VITE !', "Qu'est-ce que je fais ?! Dites-moi ce que je fais !"];

/** Phrase de l'opérateur une fois le départ engagé. */
export const RASSURER = 'Les secours sont en route.';
export const REPONSE_OK = ["D'accord.", 'Ok, merci.', 'Merci beaucoup.', 'Ok, ok… merci.', "D'accord, j'attends devant.", 'Merci, je vais leur ouvrir.', 'Ok. Je fais quoi en attendant ?', 'Super, merci.', "D'accord, je reste au téléphone ?", 'Ah, merci, merci beaucoup.'];
/** Plus rare : l'appelant panique ou s'énerve. */
export const REPONSE_DEGEN = [
  'En route ? Mais ça fait des heures que j\'attends, dépêchez-vous !',
  "Mais ça empire, là ! Qu'est-ce que je fais en attendant ?",
  "Vous êtes sûrs ? Je ne vois personne arriver… J'ai peur !",
  'Il faut combien de temps ?! On n\'a pas le temps, là !',
  "Et moi je fais quoi, je reste là à regarder ?!",
];
/** Si l'on ne dit pas à l'appelant que les secours arrivent. */
export const ATTENTE_ENGAGE = ["Allô ? Vous envoyez quelqu'un ?", 'Vous êtes encore là ? Ils viennent, oui ou non ?'];
/** Rappel d'un appelant à qui on n'a pas confirmé l'envoi des secours. */
export const RAPPEL_CONF = [
  (m: string, L: string) => `Oui, bonjour, j'ai appelé tout à l'heure pour ${m}, ${L}. On m'a raccroché au nez, vous avez envoyé quelqu'un ou pas ?`,
  (m: string, L: string) => `Allô ? C'est pour ${m}, ${L}. Je ne sais pas si vous avez envoyé quelqu'un, personne ne m'a rien dit !`,
];
/** Le canular se dévoile. */
export const RIRES = ["(éclate de rire) Hahaha ! Je vous ai bien eu ! C'était une blague !", "(on entend des rires derrière) Ha ha… non mais c'est bon, c'est pour rire !", "(pouffe de rire) Pfff… désolé, c'est mon pote qui m'a lancé un défi ! (rires)", "(rires) Bon, en vrai il n'y a rien du tout, c'était pour voir ! Allez, salut !"];
/** Petits indices glissés dans les réponses d'un canular (sauf en difficile). */
export const INDICES_CANULAR = ["(on entend quelqu'un pouffer de rire derrière)", '(chuchotements et petits rires en fond)', '(il a du mal à garder son sérieux)', "(quelqu'un dit « arrête, t'es trop con » derrière)"];
export const ATTENTE_FIN = 'Euh… je peux raccrocher, maintenant ?';

/** Ce qu'un partenaire doit savoir quand on le prévient (bonne réponse et leurres). */
export const DEMANDES_PART: Record<Partenaire, string[]> = {
  '117': ['Circulation et constat', 'Sécurisation du périmètre', 'Personne agressive sur place', 'Recherche de personne'],
  '144': ['Blessé à prendre en charge', 'Personne intoxiquée par la fumée', 'Personne en arrêt cardiaque', 'Personne en malaise'],
  '118': ['Désincarcération', 'Feu à éteindre', 'Ouverture de porte', 'Sauvetage d\'animal'],
  SIG: ['Coupure du gaz', "Coupure de l'eau", "Coupure de l'électricité"],
  FAUNE: ['Gibier percuté à prendre en charge', 'Animal domestique égaré', 'Nid de guêpes à détruire'],
  PRESSE: ["Intervention d'envergure, journalistes sur place", 'Simple information, rien à communiquer', "Demande d'interview d'un témoin"],
  TPG: ['Route fermée, dévier les lignes', 'Véhicule immobilisé, ligne interrompue', 'Arrêt à déplacer provisoirement', 'Retards à prévoir, route ouverte', 'Passagers à transborder dans un autre véhicule', 'Avis de recherche à diffuser aux conducteurs'],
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
  agrt: { '144': 'Blessé à prendre en charge' },
  viod: { '144': 'Blessé à prendre en charge' },
  ouvp: { '144': 'Personne en malaise' },
  hydro: { '117': 'Circulation et constat' },
  arbre: { '117': 'Circulation et constat' },
  f_veh: { '117': 'Circulation et constat' },
  disp: { '118': 'Ouverture de porte' },
  gib: { FAUNE: 'Gibier percuté à prendre en charge' },
};
/** Motifs qui ferment la route : s'il y a des lignes TPG tout près, il faut les prévenir. */
export const FERME_ROUTE = ['inc', 'avp', 'arbre', 'hydro', 'f_veh', 'accm'];
export const LIGNE: Record<Partenaire, string> = { '117': 'CECAL police', '144': 'Centrale 144', '118': 'CTA 118 pompiers', SIG: 'Piquet SIG', TPG: 'Centrale de régulation TPG', PRESSE: 'Porte-parole de piquet', FAUNE: 'Garde-faune de piquet' };

export const PARTS: Record<Poste, Partenaire[]> = { '118': ['144', '117', 'SIG', 'TPG'], '144': ['118', '117', 'TPG'], '117': ['118', '144', 'TPG', 'FAUNE'] };
export const PN: Record<Partenaire, string> = { '118': 'Pompiers 118', '144': 'Sanitaire 144', '117': 'Police 117', SIG: 'SIG, gaz et eau', TPG: 'TPG', PRESSE: 'Porte-parole', FAUNE: 'Garde-faune' };
export const NAME: Record<Poste, string> = { '118': 'Pompiers', '144': 'Sanitaire', '117': 'Police' };

/** Où peut avoir lieu l'appel : u = zone urbaine, r = campagne, hw = autoroute. */
export type Pool = 'u' | 'r' | 'hw' | '*';
/** Type de lieu exigé près de l'adresse (voir les bits calculés par le script de données). */
export type Lieu = 'eau' | 'bar' | 'magasin' | 'arret' | 'parking' | 'axe';
/** Détails du lieu, pour personnaliser la phrase de l'appelant. */
export interface LieuX { eau?: string; ligne?: string; vehicule?: string; arret?: string }
export interface Scenario {
  m: string;
  pool: Pool;
  lieu?: Lieu;
  o: (L: string, X: LieuX) => string;
  /** Phrase d'un deuxième appelant qui voit le même événement depuis ailleurs (doublon). */
  d?: (L: string) => string;
  /** Réponses aux questions ; un tableau = une réponse tirée au hasard. */
  a: Record<string, string | string[]>;
  pa?: Partenaire[];
  /** Bonne précision du motif (voir PREC). */
  prec?: string;
  /** Niveau de panique imposé (0 calme, 1 stressé, 2 paniqué). */
  stress?: number;
  /** Appel d'un chauffeur ou de la régulation TPG, depuis un arrêt. */
  tpg?: boolean;
  /** L'appelant est lui-même la personne concernée (on lui dit « vous »). */
  moi?: boolean;
  xf?: boolean;
  /** Canular : l'appel a l'air vrai, puis l'appelant finit par rire (plus ou moins vite selon la difficulté). */
  canular?: boolean;
  /** N'arrive que pendant ce gros événement (id), près du lieu de l'événement. */
  evt?: string;
  /** Moyens en plus du départ-type, que l'appel justifie (ex. maître-chien si les auteurs se cachent). */
  plus?: Record<string, number>;
  /** Poids de base au tirage (1 par défaut, plus petit = plus rare). */
  w?: number;
}
export { SCEN } from './scenarios';
