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
    ['chut', 'Chute', { AMB: 1 }, 10, 'chute tombe echelle escalier trebuche glisse hauteur personne agee hanche ems'],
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
    ['const', 'Constat', { PM: 1 }, 8, 'constat litige accrochage parti fuite degats refuse tiers'],
    ['indes', 'Indésirable', { PM: 1 }, 8, 'indesirable alcoolise perturbateur mendiant faire descendre sortir client'],
    ['fuite', 'Délit de fuite avec blessé', { PAT: 1 }, 10, 'delit fuite blesse accident parti renverse pieton cycliste plaque'],
    ['etal', "Vol à l'étalage", { PM: 1 }, 8, 'vol etalage magasin vigile retenu supermarche'],
    ['vand', 'Déprédation / Incivilité', { PM: 1 }, 8, 'depredation incivilite vandalisme dommages propriete degradation casse tags vitre'],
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
  const: ['Litige', 'Fuite (dégâts seuls)'],
  gib: ['Animal mort', 'Animal blessé', 'Bus ou tram impliqué'],
  indes: ['Transports publics', 'Commerce'],
  f_veh: ['Voiture', 'Poids lourd', 'Bus', 'Deux-roues'],
  f_app: ['Cuisine', 'Chambre ou salon', "Cage d'escalier", 'Cave', 'Balcon', 'Autre', 'Inconnu'],
  mal: ['Voie publique', 'Domicile', 'Transports publics', 'Commerce'],
  bag: ['Rue', 'Bar ou établissement', 'Transports publics'],
  intox: ['Médicaments', 'Alcool', 'Drogue', 'Monoxyde de carbone'],
  plaie: ['Coupure', 'Fracture', 'Morsure', 'Brûlure'],
};
export const QS: Record<Poste, [string, string][]> = {
  '118': [['ou', 'Où êtes-vous exactement ?'], ['quoi', 'Que se passe-t-il ?'], ['vict', 'Y a-t-il des blessés ou des personnes bloquées ?'], ['det', 'Décrivez-moi ce que vous voyez.'], ['tel', 'Votre numéro de rappel ?']],
  '144': [['ou', 'Où êtes-vous exactement ?'], ['quoi', 'Que se passe-t-il ?'], ['cons', 'La personne est-elle consciente ? Respire-t-elle ?'], ['age', 'Quel âge a la personne ?'], ['tel', 'Votre numéro de rappel ?']],
  '117': [['ou', 'Où êtes-vous exactement ?'], ['quoi', 'Que se passe-t-il ?'], ['vict', 'Il y a des blessés ?'], ['arme', 'Voyez-vous une arme ?'], ['desc', 'Pouvez-vous décrire les personnes ?'], ['tel', 'Votre numéro de rappel ?']],
};
/** Façons variées de poser chaque question (une est tirée au hasard pour chaque appel). */
export const QV: Record<string, string[]> = {
  ou: ['Où êtes-vous exactement ?', "Quelle est l'adresse exacte ?", 'Vous êtes à quelle adresse ?', "Donnez-moi l'adresse précise, s'il vous plaît."],
  quoi: ['Que se passe-t-il ?', 'Racontez-moi ce qui se passe.', "Qu'est-ce qui s'est passé exactement ?", "D'accord, expliquez-moi la situation."],
  tel: ['Votre numéro de rappel ?', 'À quel numéro puis-je vous rappeler ?', 'Donnez-moi un numéro où vous joindre, au cas où.'],
  vict: ['Y a-t-il des blessés ou des personnes bloquées ?', "Quelqu'un est blessé ou coincé ?", 'Il y a des blessés ?'],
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
  accm: { vict: ['Il y a des blessés ?', "Quelqu'un est blessé ?"], desc: ["Vous avez la description du véhicule ou la plaque ?"] },
  ctr: { desc: ['Quel type de véhicule ? Quelle couleur ?'] },
  excv: { desc: ['Quel type de véhicule ? Vous avez la plaque ?'] },
  fuite: { vict: ['Il y a des blessés ?', "Quelqu'un est blessé ?"], desc: ['Vous avez la plaque ou la description du véhicule ?'] },
  gib: { desc: ['Quel animal ? Il est encore sur la route ?', "C'était quel animal ? Où est-il maintenant ?"] },
  const: { vict: ['Il y a des blessés ?', "Quelqu'un est blessé ?"], desc: ["Vous avez la plaque ou la description de l'autre véhicule ?", "Pouvez-vous décrire l'autre conducteur ?"] },
  indes: { desc: ['Pouvez-vous décrire la personne ?', 'À quoi ressemble cette personne ?'] },
  escr: { desc: ['Pouvez-vous décrire la personne qui doit venir ?'] },
  stup: { desc: ['Pouvez-vous décrire les personnes ?'] },
  conv: { age: ["Quel âge a l'enfant ?", 'Il a quel âge ?'] },
  // 118 : la question des victimes doit coller au motif (pas de « gens à l'intérieur » pour un chat dans un arbre)
  f_app: { vict: ["Il reste des gens à l'intérieur ?", 'Tout le monde est sorti ?', 'Y a-t-il des personnes bloquées ou blessées ?'] },
  fumee: { vict: ["Il reste des gens à l'intérieur ?", "Quelqu'un est incommodé par la fumée ?"] },
  alarm: { vict: ['Les gens ont évacué ? Quelqu\'un est resté à l\'intérieur ?', 'Vous savez si quelqu\'un est blessé ou bloqué ?'] },
  gaz: { vict: ["Il reste des gens dans l'immeuble ?", "Quelqu'un se sent mal, a des maux de tête ?"] },
  anim: { vict: ["Quelqu'un s'est mis en danger pour l'animal ?", "Personne n'a essayé d'aller le chercher ?"], det: ["Où est l'animal exactement ? Il bouge encore ?", "Il est dans quel état ? Il est hors d'atteinte ?"] },
  asc: { vict: ['Combien de personnes sont bloquées ? Elles vont bien ?', "Quelqu'un fait un malaise dans la cabine ?"] },
  ouvp: { vict: ['Vous savez qui est à l\'intérieur ? Vous l\'entendez ?', 'La personne vous répond ?'] },
  inc: { vict: ["Combien de personnes sont coincées ? Il y a des blessés ?", "Quelqu'un est coincé dans un véhicule ?"] },
  arbre: { vict: ["Quelqu'un a été touché ? Il y a des blessés ?", "Il y a quelqu'un dessous ?"] },
  f_veh: { vict: ["Il reste quelqu'un dans le véhicule ?", 'Tout le monde est sorti du véhicule ?'] },
  inond: { vict: ["Quelqu'un est en danger ? L'eau monte vite ?"] },
  accou: { cons: ['Elle est consciente ? Elle respire bien ?'], age: ['Quel âge a-t-elle ? Premier bébé ?'] },
};
/** Questions qui n'ont pas de sens pour ce motif. */
export const QCACHE: Record<string, string[]> = { disp: ['arme'], tap: ['arme'], accm: ['arme'], ctr: ['arme'], const: ['arme'], gib: ['arme'], excv: ['arme'], fuite: ['arme'], escr: ['arme'], n117: ['arme'], susp: [] };
/** 117 : la question des blessés n'est posée que pour les accidents de la route (elle sépare constat et délit de fuite). */
export const VICT117 = ['accm', 'const', 'fuite'];
/** Réponse par défaut à « Il y a des blessés ? » quand le scénario n'en donne pas (que des dégâts). */
export const VICT_DEF: Record<string, string[]> = {
  accm: ["Non, personne n'est blessé, c'est juste de la tôle.", "Non, tout le monde va bien, ce n'est que matériel."],
  const: ["Non, personne n'est blessé, c'est juste la voiture.", "Non, je n'ai rien, ce sont seulement des dégâts."],
};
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
export const ACCUEIL: Record<Poste, string> = { '118': "Urgence pompiers, j'écoute.", '144': "Urgence sanitaire, j'écoute.", '117': "Urgence police, j'écoute." };
/** Noms des centrales : CECAL 117 (Centrale d'Engagement, de Coordination et d'ALarme), CETA 118 (Centrale d'Engagement et de Traitement des Alarmes), CASU 144 (Centrale d'Appels Sanitaires Urgents). */
export const CENTRALE: Record<Poste, string> = { '117': 'CECAL 117', '118': 'CETA 118', '144': 'CASU 144' };
/** Transfert d'appel : « transférer … » et ce que dit l'opérateur à l'appelant. */
export const VERS: Record<Poste, string> = { '118': 'aux pompiers (118)', '144': 'au sanitaire (144)', '117': 'à la police (117)' };
export const VERS_DIT: Record<Poste, string> = { '118': 'les pompiers', '144': 'la centrale sanitaire', '117': 'la police' };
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
export const LIGNE: Record<Partenaire, string> = { '117': 'CECAL 117', '144': 'CASU 144', '118': 'CETA 118', SIG: 'Piquet SIG', TPG: 'Centrale de régulation TPG', PRESSE: 'Porte-parole de piquet', FAUNE: 'Garde-faune de piquet' };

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
  /** Identifiant de l'appel (page de gestion). */
  id?: string;
  m: string;
  pool: Pool;
  lieu?: Lieu;
  o: (L: string, X: LieuX) => string;
  /** Phrase d'un deuxième appelant qui voit le même événement depuis ailleurs (doublon). */
  d?: (L: string) => string;
  /** Réponses aux questions ; un tableau = une réponse tirée au hasard. */
  a: Record<string, string | string[]>;
  /** Façon de poser une question pour cet appel ; x1, x2… = questions propres à l'appel. */
  qp?: Record<string, string>;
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
  /** L'appel concerne un autre service : il faut le transférer (sans rien engager chez soi). */
  vers?: Poste;
}
export { SCEN } from './scenarios';

