// Short plan names for every exercise the 30-day challenge can use, for the languages that
// have no exercise-name pack of their own (Polish, French, Spanish). Without them those
// customers saw the English catalogue name in the middle of a translated workout.
// Same ids as PT_PT_EXERCISE_NAMES (exercise-names-pt.js) — keep both in step with
// TARGET_EXERCISES / REST_DAY in challengePlan.js.
//
// English keeps the catalogue name (lower case, as the catalogue writes it) except where that
// name is clearly worse: a "(male)" suffix, a typo, or an awkward long form.
export const PLAN_EXERCISE_NAMES = {
  en: {
    '3013': 'glute bridge',
    '3645': 'single-leg glute bridge',
    '3470': 'forward lunge',
    '1373': 'standing calf raise',
    '3220': 'astride jumps',
    '0659': 'wall push-up',
    '3211': 'kneeling push-up',
    '0815': 'floor triceps dips',
    '3239': 'kneeling plank shoulder taps',
    '1772': 'elbow lift (reverse push-up)',
    '0635': 'oblique crunch',
    '1405': 'chest and back stretch',
    '1512': 'all-fours quad stretch'
  },
  pl: {
    // brzuch i talia
    '0003': 'Rowerek',
    '0006': 'Dotykanie pięt',
    '0276': 'Dead bug',
    '0872': 'Odwrotne brzuszki',
    '0001': 'Brzuszki 3/4',
    '0687': 'Russian twist',
    '0464': 'Deska ze skrętem',
    '0635': 'Skośne brzuszki na podłodze',
    // pośladki
    '3013': 'Mostek biodrowy',
    '3561': 'Mostek biodrowy z marszem',
    '3645': 'Mostek na jednej nodze',
    '0710': 'Unoszenie nogi w bok w leżeniu',
    '1422': 'Podwinięcie miednicy do mostka',
    '3769': 'Przysiad skrzyżny',
    // nogi
    '3672': 'Krok w przód i w tył',
    '1685': 'Przysiad z rękami w górze',
    '3470': 'Wykrok w przód',
    '2368': 'Przysiad wykroczny',
    '0795': 'Uginanie nogi w staniu',
    '1373': 'Wspięcia na palce',
    '3220': 'Pajacyki',
    // ręce i barki
    '0659': 'Pompki przy ścianie',
    '3211': 'Pompki na kolanach',
    '2398': 'Wąskie pompki na kolanach',
    '0815': 'Dipy na triceps na podłodze',
    '3239': 'Deska na kolanach z dotykaniem barków',
    '1772': 'Odwrotna pompka na łokciach',
    // plecy, postawa i klatka
    '3021': 'Pompki łopatkowe',
    '0493': 'Pompki na podwyższeniu',
    '1352': 'Wyprost pleców w leżeniu',
    '1362': 'Sfinks',
    '1405': 'Rozciąganie klatki i pleców',
    '1271': 'Rozciąganie klatki i barku',
    // aktywny odpoczynek
    '1363': 'Rozciąganie kręgosłupa',
    '1512': 'Rozciąganie czworogłowych w klęku podpartym',
    '1368': 'Krążenia stóp'
  },
  fr: {
    // abdos et taille
    '0003': 'Crunch vélo',
    '0006': 'Touchers de talons',
    '0276': 'Dead bug',
    '0872': 'Crunch inversé',
    '0001': 'Relevé de buste 3/4',
    '0687': 'Torsion russe',
    '0464': 'Planche avec rotation',
    '0635': 'Crunch oblique au sol',
    // fessiers
    '3013': 'Pont fessier',
    '3561': 'Pont fessier avec marche',
    '3645': 'Pont sur une jambe',
    '0710': 'Élévation latérale de jambe',
    '1422': 'Bascule du bassin en pont',
    '3769': 'Squat révérence',
    // jambes
    '3672': 'Pas avant-arrière',
    '1685': 'Squat bras levés',
    '3470': 'Fente avant',
    '2368': 'Squat fendu',
    '0795': 'Flexion de jambe debout',
    '1373': 'Élévation des mollets',
    '3220': 'Jumping jacks',
    // bras et épaules
    '0659': 'Pompes contre le mur',
    '3211': 'Pompes sur les genoux',
    '2398': 'Pompes serrées sur les genoux',
    '0815': 'Dips triceps au sol',
    '3239': 'Planche sur les genoux avec touche d’épaule',
    '1772': 'Pompe inversée sur les coudes',
    // dos, posture et poitrine
    '3021': 'Pompes scapulaires',
    '0493': 'Pompes inclinées',
    '1352': 'Extension lombaire au sol',
    '1362': 'Sphinx',
    '1405': 'Étirement pectoraux et dos',
    '1271': 'Étirement poitrine et épaule',
    // récupération active
    '1363': 'Étirement de la colonne',
    '1512': 'Étirement des quadriceps à quatre pattes',
    '1368': 'Cercles de chevilles'
  },
  es: {
    // abdomen y cintura
    '0003': 'Abdominales bicicleta',
    '0006': 'Toque de talones',
    '0276': 'Dead bug',
    '0872': 'Crunch inverso',
    '0001': 'Abdominal 3/4',
    '0687': 'Giro ruso',
    '0464': 'Plancha con giro',
    '0635': 'Crunch oblicuo en el suelo',
    // glúteos
    '3013': 'Puente de glúteos',
    '3561': 'Puente de glúteos con marcha',
    '3645': 'Puente a una pierna',
    '0710': 'Elevación lateral de pierna',
    '1422': 'Retroversión pélvica a puente',
    '3769': 'Sentadilla cruzada',
    // piernas
    '3672': 'Paso adelante y atrás',
    '1685': 'Sentadilla con brazos arriba',
    '3470': 'Zancada al frente',
    '2368': 'Sentadilla dividida',
    '0795': 'Curl de pierna de pie',
    '1373': 'Elevación de gemelos',
    '3220': 'Saltos de tijera',
    // brazos y hombros
    '0659': 'Flexiones en la pared',
    '3211': 'Flexiones de rodillas',
    '2398': 'Flexiones cerradas de rodillas',
    '0815': 'Fondos de tríceps en el suelo',
    '3239': 'Plancha de rodillas con toque de hombro',
    '1772': 'Flexión inversa sobre los codos',
    // espalda, postura y pecho
    '3021': 'Flexiones escapulares',
    '0493': 'Flexiones inclinadas',
    '1352': 'Extensión lumbar en el suelo',
    '1362': 'Esfinge',
    '1405': 'Estiramiento de pecho y espalda',
    '1271': 'Estiramiento de pecho y hombro',
    // descanso activo
    '1363': 'Estiramiento de columna',
    '1512': 'Estiramiento de cuádriceps en cuadrupedia',
    '1368': 'Círculos de tobillo'
  }
}

// Plan name of an exercise in a language ('pl', 'fr-BE' → 'fr'…), or undefined when the
// language keeps the catalogue / its own name pack.
export function planExerciseNameFor(lang, id) {
  const l = String(lang || '')
  return PLAN_EXERCISE_NAMES[l]?.[id] ?? PLAN_EXERCISE_NAMES[l.slice(0, 2)]?.[id]
}
