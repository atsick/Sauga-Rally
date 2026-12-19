// (step 91, 19 Dec) THE SAUGA RALLY: the game is a championship of two rallies (Ats: 'the whole game is "Sauga Rally"; the first rally
// is "Uru Rally" in Viljandimaa, the second is Rally Tartu').
// Which stage belongs to which rally: a stage's own `rally: 'uru' | 'tartu'` field if it has one, else the six Uru stages by id, and
// EVERY OTHER STAGE in STAGES joins Rally Tartu, in the order it stands in STAGES (so the Tartu stages, built in another chat, need
// nothing here: append them to STAGES and they are in the rally).
// sundayN: the last N stages of a rally are its final day for the Super Sunday points; the Power Stage is always the last stage.
const URU = ['sauga1', 'sauga2', 'sauga3', 'sauga4', 'sauga5', 'sauga6'];
export const RALLIES = [
  { id: 'uru', name: 'Uru Rally', place: 'Viljandimaa', sundayN: 2, planned: [] },
  { id: 'tartu', name: 'Rally Tartu', place: 'Tartu', sundayN: 2, planned: ['Raadi', 'Vahi', 'Kõrveküla', 'Lähte', 'Tõravere', 'Tartu (in town)'] }, // (step 92: the six drafted routes, stages/tartu_plan)
];
export const CHAMP_NAME = 'Sauga Rally';
export const rallyIdOf = (S) => (S && S.rally) || (S && URU.includes(S.id) ? 'uru' : 'tartu');
export const rallyById = (id) => RALLIES.find((R) => R.id === id) || RALLIES[0];
// the stages of one rally, in order, from the game's whole stage list
export const rallyStages = (all, id) => all.filter((S) => rallyIdOf(S) === id);