/* ---------- Phrases variées de l'opérateur (16.12) ---------- */
/** Pour calmer un appelant paniqué (tirée à chaque fois, sans répéter la précédente). */
export const CALMER_V = [
  CALMER,
  "Écoutez-moi, je suis là. On respire ensemble, d'accord ?",
  'Restez avec moi, respirez lentement. Je m\'occupe de tout.',
  "Je comprends que ce soit difficile. Prenez une grande inspiration, je reste avec vous.",
  "Vous avez bien fait d'appeler. On y va doucement, d'accord ?",
  'Je vous entends. Respirez, on va s\'en occuper ensemble.',
  "Essayez de parler doucement, je ne vous lâche pas.",
];
/** Quand l'appelant presse (« faites vite ! ») : il faut qu'il réponde aux questions. */
export const PRESSE_V = [
  "J'essaie de vous aider, mais il faut que vous répondiez à mes questions.",
  "Je fais au plus vite, mais j'ai besoin de vos réponses pour envoyer les bons secours.",
  'Plus vite vous me répondez, plus vite les secours partent.',
  "Je suis en train de vous aider. Répondez-moi calmement, s'il vous plaît.",
  "Mes questions ne retardent rien, je vous assure. Mais j'en ai besoin.",
  "Je m'en occupe. Restez avec moi et répondez-moi, d'accord ?",
];
/** Réponse d'un appelant pressé qu'on recadre. */
export const PRESSE_OK = ["D'accord, d'accord… allez-y.", 'Ok… pardon. Je vous écoute.', 'Oui, oui, allez-y, demandez.', "Pardon, c'est le stress. Je vous écoute.", 'Ok, ok. Qu\'est-ce que vous voulez savoir ?'];
/** Annonce du départ, selon le poste. */
export const RASSURER_V: Record<Poste, string[]> = {
  '118': [RASSURER, 'Les pompiers sont en route.', "J'ai engagé les pompiers, ils arrivent.", 'Les pompiers sont partis, ils seront là dans quelques minutes.', "C'est parti, les pompiers arrivent. Restez à l'écart."],
  '144': [RASSURER, "L'ambulance est en route.", "J'ai envoyé une ambulance, elle arrive.", 'Les secours sont partis, restez près de la personne.', 'Une équipe médicale arrive, je reste avec vous.'],
  '117': [RASSURER, 'Une patrouille est en route.', 'Les agents arrivent, restez en sécurité.', "J'ai envoyé une patrouille, elle sera là rapidement.", 'La police arrive. Ne prenez pas de risques.'],
};
/** Réponse quand l'appelant demande justement si quelqu'un vient. */
export const RASSURER_OUI = ["Oui, c'est parti, ils sont en route.", 'Oui, une équipe est déjà partie.', 'Oui, ils arrivent. Restez où vous êtes.'];
/** L'appelant demande quoi faire en attendant. */
export const QUOI_FAIRE = ["D'accord… et en attendant, qu'est-ce que je fais ?", 'Ok. Je dois faire quelque chose en attendant ?', "Merci… qu'est-ce que je peux faire, moi ?", "Et moi, je fais quoi en attendant ?"];
export const QUOI_FAIRE_RE = /je fais quoi|qu'est-ce que je (fais|dois|peux)|je dois faire|dites-moi ce que je fais/i;
/** Accusé de l'appelant après une consigne. */
export const CONSIGNE_OK = ["D'accord, je fais ça.", 'Ok… ok, je le fais.', 'Compris.', "D'accord, c'est fait.", 'Ok, merci.', 'Oui, oui, je fais comme vous dites.'];
/** Consignes à proposer à l'appelant, par motif. */
export const CONSIGNES: Record<string, string[]> = {
  acr: ['Allongez la personne sur le dos, sur un sol dur.', 'Commencez le massage cardiaque : appuyez fort au milieu de la poitrine, deux fois par seconde.', "S'il y a un défibrillateur tout près, envoyez quelqu'un le chercher."],
  thor: "Faites-la asseoir, sans plus aucun effort.|Desserrez ses vêtements et ouvrez une fenêtre.|Préparez ses médicaments et ses ordonnances pour l'équipe.".split('|'),
  avc: "Notez l'heure exacte où ça a commencé.|Allongez la personne, la tête un peu relevée. Rien à boire ni à manger.|Restez près de la personne et continuez à lui parler.".split('|'),
  chut: "Ne bougez pas la personne, surtout si elle a mal au dos ou au cou.|Couvrez la personne pour qu'elle n'ait pas froid.|Envoyez quelqu'un attendre l'ambulance dehors.".split('|'),
  avp: "Ne bougez pas le blessé, surtout pas sa tête.|Mettez-vous en sécurité au bord de la route, feux de détresse allumés.|Parlez au blessé et couvrez-le en attendant.".split('|'),
  mal: "Allongez la personne et surélevez ses jambes.|Si la personne vomit, tournez-la sur le côté.|Ne lui donnez rien à boire.".split('|'),
  resp: "Aidez la personne à s'asseoir le dos bien droit.|S'il y a un inhalateur, aidez-la à le prendre.|Ouvrez la fenêtre et desserrez ses vêtements.".split('|'),
  conv: "Ne tenez pas la personne et ne mettez rien dans sa bouche.|Écartez les meubles et les objets autour.|Quand ça s'arrête, tournez la personne sur le côté.".split('|'),
  intox: "Gardez les boîtes de médicaments ou ce qui a été pris, pour l'équipe.|Si la personne vomit, tournez-la sur le côté.|Ne la faites pas vomir et ne donnez rien à boire.".split('|'),
  accou: "Allongez-la sur le côté gauche, au calme.|Préparez des serviettes propres et une couverture.|Si la tête du bébé sort, ne tirez pas : soutenez-la doucement.".split('|'),
  plaie: "Appuyez fort sur la plaie avec un linge propre, sans relâcher.|Allongez la personne et surélevez la partie blessée si possible.|Ne retirez pas un objet planté dans la plaie.".split('|'),
  heli: "Ne déplacez pas la personne, restez avec elle.|Mettez-vous à un endroit bien visible pour guider les secours.|Couvrez la personne pour qu'elle n'ait pas froid.".split('|'),
  f_app: "Sortez tout de suite et fermez la porte derrière vous.|Ne prenez pas l'ascenseur.|Si la fumée bloque l'escalier, restez chez vous, porte fermée, un linge mouillé en dessous.|Attendez les pompiers dehors pour les guider.".split('|'),
  f_veh: "Éloignez-vous du véhicule, il peut exploser.|N'essayez pas d'éteindre vous-même.|Faites reculer les gens autour.".split('|'),
  f_pou: "Éloignez-vous et ne touchez à rien.|Si des voitures sont garées à côté, prévenez les gens.|Restez à distance pour guider les pompiers.".split('|'),
  fumee: "N'entrez pas dans la pièce.|Fermez la porte et sortez.|Attendez les pompiers dehors.".split('|'),
  alarm: "Faites évacuer par les escaliers.|Attendez les pompiers à l'entrée pour les guider.".split('|'),
  inc: "Ne sortez pas la victime du véhicule.|Allumez vos feux de détresse et mettez votre gilet.|Coupez le moteur si vous pouvez le faire sans danger.".split('|'),
  hydro: "Ne marchez pas dans la flaque.|Restez hors de la route, prévenez les voitures de loin.".split('|'),
  inond: "Coupez l'électricité si le tableau est au sec.|Ne descendez pas dans l'eau.|Mettez les objets de valeur en hauteur.".split('|'),
  asc: "Dites-leur de rester calmes et de ne pas forcer les portes.|Restez près de l'ascenseur pour guider les pompiers.".split('|'),
  ouvp: "Continuez à lui parler à travers la porte.|Restez sur place pour ouvrir la porte de l'immeuble.".split('|'),
  gaz: "Ne touchez à aucun interrupteur, n'allumez rien.|Ouvrez les fenêtres si vous pouvez, puis sortez.|Prévenez les voisins en frappant, pas en sonnant.".split('|'),
  brous: "Éloignez-vous du feu et de la fumée.|Restez à un endroit d'où vous pourrez guider les pompiers.".split('|'),
  arbre: "Ne vous approchez pas des câbles électriques.|Restez hors de la route et prévenez les voitures de loin.".split('|'),
  anim: "Ne vous mettez surtout pas à l'eau.|Gardez l'animal en vue sans vous approcher.".split('|'),
  camb: "Ne vous montrez pas et ne sortez pas.|Fermez votre porte à clé et restez en ligne.|Notez ce que vous voyez : combien, vêtements, direction.".split('|'),
  volar: "Ne le poursuivez pas.|Restez où vous êtes, les agents viennent vers vous.|Essayez de vous souvenir de sa description.".split('|'),
  accm: "Mettez-vous en sécurité hors de la route.|Allumez les feux de détresse et posez le triangle.|Ne déplacez pas les véhicules avant notre arrivée.".split('|'),
  bag: "Ne vous interposez pas.|Restez à distance et regardez par où ils partent.".split('|'),
  viod: "Si vous pouvez, enfermez-vous dans une pièce qui ferme à clé.|Restez en ligne avec moi.|Ne l'affrontez pas.".split('|'),
  agrt: "Éloignez-vous de l'agresseur.|Demandez au conducteur de rester à l'arrêt, portes ouvertes.".split('|'),
  ivre: "Ne l'affrontez pas, gardez vos distances.|Restez dans un endroit où il y a du monde.".split('|'),
  tap: "N'allez pas sonner chez eux, laissez faire les agents.".split('|'),
  disp: "Préparez une photo récente et la description de ses vêtements.|Restez à la maison au cas où la personne revient.|Gardez votre téléphone libre.".split('|'),
  arme: "Mettez-vous à l'abri, loin de lui.|Ne l'approchez surtout pas.|Fermez les portes et restez en ligne.".split('|'),
  ctr: "Ne le suivez pas.|Restez sur la voie de droite et ralentissez.".split('|'),
  susp: "Ne vous approchez pas de lui.|Gardez-le en vue de loin, si c'est sans danger.".split('|'),
  gib: "Allumez vos feux de détresse et mettez votre gilet.|Ne touchez pas l'animal, même s'il bouge encore.|Posez le triangle pour avertir les autres.".split('|'),
  const: "Restez sur place avec l'autre conducteur.|Prenez des photos des véhicules et des plaques.".split('|'),
  indes: "Ne vous énervez pas avec lui, gardez vos distances.".split('|'),
  fuite: "Notez la plaque si vous l'avez vue.|Ne le poursuivez pas.|Restez sur place, les agents arrivent.".split('|'),
  etal: "Gardez-le dans un bureau, sans le brutaliser.|Mettez de côté les images de vidéosurveillance.".split('|'),
  vand: "Ne touchez à rien, il faudra des photos.|Ne vous approchez pas s'ils sont encore là.".split('|'),
  stup: "Ne vous faites pas remarquer.|Notez leur description et où ils se tiennent.".split('|'),
  harc: "Restez dans un endroit où il y a du monde.|Entrez dans un commerce et restez-y.".split('|'),
  excv: "Ne le poursuivez pas.|Notez la plaque et la direction.".split('|'),
  escr: "Ne donnez ni argent ni bijoux.|N'ouvrez pas la porte.|Gardez-le au téléphone si c'est possible.".split('|'),
};
/** Consignes propres à un sous-type (motif:précision) : elles remplacent celles du motif. */
export const CONSIGNES_PREC: Record<string, string[]> = {
  'anim:Sur un arbre': ["Ne montez pas dans l'arbre pour aller le chercher.", "Éloignez les chiens et les curieux pour ne pas l'effrayer.", "Ne secouez pas l'arbre, il risque de tomber."],
  'plaie:Fracture': ['Ne bougez pas le membre blessé, calez-le tel quel.', "N'essayez pas de remettre l'os en place.", 'Couvrez la personne pour qu\'elle n\'ait pas froid.'],
  'plaie:Brûlure': ["Refroidissez la brûlure sous l'eau tiède, pas glacée, pendant 20 minutes.", "Ne mettez ni crème, ni beurre, ni glace dessus."],
  'plaie:Morsure': ["Lavez la plaie à l'eau et au savon.", "Éloignez-vous de l'animal qui a mordu.", 'Si ça saigne, appuyez dessus avec un linge propre.'],
  'intox:Alcool': ['Mettez la personne sur le côté, en position latérale de sécurité.', 'Ne la laissez pas seule.', 'Ne lui donnez rien à boire, même pas de café.'],
  'intox:Drogue': ["Si vous trouvez ce qui a été pris, gardez-le pour l'équipe.", 'Si la personne vomit, tournez-la sur le côté.', 'Restez avec elle et continuez à lui parler.'],
  'intox:Monoxyde de carbone': ["Sortez tout de suite à l'air libre, laissez la porte ouverte.", "N'allumez rien et ne retournez pas dans le logement.", 'Faites sortir tout le monde, les voisins aussi.'],
};
export const CONSIGNES_MOI_PREC: Record<string, string[]> = {
  'plaie:Fracture': ['Ne bougez pas le membre blessé, calez-le tel quel.', "N'essayez pas de le redresser."],
  'plaie:Brûlure': ["Passez la brûlure sous l'eau tiède, pas glacée, pendant 20 minutes.", 'Ne mettez ni crème, ni beurre, ni glace dessus.'],
  'plaie:Morsure': ["Lavez la plaie à l'eau et au savon.", 'Si ça saigne, appuyez dessus avec un linge propre.'],
  'intox:Monoxyde de carbone': ["Sortez tout de suite à l'air libre.", "Ne retournez pas dans le logement."],
};
export const CONSIGNES_DEF = ['Restez où vous êtes, en sécurité.', 'Rappelez-nous si la situation change.'];
/** Mauvaises consignes, faciles à reconnaître : on en propose deux à côté de la bonne. */
export const CONSIGNES_FAUSSES: Record<Poste, string[]> = {
  '118': ["Jetez de l'eau sur les flammes, même sur de l'huile ou de l'essence.", "Prenez l'ascenseur, c'est plus rapide.", 'Approchez-vous au plus près pour bien nous décrire.', 'Ouvrez toutes les portes en grand pour faire de l\'air.', 'Retournez chercher vos affaires à l\'intérieur.', 'Montez sur le toit pour mieux voir.'],
  '144': ["Donnez-lui un petit verre d'alcool pour la remonter.", 'Faites marcher la personne un peu, pour voir si ça passe.', 'Secouez fort la personne pour la réveiller.', 'Donnez-lui à manger, ça ira mieux.', 'Mettez la personne sous une douche froide.', 'Installez la personne dans votre voiture et amenez-la vous-même aux urgences.'],
  '117': ["Essayez de l'arrêter vous-même.", 'Allez lui parler pour le raisonner.', 'Suivez-le en voiture sans nous lâcher.', 'Ouvrez-lui la porte pour discuter.', "Nettoyez tout avant l'arrivée des agents.", 'Criez-lui dessus pour lui faire peur.'],
};
/** Quand l'appelant est lui-même la victime : on lui parle directement. */
export const CONSIGNES_MOI: Record<string, string[]> = {
  thor: ['Asseyez-vous et ne faites plus aucun effort.', 'Desserrez vos vêtements et respirez calmement.', 'Préparez vos médicaments et vos ordonnances pour l\'équipe.'],
  avc: ['Asseyez-vous ou allongez-vous, et ne bougez plus.', 'Ne buvez rien et ne mangez rien en attendant.'],
  chut: ['Ne bougez pas, surtout si vous avez mal au dos ou au cou.', 'Restez où vous êtes, sans forcer.', 'Couvrez-vous si vous pouvez, pour ne pas avoir froid.'],
  avp: ['Ne bougez pas, surtout pas la tête.', "Restez immobile et attendez l'ambulance."],
  mal: ['Allongez-vous par terre et surélevez vos jambes.', 'Ne restez pas debout : allongez-vous tout de suite.'],
  resp: ['Asseyez-vous, le dos bien droit, et respirez lentement.', 'Si vous avez un inhalateur, prenez-le maintenant.'],
  intox: ['Gardez les boîtes de ce que vous avez pris pour l\'équipe.', 'Ne buvez rien en attendant.'],
  accou: ['Allongez-vous sur le côté gauche et respirez calmement.', 'Préparez des serviettes propres et une couverture.'],
  plaie: ['Appuyez fort sur la plaie avec un linge propre, sans relâcher.', 'Asseyez-vous et levez la partie blessée si vous pouvez.'],
  heli: ['Ne bougez pas, restez où vous êtes.', 'Restez au chaud et gardez votre téléphone allumé.'],
  asc: ['Restez calme et ne forcez pas les portes.', "N'essayez pas de sortir par vous-même."],
  inc: ['Ne bougez pas et restez dans le véhicule.', 'Coupez le moteur si vous pouvez le faire sans bouger.'],
};
export const CONSIGNES_MOI_DEF = ['Ne bougez pas et restez au calme.', 'Restez au téléphone avec moi, sans bouger.'];
export const CONSIGNES_FAUSSES_MOI = ["Buvez un petit verre d'alcool pour vous remonter.", 'Levez-vous et marchez un peu, pour voir si ça passe.', 'Prenez une douche froide.', 'Mangez quelque chose, ça ira mieux.', 'Prenez votre voiture et allez aux urgences vous-même.'];
export const CONSIGNE_KO = ['Euh… vous êtes sûr ? Ça me paraît pas une bonne idée…', "Quoi ? Mais c'est dangereux, non ?", "Attendez… vous êtes sûr de ce que vous dites ?", "Euh… je ne crois pas que ce soit une bonne idée."];
/** Route fermée ou circulation maintenue, dit par l'appelant (accidents, arbre, hydrocarbures, feu de véhicule). */
export const ROUTE_FERMEE = ['La route est complètement bloquée, plus rien ne passe.', 'Plus personne ne passe, ça bloque toute la route.', 'Ça bloque la route dans les deux sens.'];
export const ROUTE_OUVERTE = ['Les voitures arrivent encore à passer à côté.', 'Ça ne bloque pas la route, la circulation passe encore.', "Ça gêne un peu, mais les voitures passent."];
export const ROUTE_FERMEE_RE = /bloqu\S* (tout|la route|la circulation|la dernière voie)|plus (rien|personne) ne passe|ne peut plus passer|en travers de la route|barr[ée]+ la route/i;
