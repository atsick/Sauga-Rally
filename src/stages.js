import { GEO_TARTU1 } from './geo/tartu1.js'; // (step 92) Rally Tartu SS1 Raadi from open map data
import { PAVED_TARTU1, SAND_TARTU1 } from './geo/tartu1_paved.js';
import { GEO_TARTU2 } from './geo/tartu2.js'; // (step 93) Rally Tartu SS2 Vahi
import { GEO_SAUGA6 } from './geo/sauga6.js'; // (4 Dec) SS6 from open map data
import { GEO_SAUGA5 } from './geo/sauga5.js'; // (4 Dec) SS5 from open map data
import { GEO_SAUGA4 } from './geo/sauga4.js'; // (27 Nov) SS4 from open map data
import { GEO_SAUGA3 } from './geo/sauga3.js'; // (27 Nov) SS3 from open map data
import { GEO_SAUGA2 } from './geo/sauga2.js'; // (28 Nov) SS2 from open map data
import { GEO_SAUGA1 } from './geo/sauga1.js'; // (28 Nov) SS1 from open map data
// Rally stages: each one is a route from a GPX file (latitude, longitude, height in metres) plus what stands along it.
// Distances (s) are metres along the cleaned route from the start. Sides: +1 = left of the direction of travel, -1 = right.
// Zone letters: F forest, f thinner forest, B brush and scrub, O open field / meadow, Y yard and lawn, V village (gardens, a few trees).
// The world (world.js createWorld(seed, { stage })) turns this into the road, the ground, the trees and the buildings at load time.
export const STAGES = [
  {
    id: 'sauga1', hour: 7.25, mist: 0.7, light: 'Morning mist', /* (29 Nov) time of day */ short: 'SS1', name: 'Uru', title: 'Uru Rally SS1 - Uru', place: 'Tohvri, Viljandimaa', km: 7.12,
    desc: 'Forest gravel, Tohvri bridge, asphalt through Tohvri, gravel to the Vastemõisa road, fast asphalt to road 92',
    // (28 Nov, Ats: 'SS1 GPX and video files, so do that too' + a photo of the start house) THE ROAD AND EVERYTHING AROUND IT NOW COME FROM
    // OPEN MAP DATA (Maa- ja Ruumiamet, fetched in his browser), as SS2-SS4: the route is the ETAK centre line chained along his NEW GPX of 28 Nov
    // (183 points after cleaning: a 0.5 m spur, a spike at the Sauga ring corner, a double loop at road 92, doubled points; 307 road points,
    // max 11 m / mean 1.3 m from it). It replaces the 15 Nov red-pen corrections: the real roads (ETAK) are now the judge. The heights are the
    // 1 m LiDAR ground model (28.0-66.6 m; carried straight over Tohvri bridge), and `geo` (src/geo/sauga1.js) holds the ground, land cover,
    // buildings, trees, fences, power lines, ponds, lakes and side roads. The route now turns right onto road 92 at the end (his GPX).
    // The notes below are still in the OLD (13-14 Nov video) distances; `sMap` maps them to the REAL places: Tohvri bridge 945 -> 1013 (the
    // Raudna, ETAK), the start of Tohvri tee 1475 -> 1668, the water tower 2040 -> 2087 (ETAK 'Torn'), the T-junction onto the Vastemõisa road
    // 4880 -> 4875, the fork off it 5100 -> 5094, road 92 7300 -> 7305; straight lines between them. NOTES 'Rally step 18'.
    sMap: [[0, 0], [945, 1013], [1475, 1668], [2040, 2087], [4880, 4875], [5100, 5094], [7300, 7305]],
    geo: GEO_SAUGA1,
    pts: [
      [58.398924, 25.339050, 39.72], [58.399197, 25.339091, 38.17], [58.399323, 25.339113, 38.32], [58.399430, 25.339152, 38.37],
      [58.399497, 25.339231, 38.45], [58.399688, 25.339401, 38.05], [58.399905, 25.339640, 37.93], [58.399932, 25.339667, 37.96],
      [58.399968, 25.339685, 38.02], [58.400053, 25.339714, 38.06], [58.400084, 25.339715, 38.02], [58.400133, 25.339726, 37.79],
      [58.400183, 25.339753, 37.58], [58.400188, 25.339676, 37.85], [58.400184, 25.339574, 38.37], [58.400164, 25.339385, 40.15],
      [58.400144, 25.339170, 40.02], [58.400131, 25.339067, 39.68], [58.400097, 25.338476, 39.41], [58.399982, 25.337881, 39.28],
      [58.399840, 25.337345, 38.78], [58.399704, 25.336562, 39.33], [58.399660, 25.336021, 38.78], [58.399644, 25.335473, 38.11],
      [58.399837, 25.334198, 37.56], [58.399875, 25.333942, 37.19], [58.399955, 25.333201, 35.71], [58.398895, 25.333683, 34.08],
      [58.397934, 25.334066, 33.77], [58.397875, 25.334115, 33.24], [58.397904, 25.334347, 33.27], [58.397789, 25.334650, 32.82],
      [58.397725, 25.334768, 32.32], [58.397288, 25.335307, 28.92], [58.397133, 25.335541, 28.40], [58.397097, 25.335590, 28.31],
      [58.396964, 25.335799, 27.97], [58.396868, 25.336009, 28.14], [58.396789, 25.336186, 28.33], [58.396748, 25.336287, 28.54],
      [58.396679, 25.336464, 28.90], [58.396540, 25.336852, 29.32], [58.396461, 25.337114, 29.36], [58.396395, 25.337386, 29.75],
      [58.396307, 25.337707, 30.98], [58.396185, 25.338181, 33.16], [58.396100, 25.338580, 33.84], [58.396028, 25.338979, 33.81],
      [58.395959, 25.339208, 33.64], [58.395894, 25.339376, 33.58], [58.395714, 25.339848, 33.79], [58.395432, 25.340624, 34.26],
      [58.395279, 25.341038, 34.29], [58.394850, 25.342184, 34.75], [58.394471, 25.343171, 35.37], [58.394365, 25.343457, 35.43],
      [58.394341, 25.343550, 35.41], [58.394323, 25.343627, 35.45], [58.394308, 25.343763, 35.46], [58.394310, 25.343960, 35.54],
      [58.394334, 25.344294, 35.82], [58.394342, 25.344346, 35.88], [58.394346, 25.344431, 35.99], [58.394345, 25.344508, 36.09],
      [58.394344, 25.344577, 36.18], [58.394330, 25.344645, 36.23], [58.394301, 25.344789, 36.36], [58.394278, 25.344891, 36.40],
      [58.394148, 25.345288, 36.66], [58.394111, 25.345440, 36.81], [58.394096, 25.345508, 36.87], [58.394077, 25.345661, 36.93],
      [58.394071, 25.345755, 36.95], [58.394074, 25.345883, 36.97], [58.394078, 25.345978, 36.97], [58.394095, 25.346107, 36.97],
      [58.394141, 25.346356, 36.97], [58.394206, 25.346632, 37.00], [58.394214, 25.346693, 37.05], [58.394214, 25.346744, 37.10],
      [58.393294, 25.349223, 36.96], [58.393105, 25.349712, 36.84], [58.392948, 25.350125, 36.91], [58.392924, 25.350192, 36.88],
      [58.392910, 25.350260, 36.83], [58.392877, 25.350430, 36.69], [58.392853, 25.350591, 36.59], [58.392823, 25.350847, 36.52],
      [58.392812, 25.351026, 36.47], [58.392789, 25.351564, 36.44], [58.392773, 25.351803, 36.56], [58.392748, 25.352016, 36.60],
      [58.392733, 25.352143, 36.66], [58.392714, 25.352228, 36.64], [58.392695, 25.352313, 36.64], [58.392649, 25.352474, 36.57],
      [58.392630, 25.352507, 36.51], [58.392603, 25.352574, 36.48], [58.392571, 25.352642, 36.44], [58.392520, 25.352734, 36.40],
      [58.392438, 25.352876, 36.36], [58.392187, 25.353260, 36.38], [58.392123, 25.353377, 36.44], [58.392077, 25.353469, 36.49],
      [58.392022, 25.353604, 36.49], [58.391989, 25.353714, 36.44], [58.391966, 25.353798, 36.45], [58.391947, 25.353900, 36.41],
      [58.391932, 25.354011, 36.38], [58.391926, 25.354156, 36.27], [58.391919, 25.354352, 36.11], [58.391917, 25.354549, 35.97],
      [58.391952, 25.356380, 35.37], [58.391964, 25.356920, 35.58], [58.391970, 25.357236, 35.85], [58.391963, 25.357433, 35.85],
      [58.391957, 25.357569, 35.82], [58.391942, 25.357723, 35.74], [58.391923, 25.357842, 35.64], [58.391899, 25.357969, 35.56],
      [58.391871, 25.358070, 35.46], [58.391829, 25.358197, 35.38], [58.391797, 25.358273, 35.35], [58.391756, 25.358357, 35.37],
      [58.391687, 25.358465, 35.35], [58.391614, 25.358565, 35.26], [58.391514, 25.358681, 35.20], [58.391151, 25.359086, 35.17],
      [58.390219, 25.360119, 35.30], [58.389842, 25.360566, 35.71], [58.389464, 25.361013, 36.19], [58.389196, 25.361353, 36.39],
      [58.389096, 25.361478, 36.51], [58.388955, 25.361669, 36.66], [58.388763, 25.361944, 36.71], [58.388539, 25.362286, 36.77],
      [58.388105, 25.362979, 36.94], [58.387827, 25.363429, 37.23], [58.387648, 25.363730, 37.34], [58.387561, 25.363889, 37.38],
      [58.387502, 25.364007, 37.44], [58.387447, 25.364124, 37.49], [58.387410, 25.364226, 37.51], [58.387363, 25.364352, 37.60],
      [58.387331, 25.364462, 37.68], [58.387298, 25.364589, 37.73], [58.387270, 25.364716, 37.84], [58.387237, 25.364869, 37.91],
      [58.387170, 25.365259, 38.14], [58.387015, 25.366297, 38.62], [58.386986, 25.366475, 38.58], [58.386953, 25.366611, 38.43],
      [58.386916, 25.366746, 38.25], [58.386878, 25.366864, 38.10], [58.386837, 25.366965, 37.89], [58.386791, 25.367074, 37.74],
      [58.386731, 25.367175, 37.51], [58.386658, 25.367283, 37.34], [58.386577, 25.367383, 37.09], [58.386486, 25.367482, 36.96],
      [58.386114, 25.367826, 36.67], [58.385257, 25.368605, 37.40], [58.384518, 25.369260, 38.78], [58.383688, 25.369998, 39.30],
      [58.383579, 25.370113, 39.40], [58.383466, 25.370237, 39.61], [58.383370, 25.370370, 39.81], [58.383297, 25.370478, 39.97],
      [58.383219, 25.370612, 40.16], [58.383123, 25.370796, 40.47], [58.382898, 25.371249, 41.29], [58.382530, 25.372030, 42.78],
      [58.382406, 25.372299, 43.01], [58.382259, 25.372609, 43.35], [58.382158, 25.372853, 43.63], [58.382051, 25.373148, 44.19],
      [58.381848, 25.373739, 45.47], [58.381732, 25.374042, 45.93], [58.381672, 25.374160, 46.08], [58.381604, 25.374268, 46.18],
      [58.381531, 25.374368, 46.31], [58.381454, 25.374459, 46.43], [58.381372, 25.374533, 46.57], [58.381291, 25.374598, 46.73],
      [58.381191, 25.374662, 46.98], [58.380992, 25.374783, 47.49], [58.380613, 25.374999, 48.32], [58.380075, 25.375285, 49.17],
      [58.378346, 25.376201, 49.75], [58.377668, 25.376551, 50.03], [58.377452, 25.376670, 50.33], [58.377257, 25.376800, 50.83],
      [58.377171, 25.376865, 51.11], [58.377080, 25.376947, 51.40], [58.376981, 25.377045, 51.72], [58.376867, 25.377169, 52.14],
      [58.376749, 25.377318, 52.63], [58.376507, 25.377634, 53.69], [58.375272, 25.379346, 55.94], [58.374652, 25.380202, 57.07],
      [58.374333, 25.380617, 57.87], [58.374260, 25.380700, 58.06], [58.374192, 25.380774, 58.27], [58.374129, 25.380823, 58.41],
      [58.374079, 25.380846, 58.46], [58.374039, 25.380853, 58.48], [58.373972, 25.380842, 58.43], [58.373918, 25.380823, 58.40],
      [58.373864, 25.380795, 58.34], [58.373802, 25.380741, 58.23], [58.373159, 25.379981, 56.57], [58.372707, 25.379442, 55.32],
      [58.372560, 25.379291, 55.28], [58.372476, 25.379211, 55.34], [58.372423, 25.379166, 55.40], [58.372374, 25.379130, 55.49],
      [58.372316, 25.379102, 55.65], [58.372033, 25.379023, 56.63], [58.371827, 25.378998, 57.39], [58.371603, 25.378980, 58.22],
      [58.371464, 25.378983, 58.60], [58.371302, 25.379003, 58.98], [58.371181, 25.379006, 59.24], [58.370286, 25.379142, 59.79],
      [58.369984, 25.379190, 59.28], [58.369899, 25.379213, 59.13], [58.369799, 25.379251, 58.92], [58.369718, 25.379291, 58.78],
      [58.369641, 25.379339, 58.70], [58.369560, 25.379404, 58.74], [58.369487, 25.379479, 58.81], [58.369432, 25.379553, 58.90],
      [58.369360, 25.379653, 59.03], [58.369259, 25.379820, 59.30], [58.369140, 25.380020, 59.60], [58.368851, 25.380573, 60.68],
      [58.368581, 25.381075, 61.61], [58.368452, 25.381318, 61.90], [58.368343, 25.381493, 62.10], [58.368178, 25.381760, 62.52],
      [58.368087, 25.381885, 62.75], [58.367918, 25.382118, 63.16], [58.366803, 25.383578, 64.75], [58.366621, 25.383801, 64.78],
      [58.366539, 25.383901, 64.93], [58.366434, 25.383991, 65.13], [58.366353, 25.384056, 65.33], [58.366258, 25.384112, 65.52],
      [58.366141, 25.384167, 65.68], [58.365974, 25.384237, 65.91], [58.365739, 25.384322, 66.00], [58.365595, 25.384376, 66.14],
      [58.365442, 25.384439, 66.23], [58.365333, 25.384503, 66.23], [58.365229, 25.384576, 66.17], [58.365116, 25.384691, 66.13],
      [58.365034, 25.384782, 66.01], [58.364975, 25.384848, 65.96], [58.364888, 25.384964, 65.93], [58.364783, 25.385122, 65.91],
      [58.364683, 25.385289, 65.94], [58.364577, 25.385481, 65.90], [58.364481, 25.385683, 65.87], [58.364421, 25.385808, 65.87],
      [58.364236, 25.386288, 65.86], [58.363316, 25.388756, 65.50], [58.362364, 25.391264, 66.45], [58.361661, 25.393116, 65.89],
      [58.361296, 25.394076, 65.47], [58.360967, 25.394943, 64.92], [58.360870, 25.395195, 64.73], [58.360815, 25.395347, 64.65],
      [58.360768, 25.395499, 64.50], [58.360721, 25.395668, 64.35], [58.360674, 25.395854, 64.23], [58.360623, 25.396083, 64.17],
      [58.360579, 25.396337, 64.14], [58.360545, 25.396626, 64.26], [58.360520, 25.396882, 64.37], [58.360503, 25.397154, 64.36],
      [58.360487, 25.397419, 64.43], [58.360478, 25.397837, 64.47], [58.360455, 25.398272, 64.62], [58.360429, 25.398595, 64.60],
      [58.360413, 25.398843, 64.60], [58.360307, 25.400316, 64.67], [58.360265, 25.400819, 64.81], [58.360223, 25.401390, 65.05],
      [58.360160, 25.402224, 65.10], [58.360123, 25.402744, 65.26], [58.360091, 25.403221, 65.37], [58.360076, 25.403332, 65.43],
      [58.360057, 25.403425, 65.55], [58.360034, 25.403501, 65.65], [58.360006, 25.403568, 65.74], [58.359974, 25.403627, 65.81],
      [58.359928, 25.403693, 65.99], [58.359888, 25.403726, 65.99], [58.359761, 25.403806, 65.39], [58.359799, 25.404064, 65.51],
      [58.359853, 25.404459, 65.69], [58.359886, 25.404717, 65.82], [58.359914, 25.404966, 65.97], [58.359934, 25.405223, 66.10],
      [58.359954, 25.405446, 66.23], [58.359969, 25.405703, 66.38], [58.359988, 25.405806, 66.47],
    ],
    halfW: 2.7,                 // half the road width: narrow forest gravel
    runout: 70,                 // (28 Nov) the route turns right onto road 92 (his GPX) and runs on it 120 m; then 70 m straight on
    startS: 5,                  // where the car waits: by the house, facing up the drive
    finishS: 7270,              // (old distance, no longer used: `finishNew` wins)
    finishNew: 7120,            // (28 Nov, a NEW distance) the flying finish 185 m before the junction with road 92 (it was 190 m before the old T-junction)
                                // 0.45 km before the end of the drawn road, and the road went on past it into a field: he found the finish 'a km too early')
    splits: [2600, 5100],
    corridor: 380,              // the land is only built this far from the road; the last 130 m of it is a wall of forest
    houseCell: 512,             // (28 Nov) map-data buildings in 512 m pieces (each with its near / far copy): fewer draw calls
    // RE-MEASURED 14 Nov (third pass) from Ats's video 'viimane': satellite view of the first 800 m, then Street View clicked through
    // the whole route (June 2011 to the Vastemõisa road, July 2023 after it). Every frame was placed on the route by its bends and
    // junctions (jog 800, bridge 945, Tohvri junction 2420, water tower 3030, right turn 3200, crossroads 3640, junction 3900,
    // T-junction 4880, fork 5100, S-bend 6000, bend 6850, road 92 at 7300); between those, evenly. Good to about +-30-50 m.
    // Left / right as the car drives.
    surfaces: [[0, 'gravel'], [1475, 'tarmac'], [2555, 'gravel'], [4890, 'tarmac']], // tarmac from Tohvri through the water tower, the long farm building and the houses behind it (1475-2555), then gravel
    lines: [[4896, 1e9]],       // painted centre dashes and edge lines: the Vastemõisa road and on to road 92 (2023 Street View)
    zones: [
      [0, 22, 'Y', 'O'], [22, 150, 'F', 'O'],      // the start: the house's yard, forest right up to the drive on the left, meadow on the right
      [150, 880, 'F', 'F'],                        // Sauga ring west, Sauga silla tee south: deep forest (satellite: unbroken canopy)
      [880, 940, 'B', 'B'], [940, 1000, 'B', 'F'], // willow scrub and meadow down to Tohvri bridge; spruce on the right straight after it
      [1000, 1475, 'F', 'F'],                      // tall spruce right, younger spruce left, wide grass verges
      // TOHVRI (moved 15 Nov from old 2470-3000 to the red circle on his map, 1480-2050): all the zones, buildings, poles and the tower
      // below that belong to the village were taken back 990 m
      [1475, 1740, 'V', 'V'],                      // Tohvri: the brick blocks on both sides, hedges, larches
      [1740, 1880, 'f', 'V'],                      // trees left; the old wooden house and a fenced garden right
      [1880, 2010, 'P', 'P'],                      // a line of pines along both sides up to the water tower
      [2010, 2070, 'f', 'f'],                      // the water tower junction, birches
      // (16 Nov, his word: 'after the water tower straight away the long grey brick building on the left, then the private houses on both sides, they stand too far
      // from Tohvri'): the whole row that stood at old 3000-3640 (the farm and the houses after it) was taken back 990 m, like the village, to follow the tower at once
      [2070, 2180, 'Y', 'O'],                      // the long building close on the left (formerly 3060-3170), a field on the right
      [2180, 2240, 'V', 'O'], [2240, 2310, 'O', 'O'], [2310, 2410, 'f', 'O'],
      [2410, 2550, 'V', 'V'], [2550, 2650, 'V', 'f'], // the private houses both sides, the old farmhouse left at the end of the asphalt
      [2650, 2800, 'f', 'O'], [2800, 3000, 'O', 'O'], [3000, 3150, 'B', 'O'], [3150, 3350, 'O', 'F'], [3350, 3500, 'O', 'O'], [3500, 3640, 'f', 'F'], // fields and scrub where the farm used to stand
      [3640, 3900, 'F', 'F'], [3900, 4000, 'B', 'F'], [4000, 4110, 'F', 'F'],
      [4110, 4340, 'D', 'O'], [4340, 4390, 'D', 'F'], [4390, 4540, 'D', 'O'], [4540, 4630, 'O', 'O'], // leafy forest edge left, big field right
      [4630, 4890, 'D', 'F'],                      // forest to the T-junction with the Vastemõisa road
      [4890, 5560, 'D', 'F'],                      // asphalt with lines, forest both sides, the fork at 5100
      [5560, 5620, 'O', 'f'], [5620, 5920, 'O', 'O'], // out into wide fields
      [5920, 6020, 'f', 'O'],                      // a clump of trees on the left at the S-bend (Saariku)
      [6020, 6120, 'O', 'O'], [6120, 6320, 'O', 'S'], // a tall spruce hedge along the right, field left
      [6320, 6420, 'O', 'O'], [6420, 6640, 'O', 'F'], [6640, 6830, 'F', 'F'],
      [6830, 6950, 'V', 'f'],                      // the old farmstead with the brick chimney on the left
      [6950, 7470, 'A', 'A'],                      // an alley of big old leafy trees right up to the finish (old 7470 = new 7860; the corrected road is 390 m longer than the notes)
      [7470, 1e9, 'O', 'O'],                       // open fields round the junction with road 92
    ],
    // the Raudna: through Tohvri bridge, west-south-west one way, north-east the other, past the start about 150 m east of the house
    // (points in metres from the bridge, x east, z south)
    river: { s: 945, exact: true, name: 'Raudna jõgi', w: 7, via: [[-395, 354], [-322, 291], [-246, 215], [-211, 128], [-239, 89], [-165, 71], [-111, 6], [-65, 10], [0, 0], [87, -15], [150, -40], [290, -130], [370, -230], [395, -350], [410, -560]] }, // (28 Nov) west of the bridge the ETAK line of the Raudna; east as before
    gate: 62,                   // the wooden gate at the end of the drive
    // spectators (side: +1 left, -1 right): on open ground, well back behind their own tape. stagefx.js also refuses to stand anyone
    // closer than 9 m to the edge of ANY part of the road (the road doubles back at the hairpins), whatever is written here.
    crowds: [{ s: 100, side: -1, n: 10 }, { s: 905, side: 1, n: 12 }, { s: 1490, side: 1, n: 14 }, { s: 1620, side: -1, n: 10 }, { s: 2260, side: -1, n: 12 },
      { s: 3660, side: 1, n: 10 }, { s: 4480, side: -1, n: 10 }, { s: 5750, side: 1, n: 12 }, { s: 6370, side: -1, n: 10 }, { s: 7590, side: 1, n: 14 }],
    marshals: [600, 1950, 2260, 4580, 5900, 6900, 7560],
    // advert boards ([s, side, key], adverts.js; 28 Nov, his list; the sauna is in the service park, garage.js): the bridge builders before Tohvri bridge,
    // the water tower's own board in front of the tower, gravel sellers on the gravel, the potato farm by the open fields
    ads: [[872, -1, 'sillaehitus'], [2012, 1, 'veetorn'], [2900, 1, 'uuskruus'], [3300, -1, 'kartul'], [4200, -1, 'uuskruus']],
    tower: { s: 2040, side: 1, off: 32 }, // Tohvri water tower (28 Nov: where ETAK has it, 32 m left)
    chimney: { s: 6868, side: 1, off: 23, h: 17 }, // the tall brick chimney of the old farmstead before road 92 (28 Nov: ETAK 'Korsten', 23 m left)
    // (15 Nov, his map: the whole village stands about 1.5-2.0 km in; the label sits in the middle of it; `noClear` = no trees are removed for it)
    villages: [{ s: 1750, name: 'Tohvri', noClear: true }],
  },
  {
    id: 'sauga2', hour: 11, light: 'Late morning', /* (29 Nov) time of day */ short: 'SS2', name: 'Kõidama', title: 'Uru Rally SS2 - Kõidama', place: 'Kõidama - Reegoldi - Olustvere, Viljandimaa', km: 11.50,
    desc: 'All asphalt: Kõidama, the roundabout, north on road 57, the Navesti road through farms, hairpin at Jaska road, railway viaduct, Olustvere manor alley',
    // (28 Nov, Ats: SS2 the same as SS3 / SS4 - follow the map exactly; his GPX of 28 Nov is the same route as the 14 Nov one) THE ROAD AND
    // EVERYTHING AROUND IT NOW COME FROM OPEN MAP DATA (Maa- ja Ruumiamet, fetched in his browser): the route is the ETAK centre line chained
    // along the GPX below (315 points, max 7.6 m from it at the roundabout, mean 0.9 m), the heights are the 1 m LiDAR ground model (56.1-85.2 m;
    // carried straight over the railway viaduct, where the ground model has no deck), and `geo` (src/geo/sauga2.js) holds the ground beside the
    // road, the land cover, every building, single trees, forest cover, fences, power lines, ponds, lakes and side roads. NOTES 'Rally step 17'.
    // The notes below are in the OLD distances (the 14 Nov video pins). Those pins were off by up to 175 m against the real junctions, so
    // `sMap` is not old road -> new road (they differ by < 6 m) but old PIN -> the REAL place of the same junction: the roundabout 962 -> 973,
    // road 115 1883 -> 1900, Kõidama-Lõhavere tee 2480 -> 2594, road 231 6335 -> 6147, the hairpin 6969 -> 6986, the junction 8165 -> 8233,
    // road 231 again 8764 -> 8707, the viaduct 9245 -> 9136, road 113 9364 -> 9236, the manor junction 10338 -> 10353, the level crossing
    // 11640 -> 11570 (ETAK roads and railway), straight lines between them.
    sMap: [[0, 0], [962, 973], [1883, 1900], [2480, 2594], [6335, 6147], [6969, 6986], [8165, 8233], [8764, 8707], [9245, 9136], [9364, 9236], [10338, 10353], [11640, 11570], [11751, 11760]],
    geo: GEO_SAUGA2,
    pts: [
      [58.538589, 25.500334, 80.57], [58.538566, 25.500024, 80.38], [58.538562, 25.499938, 80.31], [58.538551, 25.499783, 80.17],
      [58.538540, 25.499533, 79.93], [58.538534, 25.499327, 79.74], [58.538536, 25.499086, 79.50], [58.538544, 25.498795, 79.24],
      [58.538580, 25.498401, 78.82], [58.538610, 25.498145, 78.62], [58.538645, 25.497897, 78.49], [58.538708, 25.497428, 78.47],
      [58.538729, 25.497197, 78.55], [58.538745, 25.497008, 78.66], [58.538747, 25.496837, 78.71], [58.538749, 25.496682, 78.78],
      [58.538741, 25.496553, 78.88], [58.538717, 25.496277, 78.69], [58.538623, 25.495500, 78.21], [58.538525, 25.494698, 77.58],
      [58.538498, 25.494336, 77.14], [58.538492, 25.494044, 76.75], [58.538491, 25.493769, 76.46], [58.538498, 25.493546, 76.25],
      [58.538510, 25.493297, 76.10], [58.538535, 25.493058, 76.00], [58.538564, 25.492836, 75.97], [58.538579, 25.492708, 75.98],
      [58.538608, 25.492546, 76.00], [58.538818, 25.491498, 77.03], [58.538837, 25.491396, 77.25], [58.538857, 25.491251, 77.55],
      [58.538873, 25.490977, 78.05], [58.538876, 25.490788, 78.35], [58.538873, 25.490651, 78.49], [58.538857, 25.490478, 78.63],
      [58.538832, 25.490305, 78.75], [58.538798, 25.490149, 78.84], [58.538733, 25.489889, 79.01], [58.538630, 25.489541, 79.25],
      [58.538043, 25.487893, 80.26], [58.537838, 25.487318, 80.63], [58.537695, 25.486899, 80.87], [58.537409, 25.486037, 81.37],
      [58.537261, 25.485559, 81.66], [58.537175, 25.485237, 81.77], [58.537097, 25.484985, 81.94], [58.537111, 25.484968, 81.95],
      [58.537143, 25.484901, 81.90], [58.537162, 25.484850, 81.88], [58.537171, 25.484799, 81.86], [58.537182, 25.484705, 81.83],
      [58.537178, 25.484653, 81.84], [58.537174, 25.484602, 81.84], [58.537287, 25.484546, 81.63], [58.537341, 25.484514, 81.61],
      [58.538041, 25.484157, 80.20], [58.539075, 25.483695, 77.97], [58.539477, 25.483497, 77.12], [58.539793, 25.483321, 76.30],
      [58.540042, 25.483177, 75.67], [58.540336, 25.482984, 75.00], [58.540712, 25.482673, 74.12], [58.541016, 25.482385, 73.34],
      [58.541125, 25.482270, 73.05], [58.541193, 25.482195, 72.86], [58.541590, 25.481723, 71.93], [58.542032, 25.481140, 70.88],
      [58.542411, 25.480589, 70.11], [58.542827, 25.479911, 69.35], [58.543235, 25.479181, 68.79], [58.543391, 25.478879, 68.63],
      [58.543713, 25.478231, 68.35], [58.544160, 25.477245, 68.02], [58.544206, 25.477135, 68.03], [58.544268, 25.477224, 68.15],
      [58.544455, 25.477386, 68.17], [58.545662, 25.478227, 69.66], [58.546058, 25.478544, 70.52], [58.546267, 25.478725, 71.06],
      [58.546796, 25.479228, 72.34], [58.547386, 25.479803, 74.07], [58.547608, 25.480036, 73.82], [58.547887, 25.480348, 73.25],
      [58.548468, 25.481017, 73.13], [58.548662, 25.481266, 72.96], [58.548808, 25.481478, 72.63], [58.548909, 25.481663, 72.31],
      [58.548997, 25.481881, 72.14], [58.549114, 25.482238, 72.26], [58.549381, 25.483169, 73.40], [58.549429, 25.483342, 73.49],
      [58.549679, 25.484255, 74.21], [58.550183, 25.486046, 77.42], [58.550369, 25.486655, 78.41], [58.550530, 25.487109, 79.05],
      [58.550652, 25.487423, 79.28], [58.550827, 25.487817, 79.30], [58.551345, 25.488870, 77.82], [58.551884, 25.489984, 76.77],
      [58.552152, 25.490511, 76.61], [58.552280, 25.490714, 76.55], [58.552470, 25.490997, 76.33], [58.552780, 25.491371, 75.97],
      [58.554025, 25.492790, 75.94], [58.554676, 25.493522, 76.12], [58.554898, 25.493746, 76.03], [58.555072, 25.493908, 76.01],
      [58.555534, 25.494332, 75.82], [58.555965, 25.494728, 75.76], [58.557911, 25.496495, 76.90], [58.558235, 25.496784, 77.26],
      [58.558617, 25.497135, 77.39], [58.558839, 25.497343, 77.31], [58.559074, 25.497585, 77.27], [58.559252, 25.497781, 77.21],
      [58.559504, 25.498076, 77.01], [58.559730, 25.498360, 76.81], [58.559977, 25.498697, 76.67], [58.560189, 25.499033, 76.40],
      [58.560413, 25.499429, 76.21], [58.561279, 25.501099, 76.28], [58.561494, 25.501486, 76.05], [58.561604, 25.501706, 75.80],
      [58.561713, 25.501934, 75.53], [58.561775, 25.502074, 75.37], [58.561840, 25.502257, 75.24], [58.561909, 25.502484, 75.16],
      [58.561990, 25.502814, 75.09], [58.562033, 25.503047, 74.99], [58.562070, 25.503273, 74.92], [58.562233, 25.504371, 74.83],
      [58.562346, 25.505012, 74.99], [58.562440, 25.505480, 75.12], [58.562751, 25.506894, 75.68], [58.562930, 25.507684, 76.11],
      [58.563032, 25.508212, 76.36], [58.563170, 25.509077, 76.49], [58.563233, 25.509432, 76.66], [58.563310, 25.509762, 76.83],
      [58.563391, 25.510075, 77.07], [58.563534, 25.510545, 77.31], [58.563681, 25.511007, 77.33], [58.563794, 25.511330, 77.06],
      [58.563977, 25.511836, 76.37], [58.564208, 25.512448, 75.18], [58.564587, 25.513375, 73.72], [58.564788, 25.513857, 73.13],
      [58.564893, 25.514136, 72.88], [58.565027, 25.514520, 72.77], [58.565075, 25.514668, 72.74], [58.565274, 25.515296, 72.65],
      [58.565530, 25.516063, 72.95], [58.565661, 25.516387, 73.38], [58.565753, 25.516580, 73.70], [58.565863, 25.516756, 73.91],
      [58.566044, 25.516996, 74.06], [58.566447, 25.517504, 74.19], [58.566672, 25.517840, 74.38], [58.567541, 25.519141, 75.41],
      [58.568084, 25.519921, 75.98], [58.568438, 25.520383, 75.92], [58.568646, 25.520616, 75.75], [58.568735, 25.520723, 75.56],
      [58.568957, 25.520964, 74.90], [58.569108, 25.521100, 74.48], [58.569268, 25.521210, 74.01], [58.569451, 25.521330, 73.57],
      [58.570232, 25.521716, 72.37], [58.570366, 25.521790, 72.18], [58.570566, 25.521919, 71.92], [58.570713, 25.522020, 71.82],
      [58.570864, 25.522147, 71.73], [58.570940, 25.522228, 71.69], [58.571011, 25.522308, 71.72], [58.571351, 25.522753, 72.31],
      [58.571608, 25.523048, 73.13], [58.571724, 25.523147, 73.43], [58.571977, 25.523390, 74.12], [58.573004, 25.524252, 75.90],
      [58.573822, 25.524880, 75.54], [58.574312, 25.525220, 74.29], [58.574865, 25.525553, 72.29], [58.575226, 25.525767, 70.29],
      [58.575373, 25.525868, 69.34], [58.575533, 25.525995, 68.25], [58.575649, 25.526121, 67.47], [58.575728, 25.526219, 66.92],
      [58.575795, 25.526316, 66.44], [58.575913, 25.526519, 65.67], [58.576019, 25.526738, 64.86], [58.576211, 25.527168, 63.34],
      [58.577321, 25.529753, 57.85], [58.577705, 25.530629, 56.39], [58.577833, 25.530893, 56.11], [58.577854, 25.530945, 56.09],
      [58.577872, 25.530997, 56.08], [58.577880, 25.531067, 56.13], [58.577884, 25.531127, 56.17], [58.576819, 25.531141, 59.27],
      [58.576518, 25.531153, 60.93], [58.576302, 25.531178, 62.34], [58.575992, 25.531242, 64.64], [58.575704, 25.531307, 67.06],
      [58.575564, 25.531361, 68.25], [58.575284, 25.531469, 70.41], [58.574981, 25.531628, 72.37], [58.574764, 25.531773, 73.77],
      [58.574488, 25.531959, 75.55], [58.574279, 25.532130, 76.77], [58.573971, 25.532417, 78.45], [58.573730, 25.532647, 79.38],
      [58.573252, 25.533177, 80.13], [58.572392, 25.534145, 80.02], [58.571204, 25.535494, 82.24], [58.571008, 25.535726, 81.49],
      [58.570639, 25.536191, 80.72], [58.570205, 25.536765, 81.00], [58.569996, 25.537022, 81.38], [58.569800, 25.537237, 81.80],
      [58.569650, 25.537377, 82.10], [58.569546, 25.537475, 82.35], [58.569324, 25.537638, 82.57], [58.568970, 25.537914, 82.79],
      [58.568729, 25.538153, 82.75], [58.568474, 25.538486, 82.55], [58.568213, 25.538895, 82.53], [58.567997, 25.539298, 81.98],
      [58.567886, 25.539543, 81.54], [58.567831, 25.539661, 81.37], [58.567577, 25.540268, 80.66], [58.566469, 25.542815, 80.20],
      [58.566223, 25.543423, 80.08], [58.565543, 25.545112, 80.38], [58.565256, 25.545847, 80.49], [58.565205, 25.545982, 80.51],
      [58.565010, 25.546472, 80.82], [58.564872, 25.546793, 80.88], [58.564696, 25.547163, 80.75], [58.564453, 25.547634, 80.61],
      [58.564320, 25.547885, 80.60], [58.563282, 25.549773, 80.65], [58.562860, 25.550519, 80.87], [58.562187, 25.551598, 80.38],
      [58.561940, 25.551957, 80.03], [58.561753, 25.552215, 79.66], [58.561621, 25.552355, 79.12], [58.561085, 25.552821, 76.80],
      [58.560641, 25.553171, 75.02], [58.559762, 25.553837, 73.33], [58.559309, 25.554186, 73.50], [58.558955, 25.554462, 74.06],
      [58.558674, 25.554673, 74.68], [58.558579, 25.554738, 74.87], [58.558407, 25.554842, 75.21], [58.558308, 25.554889, 75.39],
      [58.558150, 25.554951, 75.51], [58.558091, 25.554974, 75.58], [58.557934, 25.555001, 75.71], [58.557389, 25.555123, 76.17],
      [58.557245, 25.555160, 76.29], [58.557082, 25.555247, 76.24], [58.556960, 25.555328, 76.14], [58.556833, 25.555442, 76.20],
      [58.556669, 25.555624, 76.27], [58.556559, 25.555765, 76.29], [58.556427, 25.555966, 76.33], [58.556367, 25.556066, 76.37],
      [58.556243, 25.556293, 76.47], [58.556142, 25.556511, 76.62], [58.555999, 25.556814, 76.86], [58.555519, 25.557876, 78.12],
      [58.555288, 25.558364, 78.69], [58.555058, 25.558852, 79.14], [58.554431, 25.560164, 79.02], [58.554007, 25.561082, 78.61],
      [58.553724, 25.561791, 78.02], [58.553581, 25.562171, 77.74], [58.553528, 25.562109, 77.87], [58.553439, 25.561976, 78.45],
      [58.553408, 25.561932, 78.61], [58.553294, 25.561755, 79.14], [58.553031, 25.561227, 80.57], [58.552820, 25.560806, 81.73],
      [58.552430, 25.560041, 83.70], [58.552294, 25.559760, 84.21], [58.552238, 25.559628, 84.39], [58.552088, 25.559364, 84.72],
      [58.551996, 25.559214, 84.86], [58.551762, 25.558869, 85.00], [58.550739, 25.557311, 85.10], [58.549972, 25.556152, 85.06],
      [58.548308, 25.553741, 81.96], [58.548189, 25.553556, 81.59], [58.547690, 25.552863, 79.88], [58.547624, 25.552766, 79.76],
      [58.547576, 25.552678, 79.63], [58.547523, 25.552564, 79.53], [58.547471, 25.552450, 79.47], [58.547427, 25.552319, 79.41],
      [58.547388, 25.552189, 79.40], [58.547354, 25.552041, 79.38], [58.547312, 25.551842, 79.47], [58.547279, 25.551591, 79.57],
      [58.547246, 25.551315, 79.77], [58.547123, 25.549617, 81.06], [58.547085, 25.549083, 81.27], [58.547056, 25.548824, 81.32],
      [58.547027, 25.548642, 81.34], [58.546998, 25.548486, 81.33], [58.546865, 25.547896, 81.05], [58.546763, 25.547471, 80.80],
      [58.546704, 25.547159, 80.71], [58.546638, 25.546624, 80.61], [58.546597, 25.546261, 80.48],
    ],
    halfW: 3.1,                 // two-lane country asphalt
    runout: 150,                // on over the level crossing by Olustvere station
    startS: 5,
    finishS: 11560,             // the flying finish: in Jaamaküla, before the level crossing (28 Nov: maps to 11495, 75 m before the real crossing)
    houseCell: 512,             // (28 Nov) 780 buildings from the map data: bigger pieces, each with its near / far copy
    splits: [3900, 7700],
    corridor: 380,
    // PLACED 14 Nov from Ats's two videos, every second of both looked at: 'sateliite rundown' (128 s, Google satellite, north up, the
    // cursor run along the route; the 20 m scale bar is in view, about 0.7 m per pixel of the 512-wide frames) and 'streetview' (252 s,
    // Street View Sept 2023 clicked along the whole route). Each frame was pinned to the route by junctions and bends:
    // Lõhavere tee 327, roundabout 940-985, road 115 turn 1883, Kõidama-Lõhavere tee 2480, track 3334, side road 4375, track 4810,
    // road 231 crossing 6335, Jaska road hairpin 6969, junction 8165, road 231 again 8764, viaduct 9245, road 113 at 9364,
    // Olustvere manor junction 10338, the bend into Jaamaküla 11215-11300, level crossing 11640. Left / right as the car drives.
    surfaces: [[0, 'tarmac']],
    lines: [[20, 1e9]],
    zones: [
      [0, 170, 'Y', 'F'],                          // apartment blocks and lawn left, tall mixed forest right behind the cycle path
      [170, 330, 'V', 'F'], [330, 470, 'Y', 'F'],  // houses behind fences, then the sawmill yard behind its plank fence
      [470, 560, 'f', 'S'], [560, 636, 'f', 'O'],  // the bend: scrub and spruce left, the clipped spruce hedge then willows and field right
      [636, 930, 'P', 'A'],                        // alley to the roundabout: pines left, birches right, fields behind both
      [930, 1150, 'O', 'O'],                       // the roundabout: open grass
      [1150, 1370, 'Y', 'O'], [1370, 1570, 'V', 'O'], [1570, 1650, 'O', 'O'], [1650, 1840, 'O', 'D'], [1840, 1900, 'O', 'O'],
      [1900, 2150, 'O', 'O'], [2150, 2250, 'B', 'O'], [2250, 2430, 'V', 'O'], [2430, 2470, 'O', 'O'],
      [2470, 2570, 'f', 'f'],                      // the bend under trees at the Kõidama-Lõhavere junction
      [2570, 2840, 'V', 'S'], [2840, 3400, 'O', 'O'],
      [3400, 3520, 'V', 'O'], [3520, 3660, 'O', 'O'], [3660, 3800, 'S', 'O'], [3800, 3960, 'O', 'O'],
      [3960, 4400, 'O', 'F'],                      // forest hard on the right, maize left
      [4400, 4520, 'V', 'o'], [4520, 4810, 'O', 'F'], [4810, 4950, 'O', 'O'], [4950, 5020, 'O', 'f'], [5020, 5170, 'O', 'O'],
      [5170, 5260, 'O', 'A'], [5260, 5320, 'O', 'B'], [5320, 5470, 'O', 'O'], [5470, 5630, 'V', 'V'], [5630, 5840, 'O', 'O'],
      [5840, 5940, 'O', 'V'], [5940, 6090, 'O', 'O'],
      [6090, 6340, 'f', 'f'],                      // Reegoldi crossroads: houses in trees both sides
      [6340, 6440, 'Y', 'O'], [6440, 6560, 'V', 'O'], [6560, 6680, 'f', 'f'], [6680, 7160, 'O', 'O'], // down to the Jaska road and the hairpin
      [7160, 7320, 'F', 'f'], [7320, 7410, 'F', 'V'], [7410, 7520, 'F', 'F'], // forest both sides, the cemetery grove right
      [7520, 7660, 'V', 'O'], [7660, 7860, 'f', 'O'], [7860, 7960, 'S', 'O'], [7960, 8160, 'f', 'O'],
      [8160, 8310, 'F', 'O'],
      [8310, 8760, 'F', 'A'],                      // Reegoldi: forest left, houses and gardens behind a row of trees right
      [8760, 8900, 'B', 'O'], [8900, 9120, 'O', 'O'], [9120, 9360, 'B', 'B'], // scrub on the banks up to the railway viaduct
      [9360, 9500, 'O', 'f'], [9500, 9760, 'F', 'f'], [9760, 9950, 'V', 'V'],
      [9950, 10338, 'A', 'A'],                     // Mõisa allee: the old oak and maple alley, village left, field right
      [10338, 10460, 'A', 'A'], [10460, 10640, 'Y', 'Y'], // the manor farm buildings both sides
      [10640, 11065, 'A', 'A'],                    // Jaamaküla tee: the long alley between open fields
      [11065, 11215, 'A', 'F'], [11215, 11300, 'F', 'Y'], [11300, 11600, 'V', 'V'], [11600, 1e9, 'O', 'O'],
    ],
    // the Tallinn-Viljandi railway under the viaduct, running about 12 degrees west of south (points in metres from the bridge)
    river: { s: 9245, exact: true, rail: true, drop: 5, w: 5, span: 60, name: 'Raudtee', via: [[15, -245], [3, -46], [0, 0], [-2, 45], [-8, 149], [-12, 186]] }, // (28 Nov) the line of the ETAK railway; its level from the LiDAR (8 m under the deck)
    railx: 11640,               // (28 Nov) maps onto the real level crossing (ETAK railway): 11570
    crowds: [{ s: 955, side: 1, n: 14 }, { s: 1860, side: -1, n: 12 }, { s: 2900, side: 1, n: 10 }, { s: 3900, side: 1, n: 10 }, { s: 5050, side: 1, n: 10 },
      { s: 6360, side: -1, n: 12 }, { s: 6940, side: 1, n: 14 }, { s: 8000, side: -1, n: 10 }, { s: 9100, side: -1, n: 10 }, { s: 10320, side: -1, n: 14 }, { s: 10900, side: 1, n: 10 }],
    marshals: [330, 1890, 3334, 4815, 6338, 6975, 8170, 9370, 10345],
    // advert boards: the sawmill's board where its yard fence ends, the moose insurance as a warning board in the forest before Reegoldi, the motor
    // works at Olustvere manor near the end
    ads: [[485, 1, 'saeveski'], [8230, 1, 'podrakindlustus'], [10350, -1, 'moisamotor']],
    // (a village point keeps trees 60 m away from it, so each sits where the land is open anyway, not in the forest or an alley)
    villages: [{ s: 610, name: 'Kõidama' }, { s: 6395, name: 'Reegoldi' }, { s: 9880, name: 'Olustvere' }],
  },
  {
    id: 'sauga3', hour: 14.5, light: 'Afternoon', /* (29 Nov) time of day */ short: 'SS3', name: 'Suure-Jaani', title: 'Uru Rally SS3 - Suure-Jaani', place: 'Kõidama - Lõhavere - Suure-Jaani, Viljandimaa', km: 5.37,
    desc: 'Mixed: Kõidama, the Lõhavere gravel lanes, the straight avenue of Lõhavere allee, into Suure-Jaani town past the lake, then gravel round the cemetery and the reservoir',
    // gpx.studio route from Ats (16 Nov), cleaned: 153 -> 140 points. Dropped: a doubled point at the Lõhavere tee turn, a 1 m jog at 1.2 km,
    // a doubled point at the T-junction onto the main road, a 7 m wiggle where the road 57 junction is, a click kink (two points) at the
    // Ringpuiestee turn, a 4.5 m spur out and back at the Tiigilohu turn, four more doubled points. 5.80 km drawn, otherwise as drawn.
    // It starts 17 m west of SS2's start (the same road, the same houses: SS3 s = SS2 s - 17 up to the Lõhavere tee turn).
    // ROUTE CORRECTED 16 Nov evening from his SATELLITE run-through (99 s, the cursor along the road, 50 m scale bar): at Lõhavere the GPX
    // went north round the manor park and down road 115 (SS2's road) to the crossroads; the real stage road goes straight down LÕHAVERE ALLEE
    // (the avenue past the care home, 540 m dead straight to road 57), right onto road 57 for 75 m, left at the crossroads onto road 124.
    // The 29 points of the detour (old 1460-2574) are replaced by points traced off the stitched satellite picture (the allee line fits
    // within 2 m rms); the stage is 378 m shorter, and every note after the crossroads moved back by exactly 378 m. Street View agrees
    // (frames 44-62 are addressed 'Lõhavere allee', 64 on road 57, 65 'Mudiste-Suure-Jaani').
    // (27 Nov, Ats: the same as SS4 - follow the map exactly) THE ROAD AND EVERYTHING AROUND IT NOW COME FROM OPEN MAP DATA (Maa- ja Ruumiamet,
    // fetched in his browser): the route is the ETAK centre line chained along the GPX below (201 points, max 6.2 m from it, mean 0.9 m),
    // the heights are the 1 m LiDAR ground model (67.3-80.4 m), and `geo` (src/geo/sauga3.js) holds the ground beside the road, the land
    // cover, every building, single trees, forest cover, fences, power lines, ponds, lakes and side roads. See NOTES 'Rally step 16'.
    // The notes below are in the OLD distances of the GPX road; `sMap` maps them (they differ by at most ~8 m).
    sMap: [[0, 0], [150, 150], [300, 300], [450, 450], [600, 600], [750, 750], [900, 900], [1050, 1050], [1200, 1200], [1350, 1350], [1500, 1497], [1650, 1647], [1800, 1797], [1950, 1947], [2100, 2097], [2250, 2247], [2400, 2397], [2550, 2547], [2700, 2697], [2850, 2847], [3000, 2997], [3150, 3147], [3300, 3297], [3450, 3447], [3600, 3597], [3750, 3747], [3900, 3897], [4050, 4047], [4200, 4197], [4350, 4347], [4500, 4491], [4650, 4641], [4800, 4791], [4950, 4938], [5100, 5088], [5250, 5238], [5400, 5388], [5502, 5490]],
    geo: GEO_SAUGA3,
    pts: [
      [58.538566, 25.500024, 80.38], [58.538562, 25.499938, 80.31], [58.538551, 25.499783, 80.17], [58.538540, 25.499533, 79.93],
      [58.538534, 25.499327, 79.73], [58.538536, 25.499086, 79.49], [58.538544, 25.498795, 79.23], [58.538580, 25.498401, 78.81],
      [58.538610, 25.498145, 78.62], [58.538645, 25.497897, 78.49], [58.538708, 25.497428, 78.47], [58.538729, 25.497197, 78.55],
      [58.538745, 25.497008, 78.65], [58.538747, 25.496837, 78.70], [58.538749, 25.496682, 78.78], [58.538741, 25.496553, 78.88],
      [58.538717, 25.496277, 78.69], [58.538623, 25.495500, 78.21], [58.538727, 25.495479, 78.19], [58.538785, 25.495482, 78.09],
      [58.540004, 25.496100, 77.55], [58.540155, 25.496176, 77.67], [58.540276, 25.496267, 77.70], [58.540476, 25.496430, 77.90],
      [58.540618, 25.496539, 77.91], [58.541219, 25.497037, 77.62], [58.541402, 25.497122, 77.12], [58.541469, 25.497125, 76.88],
      [58.541532, 25.497110, 76.71], [58.541604, 25.497062, 76.43], [58.542099, 25.496602, 75.38], [58.543000, 25.495636, 76.44],
      [58.543227, 25.495422, 76.57], [58.543317, 25.495340, 76.46], [58.543735, 25.494945, 75.46], [58.544222, 25.494434, 74.37],
      [58.544872, 25.493740, 74.03], [58.544926, 25.493682, 74.06], [58.544967, 25.493632, 74.11], [58.545018, 25.493549, 74.17],
      [58.545068, 25.493465, 74.26], [58.545123, 25.493364, 74.36], [58.545174, 25.493229, 74.47], [58.545234, 25.493060, 74.64],
      [58.545688, 25.491499, 75.70], [58.546238, 25.489770, 74.86], [58.546555, 25.488770, 72.88], [58.546785, 25.487869, 71.85],
      [58.546926, 25.487342, 71.65], [58.546963, 25.487241, 71.59], [58.546963, 25.486880, 72.22], [58.546956, 25.486751, 72.62],
      [58.546948, 25.486665, 72.96], [58.546922, 25.486543, 73.56], [58.546879, 25.486421, 74.20], [58.546822, 25.486290, 74.79],
      [58.546703, 25.486053, 75.46], [58.546598, 25.485808, 76.03], [58.546218, 25.484882, 76.29], [58.545939, 25.484157, 75.14],
      [58.545843, 25.483904, 74.64], [58.545543, 25.483075, 73.05], [58.545430, 25.482770, 72.56], [58.544411, 25.480038, 68.24],
      [58.544010, 25.478991, 67.33], [58.543713, 25.478231, 68.35], [58.544160, 25.477245, 68.02], [58.544107, 25.477182, 67.99],
      [58.543746, 25.476910, 67.50], [58.543047, 25.476425, 67.51], [58.542379, 25.475959, 68.42], [58.541987, 25.475676, 69.33],
      [58.541675, 25.475431, 70.13], [58.541484, 25.475260, 70.72], [58.541369, 25.475135, 71.05], [58.541205, 25.474948, 71.52],
      [58.541139, 25.474876, 71.74], [58.540860, 25.474529, 72.62], [58.540214, 25.473652, 73.96], [58.540024, 25.473369, 74.22],
      [58.539469, 25.472487, 74.82], [58.538914, 25.471545, 75.20], [58.538434, 25.470743, 75.55], [58.538323, 25.470558, 75.45],
      [58.538112, 25.470180, 75.37], [58.537913, 25.469906, 75.31], [58.537780, 25.469789, 75.29], [58.537583, 25.469720, 75.15],
      [58.537349, 25.469736, 74.75], [58.537224, 25.469722, 74.49], [58.536938, 25.469616, 74.05], [58.536714, 25.469503, 73.68],
      [58.536541, 25.469385, 73.40], [58.536465, 25.469304, 73.24], [58.536355, 25.469179, 73.03], [58.536248, 25.469046, 72.84],
      [58.536107, 25.468860, 72.64], [58.536005, 25.468692, 72.42], [58.535957, 25.468596, 72.36], [58.535900, 25.468456, 72.29],
      [58.535813, 25.468212, 72.26], [58.535770, 25.468064, 72.28], [58.535740, 25.467934, 72.29], [58.535710, 25.467796, 72.36],
      [58.535622, 25.467259, 72.57], [58.535580, 25.467043, 72.41], [58.535550, 25.466896, 72.23], [58.535498, 25.466722, 72.00],
      [58.535454, 25.466608, 71.84], [58.535402, 25.466495, 71.63], [58.535305, 25.466327, 71.25], [58.535133, 25.466097, 70.66],
      [58.535084, 25.466009, 70.47], [58.535023, 25.465878, 70.21], [58.534979, 25.465781, 70.00], [58.534922, 25.465633, 69.74],
      [58.534705, 25.464980, 68.64], [58.534670, 25.464893, 68.52], [58.534622, 25.464762, 68.31], [58.534583, 25.464674, 68.13],
      [58.534539, 25.464612, 67.99], [58.534486, 25.464542, 67.84], [58.534437, 25.464497, 67.75], [58.534383, 25.464460, 67.68],
      [58.534334, 25.464441, 67.63], [58.534289, 25.464430, 67.59], [58.534200, 25.464427, 67.57], [58.534128, 25.464441, 67.56],
      [58.533880, 25.464499, 67.84], [58.533682, 25.464542, 68.09], [58.533372, 25.464555, 68.55], [58.532887, 25.464535, 69.23],
      [58.532403, 25.464489, 69.92], [58.532254, 25.464508, 70.16], [58.532223, 25.464507, 70.21], [58.532011, 25.464567, 70.69],
      [58.531908, 25.464614, 71.05], [58.531844, 25.464646, 71.31], [58.531772, 25.464686, 71.58], [58.531342, 25.464986, 73.32],
      [58.531211, 25.465074, 73.84], [58.531012, 25.465204, 74.66], [58.530858, 25.465283, 75.29], [58.530811, 25.465453, 75.90],
      [58.530738, 25.465621, 76.74], [58.530430, 25.466167, 78.30], [58.530041, 25.466889, 77.83], [58.529930, 25.467116, 77.61],
      [58.529751, 25.467512, 76.90], [58.529682, 25.467646, 76.46], [58.529726, 25.467734, 76.40], [58.529906, 25.468093, 75.65],
      [58.530068, 25.468444, 75.63], [58.530186, 25.468698, 75.32], [58.531149, 25.470824, 71.02], [58.531276, 25.471104, 70.19],
      [58.531302, 25.471191, 70.10], [58.531315, 25.471260, 70.04], [58.531314, 25.471355, 70.00], [58.531295, 25.471483, 69.99],
      [58.530846, 25.472992, 71.22], [58.530720, 25.473451, 71.37], [58.530691, 25.473570, 71.41], [58.530681, 25.473655, 71.44],
      [58.530680, 25.473758, 71.45], [58.530688, 25.473836, 71.43], [58.530755, 25.474259, 71.58], [58.530783, 25.474595, 72.08],
      [58.530803, 25.474768, 72.48], [58.530833, 25.474958, 73.29], [58.530884, 25.475149, 74.35], [58.530919, 25.475253, 74.85],
      [58.531041, 25.475533, 75.36], [58.531085, 25.475638, 75.44], [58.531115, 25.475760, 75.48], [58.531136, 25.475863, 75.54],
      [58.531145, 25.475933, 75.60], [58.531155, 25.476165, 75.77], [58.531157, 25.476800, 76.46], [58.531178, 25.476921, 76.63],
      [58.531221, 25.477103, 76.87], [58.531375, 25.476964, 76.55], [58.531716, 25.476652, 76.05], [58.532329, 25.476051, 76.30],
      [58.532855, 25.475541, 75.30], [58.533205, 25.475212, 74.24], [58.533418, 25.475006, 73.50], [58.534063, 25.474398, 72.55],
      [58.534195, 25.474283, 72.60], [58.534249, 25.474234, 72.59], [58.534285, 25.474193, 72.60], [58.534321, 25.474177, 72.58],
      [58.534398, 25.474155, 72.65], [58.534569, 25.474162, 72.91], [58.534954, 25.474221, 74.10], [58.534960, 25.474101, 74.19],
      [58.534970, 25.474007, 74.35], [58.534989, 25.473888, 74.56], [58.535151, 25.473122, 75.53], [58.535378, 25.472092, 74.91],
      [58.535454, 25.471742, 74.68],
    ],
    halfW: 2.8,                 // narrow lanes and town streets
    runout: 80,                 // on along Ilmatari tn past the finish (the road ends there; it does not come within 100 m of the town road)
    startS: 5,
    finishS: 5372,              // the flying finish: on Ilmatari tn, 100 m after the last left turn (5750 before the allee correction)
    splits: [1950, 3772],       // on Lõhavere allee before road 57; at the end of the town, before the gravel
    corridor: 380,
    houseCell: 512,             // buildings are batched in 512 m pieces, not 256 (Suure-Jaani fills a kilometre of road: 5 draw calls per piece in view)
    // (16 Nov evening: buildings, zones and ponds from the allee to the end, the Kõidama blocks and the farms RE-MEASURED off the stitched
    // satellite run-through, see NOTES 'Rally step 9'; the list of pinned places below is the first, Street View pass, in the old distances)
    // PLACED 16 Nov from Ats's Street View video (161 s; Sept 2023 on the asphalt roads in Kõidama and on the main road, July 2023 in
    // Suure-Jaani, June 2011 on the lanes). EVERY second looked at (1 frame a second, in sheets). The satellite video did NOT arrive, so
    // there was no scale bar: distances from the road are estimates from the Street View pictures (+-10-20 m), and positions along the road
    // come from pinning each frame to the GPX by its turns and junctions and spreading evenly between them:
    // Lõhavere tee turn 267, left bend at the oaks 600, left bend in the fields 1050, into the park 1470, T-junction onto the main road 1884,
    // road 57 junction 2574, the square in Suure-Jaani 3420, the right bend in the old centre 3640, J. Kölleri tn 3930, Ringpuiestee 4344,
    // Tiigilohu tn 4533, Kalda 4812, the bend by the water 4974, Nuutre tee 5187, Lai tn 5577, Ilmatari tn 5646. Left / right as the car drives.
    surfaces: [[0, 'tarmac'], [480, 'gravel'], [1620, 'tarmac'], [3966, 'gravel'], [5102, 'tarmac']], // old thin asphalt up Lõhavere tee past the flats, gravel lanes to the main road; town asphalt; gravel lanes; asphalt in the last streets
    lines: [[20, 262], [2112, 3960]], // centre dashes + edge lines on the Olustvere road, the main road and through the town (none on the lanes and back streets)
    zones: [
      [0, 153, 'Y', 'F'],                          // (SS2's start) apartment blocks and lawn left, tall mixed forest right behind the cycle path
      [153, 262, 'V', 'f'],                        // houses behind the dark fence left, the sawmill's log stacks ahead left; trees right
      [262, 330, 'f', 'f'],                        // Lõhavere tee: old narrow asphalt under overhanging trees
      [330, 400, 'V', 'B'], [400, 520, 'V', 'V'],  // gardens, the white flats left, the red wooden house right, hedges both sides
      [520, 575, 'O', 'V'],                        // houses right behind trees, field left
      [575, 640, 'O', 'A'],                        // the left bend: big oaks and a woodpile right
      [640, 860, 'O', 'A'],                        // a row of leafy trees along the right, field left
      [860, 1240, 'O', 'O'],                       // wide open fields both sides (track crossing at 1200)
      [1240, 1330, 'O', 'O'],                      // Kõidama-Lõhavere tee: fields both sides, farms far off (satellite)
      [1330, 1440, 'f', 'O'],                      // the young plantation left, field right
      [1440, 1470, 'f', 'f'],                      // into the trees: Lõhavere oja's wood right
      // Lõhavere allee (satellite, 16 Nov evening): the bend at the park corner, then 540 m straight to road 57
      [1470, 1560, 'D', 'D'],                      // the park corner: tall leafy trees both sides
      [1560, 1700, 'D', 'Y'],                      // the care home on the right (lawns, the long red-roofed block), park trees left
      [1700, 1790, 'D', 'Y'],                      // the second long red-roofed building right by the road, the park and the oja's channel left
      [1790, 2110, 'A', 'A'],                      // the avenue: a row of big trees on both sides, the ploughed field behind on the left, the oja's tree belt right
      [2110, 2196, 'f', 'B'],                      // road 57 to the crossroads: the conifer plantation left, scrub right
      [2196, 2262, 'f', 'B'], [2262, 2322, 'f', 'V'], // Viljandi-Suure-Jaani road: bushes and trees, the first house right
      // Suure-Jaani: Tallinna tn, houses both sides
      // (16 Nov evening: re-drawn from the satellite run-through)
      [2322, 2900, 'V', 'V'],                      // Tallinna tn: houses in gardens both sides
      [2900, 3050, 'V', 'Y'],                      // the parish office and the school with its yards on the right, grey blocks left
      [3050, 3260, 'V', 'V'],                      // the 116 junction: houses both sides
      [3260, 3300, 'Y', 'Y'],                      // the square (Keskväljak)
      [3300, 3460, 'O', 'Y'],                      // the lake on the left (its near shore about 20 m off), the health centre's yard right
      [3460, 3966, 'V', 'V'],                      // the old centre and J. Kölleri tn: houses right by the road, the church manor beyond on the left
      [3966, 4155, 'V', 'V'],                      // Ringpuiestee: gardens and houses both sides
      [4155, 4430, 'D', 'B'],                      // Tiigilohu tn: the old cemetery's big trees left (stone wall), meadow and young trees right
      [4430, 4600, 'O', 'F'],                      // Kalda: the reservoir right at the bank on the left, spruce forest right
      [4600, 4720, 'Y', 'O'],                      // the bend: a farmyard inside it on the left, the lower lake on the right
      [4720, 4790, 'O', 'O'],                      // fields to the Nuutre tee junction
      [4790, 5000, 'F', 'O'],                      // Nuutre tee: forest left, field right (Järvelohu farm across it)
      [5000, 5150, 'B', 'Y'],                      // scrub and tracks left, the gardens of Roheline / Sõpruse tn right
      [5150, 5250, 'D', 'V'],                      // Lai tn: the park's trees left, houses right
      [5250, 1e9, 'Y', 'V'],                       // Ilmatari tn: the culture house and the park left, houses right
    ],
    spire: { s: 3449, side: 1, off: 186, h: 34 }, // Suure-Jaani church (27 Nov: where ETAK has the tower, 186 m left; it was 175): the white west tower and the dark spire (the nave is a building below)
    chimney: { s: 1557, side: -1, off: 53, h: 26 }, // (27 Nov) the only chimney in ETAK: the boiler house behind the Lõhavere care home, 53 m right (it was at 5042, guessed off Street View; ETAK has none there)
    crowds: [{ s: 258, side: 1, n: 12 }, { s: 610, side: -1, n: 10 }, { s: 1060, side: -1, n: 10 }, { s: 1450, side: 1, n: 10 }, { s: 2085, side: 1, n: 14 },
      { s: 2212, side: -1, n: 10 }, { s: 2732, side: -1, n: 14 }, { s: 3042, side: 1, n: 16 }, { s: 3557, side: -1, n: 12 }, { s: 3972, side: -1, n: 10 },
      { s: 4142, side: -1, n: 10 }, { s: 4437, side: 1, n: 10 }, { s: 4797, side: -1, n: 12 }, { s: 5262, side: -1, n: 10 }],
    marshals: [262, 1500, 2115, 2196, 2732, 3547, 3966, 4155, 4434, 4809, 5268],
    // advert boards: the sawmill at the start (the log stacks), gravel on the gravel, the security firm near Lõhavere (the hillfort),
    // the exhaust shop in Suure-Jaani by the lake
    ads: [[205, 1, 'saeveski'], [1000, -1, 'uuskruus'], [1260, 1, 'lembitu'], [3345, 1, 'summuti']],
    villages: [{ s: 100, name: 'Kõidama', noClear: true }, { s: 1650, name: 'Lõhavere', noClear: true }, { s: 3042, name: 'Suure-Jaani', noClear: true }],
  },
  {
    id: 'sauga4', hour: 17.2, lamps: true, light: 'Sunset · headlights on', /* (29 Nov) time of day */ short: 'SS4', name: 'Vastemõisa', title: 'Uru Rally SS4 - Vastemõisa', place: 'Suure-Jaani - Kobruvere - Vastemõisa, Viljandimaa', km: 11.10,
    desc: 'Fast tarmac: from Suure-Jaani church on the gravel lanes round the old cemetery, a hairpin onto the Viljandi road, then 10 km of quick two-lane asphalt through fields and forest, over the Lemmjõgi at Kobruvere, to Vastemõisa',
    // (27 Nov, Ats: "follow the Street View, the satellite and the incline numbers perfectly; houses, forests, single trees exactly where
    // they are, and the houses behind the first row too") THE ROAD AND EVERYTHING AROUND IT NOW COME FROM OPEN MAP DATA (Maa- ja Ruumiamet,
    // fetched in his browser): the route is the ETAK road centre line chained along his GPX (323 points, max 5.7 m from the GPX, mean 0.8 m:
    // Järve tn, Liiva tn, Kingu tn, Tiigilohu tee, Ringpuiestee, then the Viljandi - Suure-Jaani tee), the heights are the 1 m LiDAR ground
    // model along it (68.1-88.9 m; steepest 7 % at the hairpin), and `geo` (src/geo/sauga4.js) holds the ground beside the road, the land
    // cover, every building, single trees, forest cover, fences, power lines, ponds, lakes and side roads. See NOTES 'Rally step 15'.
    // The notes below (zones, crowds, marshals, splits, surfaces, the bridge ...) are in the OLD distances of the GPX road; `sMap` turns
    // them into distances along this road (they differ by at most ~10 m). Old GPX: 186 points from gpx.studio, 25 Nov.
    sMap: [[0, 0], [150, 141], [300, 297], [450, 444], [600, 597], [750, 747], [900, 903], [1050, 1053], [1200, 1203], [1350, 1353], [1500, 1503], [1650, 1653], [1800, 1803], [1950, 1953], [2100, 2100], [2250, 2250], [2400, 2400], [2550, 2550], [2700, 2700], [2850, 2850], [3000, 3000], [3150, 3150], [3300, 3300], [3450, 3450], [3600, 3600], [3750, 3750], [3900, 3900], [4050, 4050], [4200, 4200], [4350, 4350], [4500, 4500], [4650, 4650], [4800, 4800], [4950, 4950], [5100, 5100], [5250, 5250], [5400, 5400], [5550, 5550], [5700, 5700], [5850, 5850], [6000, 6000], [6150, 6150], [6300, 6300], [6450, 6450], [6600, 6600], [6750, 6750], [6900, 6900], [7050, 7050], [7200, 7200], [7350, 7350], [7500, 7500], [7650, 7650], [7800, 7800], [7950, 7950], [8100, 8100], [8250, 8250], [8400, 8400], [8550, 8550], [8700, 8700], [8850, 8850], [9000, 9000], [9150, 9150], [9300, 9300], [9450, 9450], [9600, 9600], [9750, 9750], [9900, 9900], [10050, 10050], [10200, 10200], [10350, 10350], [10500, 10500], [10650, 10650], [10800, 10800], [10950, 10950], [11100, 11097], [11250, 11247], [11349, 11346]],
    geo: GEO_SAUGA4,
    houseCell: 512,             // ~730 buildings: batched in 512 m pieces (5 draw calls per piece in view)
    pts: [
      [58.533708, 25.467368, 73.39], [58.533644, 25.467451, 73.68], [58.533549, 25.467568, 74.13], [58.533062, 25.467753, 75.80],
      [58.533021, 25.467769, 75.93], [58.532462, 25.467994, 77.99], [58.532376, 25.468008, 78.26], [58.532300, 25.466391, 75.48],
      [58.532297, 25.466253, 75.07], [58.532088, 25.466459, 76.06], [58.531771, 25.466781, 77.47], [58.531557, 25.467004, 78.47],
      [58.531512, 25.467027, 78.63], [58.531093, 25.467113, 79.53], [58.530706, 25.467183, 79.94], [58.530674, 25.467233, 79.96],
      [58.530068, 25.468444, 75.63], [58.529906, 25.468093, 75.65], [58.529726, 25.467734, 76.39], [58.529682, 25.467646, 76.46],
      [58.529751, 25.467512, 76.89], [58.529930, 25.467116, 77.60], [58.530041, 25.466889, 77.83], [58.530430, 25.466167, 78.30],
      [58.530738, 25.465621, 76.74], [58.530811, 25.465453, 75.90], [58.530858, 25.465283, 75.29], [58.530687, 25.465336, 75.91],
      [58.530083, 25.465500, 76.60], [58.529998, 25.465522, 76.51], [58.529836, 25.465549, 76.27], [58.529593, 25.465565, 75.89],
      [58.529063, 25.465560, 75.07], [58.528839, 25.465559, 74.71], [58.527856, 25.465552, 75.01], [58.527546, 25.465540, 75.73],
      [58.527322, 25.465504, 76.23], [58.527201, 25.465474, 76.53], [58.526548, 25.465283, 78.09], [58.526145, 25.465181, 79.03],
      [58.525692, 25.465102, 79.98], [58.525333, 25.465061, 80.31], [58.524521, 25.465010, 79.62], [58.524239, 25.464972, 78.87],
      [58.524091, 25.464940, 78.48], [58.523675, 25.464811, 77.45], [58.523021, 25.464629, 75.79], [58.522891, 25.464598, 75.46],
      [58.522779, 25.464576, 75.21], [58.522689, 25.464581, 74.99], [58.522622, 25.464578, 74.86], [58.522456, 25.464606, 74.61],
      [58.522366, 25.464636, 74.55], [58.522284, 25.464676, 74.48], [58.522207, 25.464716, 74.41], [58.522149, 25.464765, 74.36],
      [58.521749, 25.465126, 74.45], [58.521686, 25.465183, 74.51], [58.521486, 25.465338, 74.80], [58.521233, 25.465516, 75.27],
      [58.520916, 25.465709, 75.69], [58.520785, 25.465781, 75.78], [58.520496, 25.465923, 76.08], [58.520420, 25.465954, 76.16],
      [58.520221, 25.466023, 76.37], [58.520104, 25.466053, 76.55], [58.519893, 25.466095, 76.94], [58.519834, 25.466101, 77.05],
      [58.519569, 25.466125, 77.73], [58.519448, 25.466120, 77.99], [58.519166, 25.466065, 78.63], [58.518888, 25.466002, 79.27],
      [58.518593, 25.465921, 79.75], [58.518208, 25.465785, 79.85], [58.516550, 25.465063, 78.71], [58.516327, 25.464959, 78.63],
      [58.516220, 25.464903, 78.49], [58.516117, 25.464848, 78.33], [58.515934, 25.464746, 77.95], [58.515609, 25.464526, 77.74],
      [58.515511, 25.464445, 77.69], [58.515284, 25.464281, 77.73], [58.515110, 25.464171, 77.71], [58.514820, 25.463995, 77.72],
      [58.514646, 25.463911, 77.79], [58.514548, 25.463864, 77.87], [58.514423, 25.463816, 78.00], [58.514239, 25.463765, 78.12],
      [58.513671, 25.463630, 79.19], [58.513501, 25.463563, 79.32], [58.513282, 25.463459, 79.21], [58.513005, 25.463293, 79.12],
      [58.512675, 25.463091, 79.00], [58.512037, 25.462747, 78.61], [58.511734, 25.462571, 78.45], [58.511538, 25.462434, 78.33],
      [58.511426, 25.462361, 78.22], [58.510918, 25.462014, 77.97], [58.510740, 25.461895, 78.00], [58.510611, 25.461829, 78.05],
      [58.509883, 25.461464, 78.52], [58.509628, 25.461359, 78.47], [58.509141, 25.461133, 78.32], [58.508561, 25.460851, 78.41],
      [58.508472, 25.460813, 78.46], [58.508043, 25.460581, 78.75], [58.507807, 25.460434, 78.72], [58.507646, 25.460324, 78.59],
      [58.507255, 25.460033, 78.06], [58.506859, 25.459691, 77.55], [58.506605, 25.459466, 77.31], [58.505789, 25.458651, 76.48],
      [58.505322, 25.458177, 76.19], [58.504120, 25.456926, 75.61], [58.503006, 25.455799, 74.66], [58.502615, 25.455397, 74.25],
      [58.502367, 25.455112, 74.04], [58.501880, 25.454474, 73.51], [58.501606, 25.454111, 73.12], [58.501376, 25.453818, 72.83],
      [58.501105, 25.453507, 72.38], [58.500875, 25.453266, 71.97], [58.500559, 25.452978, 71.46], [58.500341, 25.452798, 71.11],
      [58.499873, 25.452470, 70.61], [58.499534, 25.452258, 70.04], [58.499271, 25.452110, 69.59], [58.499124, 25.452035, 69.45],
      [58.498990, 25.451987, 69.38], [58.498865, 25.451939, 69.39], [58.498717, 25.451907, 69.40], [58.498609, 25.451894, 69.39],
      [58.498456, 25.451896, 69.32], [58.498321, 25.451916, 69.14], [58.498200, 25.451954, 68.92], [58.498105, 25.451993, 68.73],
      [58.497825, 25.452145, 68.37], [58.497336, 25.452468, 69.27], [58.497201, 25.452539, 69.70], [58.497047, 25.452601, 70.08],
      [58.497011, 25.452608, 70.14], [58.496939, 25.452631, 70.25], [58.496867, 25.452637, 70.35], [58.496782, 25.452642, 70.42],
      [58.496683, 25.452638, 70.52], [58.496536, 25.452580, 70.64], [58.496313, 25.452459, 70.68], [58.496192, 25.452369, 70.66],
      [58.496015, 25.452216, 70.65], [58.495543, 25.451810, 70.54], [58.495063, 25.451404, 70.37], [58.493706, 25.450276, 69.21],
      [58.493328, 25.449960, 69.24], [58.492923, 25.449635, 69.50], [58.492718, 25.449472, 69.59], [58.492518, 25.449335, 69.63],
      [58.492210, 25.449142, 69.73], [58.491987, 25.449022, 69.80], [58.491461, 25.448734, 69.90], [58.491349, 25.448669, 70.00],
      [58.491153, 25.448550, 70.29], [58.490935, 25.448395, 70.53], [58.490329, 25.447933, 70.73], [58.489808, 25.447525, 70.58],
      [58.489279, 25.447092, 70.56], [58.489083, 25.446930, 70.53], [58.488972, 25.446831, 70.47], [58.488830, 25.446696, 70.31],
      [58.488612, 25.446464, 70.02], [58.488493, 25.446322, 69.81], [58.487926, 25.445647, 68.51], [58.487788, 25.445504, 68.19],
      [58.487633, 25.445343, 68.11], [58.487464, 25.445199, 68.31], [58.487183, 25.444999, 68.93], [58.486969, 25.444887, 69.50],
      [58.486862, 25.444840, 69.79], [58.486683, 25.444790, 70.19], [58.486544, 25.444767, 70.53], [58.486436, 25.444745, 70.73],
      [58.486234, 25.444737, 71.04], [58.485915, 25.444733, 71.49], [58.485561, 25.444744, 71.90], [58.485345, 25.444743, 72.08],
      [58.485013, 25.444730, 72.32], [58.483878, 25.444606, 72.79], [58.483542, 25.444592, 73.02], [58.483420, 25.444604, 73.05],
      [58.483258, 25.444632, 73.06], [58.483056, 25.444675, 73.06], [58.482862, 25.444736, 72.91], [58.482564, 25.444878, 72.46],
      [58.482483, 25.444926, 72.37], [58.482329, 25.445022, 72.21], [58.482216, 25.445103, 72.10], [58.481966, 25.445325, 71.91],
      [58.481867, 25.445415, 71.85], [58.481531, 25.445744, 71.64], [58.481449, 25.445818, 71.61], [58.481376, 25.445875, 71.55],
      [58.481295, 25.445923, 71.50], [58.481155, 25.445986, 71.47], [58.480993, 25.446030, 71.61], [58.480845, 25.446050, 71.84],
      [58.480656, 25.446017, 72.18], [58.480504, 25.445967, 72.60], [58.480384, 25.445920, 72.89], [58.480107, 25.445780, 73.42],
      [58.479893, 25.445651, 73.67], [58.478702, 25.444942, 73.93], [58.478492, 25.444822, 73.83], [58.478282, 25.444702, 73.82],
      [58.477961, 25.444577, 73.82], [58.477643, 25.444478, 73.74], [58.477428, 25.444435, 73.62], [58.477119, 25.444354, 73.55],
      [58.476797, 25.444263, 73.41], [58.476568, 25.444185, 73.24], [58.476331, 25.444098, 72.85], [58.476081, 25.444020, 72.14],
      [58.475781, 25.443939, 70.91], [58.475127, 25.443766, 70.53], [58.474863, 25.443712, 71.16], [58.474558, 25.443666, 71.68],
      [58.474320, 25.443664, 71.56], [58.474123, 25.443673, 71.30], [58.474006, 25.443694, 71.05], [58.473898, 25.443716, 70.83],
      [58.473704, 25.443776, 70.40], [58.473578, 25.443831, 70.11], [58.473451, 25.443903, 69.91], [58.473283, 25.444025, 69.86],
      [58.473175, 25.444106, 69.90], [58.473079, 25.444196, 69.99], [58.472939, 25.444336, 70.20], [58.472748, 25.444551, 70.50],
      [58.472561, 25.444783, 71.05], [58.472365, 25.445033, 71.71], [58.471896, 25.445605, 74.01], [58.471564, 25.445994, 76.05],
      [58.471359, 25.446217, 77.30], [58.471273, 25.446308, 77.80], [58.471119, 25.446455, 78.64], [58.470915, 25.446636, 79.55],
      [58.470466, 25.447011, 79.86], [58.469645, 25.447715, 80.37], [58.468557, 25.448664, 83.49], [58.468330, 25.448852, 84.42],
      [58.468153, 25.448990, 85.08], [58.467977, 25.449103, 85.73], [58.467742, 25.449196, 86.59], [58.467603, 25.449233, 87.07],
      [58.467535, 25.449247, 87.24], [58.467342, 25.449265, 87.50], [58.467198, 25.449268, 87.43], [58.467104, 25.449264, 87.30],
      [58.466996, 25.449251, 87.08], [58.466884, 25.449229, 86.75], [58.466782, 25.449191, 86.30], [58.466571, 25.449113, 85.27],
      [58.466495, 25.449085, 84.91], [58.466313, 25.448983, 83.95], [58.466032, 25.448808, 82.64], [58.465461, 25.448442, 80.83],
      [58.465381, 25.448387, 80.59], [58.463740, 25.447360, 80.48], [58.463227, 25.447048, 83.72], [58.462848, 25.446809, 86.54],
      [58.462661, 25.446690, 87.39], [58.462246, 25.446459, 87.87], [58.461657, 25.446143, 88.65], [58.461362, 25.445985, 88.91],
      [58.461068, 25.445785, 88.89], [58.460868, 25.445614, 88.80], [58.459340, 25.444103, 88.50], [58.458919, 25.443666, 88.26],
      [58.457996, 25.442668, 88.17], [58.457819, 25.442481, 88.19], [58.457681, 25.442347, 88.22], [58.457490, 25.442185, 88.23],
      [58.457316, 25.442049, 88.27], [58.457089, 25.441911, 88.28], [58.457004, 25.441865, 88.26], [58.456758, 25.441761, 88.33],
      [58.455945, 25.441402, 88.12], [58.455440, 25.441210, 87.78], [58.455243, 25.441142, 87.65], [58.455032, 25.441082, 87.82],
      [58.454786, 25.441029, 88.18], [58.454593, 25.440995, 88.52], [58.454459, 25.440981, 88.57], [58.454226, 25.440963, 88.37],
      [58.453956, 25.440952, 88.25], [58.453880, 25.440949, 88.29], [58.453602, 25.440955, 87.98], [58.453417, 25.440956, 87.51],
      [58.452905, 25.440995, 86.61], [58.451112, 25.441144, 85.74], [58.448748, 25.441321, 84.54], [58.448308, 25.441346, 84.44],
      [58.447440, 25.441413, 84.48], [58.447049, 25.441440, 84.62], [58.446771, 25.441463, 84.70], [58.446411, 25.441499, 84.98],
      [58.446101, 25.441555, 85.01], [58.445668, 25.441649, 85.10], [58.445457, 25.441717, 85.21], [58.445339, 25.441764, 85.22],
      [58.445159, 25.441833, 85.28], [58.445051, 25.441889, 85.28], [58.444915, 25.441960, 85.35], [58.444771, 25.442040, 85.35],
      [58.444508, 25.442201, 85.45], [58.444331, 25.442347, 85.48], [58.444141, 25.442519, 85.52], [58.443891, 25.442749, 85.59],
      [58.443714, 25.442930, 85.66], [58.443465, 25.443177, 85.62], [58.442919, 25.443728, 85.57], [58.442674, 25.444001, 85.48],
      [58.442251, 25.444472, 85.25], [58.441892, 25.444885, 85.03], [58.441660, 25.445150, 84.99],
    ],
    halfW: 3.0,                 // the Viljandi road is a two-lane road (6 m); the lanes round the cemetery are narrower in reality
    runout: 100,                // on along the Viljandi road past Vastemõisa after the finish
    startS: 5,
    finishS: 11100,             // the flying finish in Vastemõisa, at the Valessaare tee junction (the farm complex left, the culture house right)
    splits: [3800, 7500],       // in the big fields before the road 126 crossroads; in the forest before the Kalmetu junction
    corridor: 380,
    // PLACED 25 Nov from Ats's two videos, see NOTES 'Rally step 13'. SATELLITE run-through (83 s, 640x324, north up, no scale bar in view):
    // 1155 distinct frames stitched (ORB, pure translation) into one picture, the GPX fitted onto its road pixels: 0.648 m per pixel, plus a
    // slowly varying offset along the road (0-50 px, the stitching drift); the game road lies within 2 m of the satellite road everywhere
    // (median of the road pixels across it, every 100 m). Buildings, ponds, the river, field and forest edges read off 24 sections drawn over
    // it (about +-3-5 m in the open, worse under trees). STREET VIEW (151 s; June 2011 on the town lanes, July 2023 on the main road), one frame
    // a second, all looked at: what stands where, colours, surfaces, the walls, the ditches, the bridge rails. Frames pinned by their junctions:
    // Liiva tn 17 s = 200, Kingu tn 20 s = 270, Tiigilohu 31 s = 520, Ringpuiestee 32 s = 590, J. Kõleri tn 37 s = 850, Kobruvere junction
    // 112 s = 7880, the Lemmjõgi bridge 121 s = 8595, Määramäe tee 146 s = 10900 (about 93 m a second on the main road). Left / right as driven.
    surfaces: [[0, 'gravel'], [800, 'tarmac']], // Järve, Liiva, Kingu, Tiigilohu, Ringpuiestee: gravel lanes; J. Kõleri tn and the Viljandi road: asphalt
    lines: [[815, 1e9]],        // centre dashes + edge lines on the main road from the hairpin to the end (Street View)
    zones: [
      [0, 200, 'D', 'V'],                          // Järve tn: the churchyard and the old cemetery's big trees left (stone wall), the park with the Lembitu monument right
      [200, 270, 'D', 'V'],                        // Liiva tn: the cemetery (its red brick gate) left, gardens right
      [270, 520, 'D', 'V'],                        // Kingu tn: the cemetery wall and its trees left, houses in gardens right
      [520, 590, 'B', 'V'],                        // Tiigilohu tn: the meadow left, the triangle's lawn and house right
      [590, 800, 'V', 'V'],                        // Ringpuiestee: houses both sides
      [800, 1720, 'V', 'V'],                       // J. Kõleri tn / the Viljandi road through Suure-Jaani: houses both sides, the yard and halls of the shop right
      [1720, 1800, 'V', 'B'],                      // the last houses left, the Lüüduvere oja valley right
      [1800, 1880, 'B', 'B'], [1880, 1990, 'O', 'B'], // scrub, then the ploughed field left
      [1990, 2070, 'O', 'V'],                      // the farm right (red house, long shed)
      [2070, 2120, 'O', 'O'], [2120, 2330, 'B', 'O'], // trees and scrub left, the field right
      [2330, 2780, 'O', 'O'],                      // wide fields (road 125 joins right at 2470, Jaanisoo tee left at 2760)
      [2780, 3080, 'V', 'O'],                      // the farmstead in its trees left; the big farm far across the field right
      [3080, 3380, 'O', 'O'], [3380, 3480, 'O', 'V'], // the farm with the tree belt right
      [3480, 3540, 'O', 'O'], [3540, 3640, 'B', 'O'], // a clear-cut left
      [3640, 4520, 'O', 'O'],                      // ploughed fields both sides (the clear-cut and the forest far left); the road 126 crossroads at 4120
      [4520, 4560, 'O', 'F'], [4560, 4720, 'V', 'F'], // the S-bend: forest right up to the road, the farm with the ponds left
      [4720, 5360, 'O', 'O'],                      // open fields (Mardimäe tee right at 5150)
      [5360, 5750, 'O', 'F'], [5750, 5900, 'f', 'F'], // forest right, the field then a young plantation left
      [5900, 6060, 'O', 'F'], [6060, 6380, 'F', 'F'], // a dry meadow left, then forest both sides (spruce)
      [6380, 6560, 'f', 'F'], [6560, 6600, 'F', 'F'],
      [6600, 6860, 'F', 'B'],                      // the open meadow with a few trees right
      [6860, 7040, 'F', 'O'], [7040, 7180, 'F', 'V'], // the field, then the farm right (red house, the long white shed)
      [7180, 7400, 'F', 'f'], [7400, 7600, 'F', 'B'], // Kalmetu tee right at 7400, a clear-cut right
      [7600, 7840, 'O', 'B'], [7840, 7880, 'D', 'f'], // the field left, the tree belt at the Kobruvere junction (road 127, left)
      [7880, 8380, 'O', 'O'],                      // pastures and fields
      [8380, 8480, 'O', 'F'],                      // the Kadakamäe wood right before the crossroads
      [8480, 8640, 'B', 'B'],                      // the Lemmjõgi: willows, the mill pond right
      [8640, 8720, 'V', 'B'], [8720, 8840, 'B', 'V'], // Kobruvere: houses right (the green-white house by the road)
      [8840, 8890, 'D', 'V'], [8890, 9330, 'O', 'O'],
      [9330, 9400, 'f', 'O'], [9400, 9620, 'V', 'V'], // farms both sides
      [9620, 9720, 'O', 'V'], [9720, 9880, 'V', 'V'], // the road 123 / Maeotsa tee crossroads, Kungla farm
      [9880, 10410, 'A', 'A'],                     // a row of leafy trees both sides (Street View 135-139 s)
      [10410, 10620, 'B', 'O'], [10620, 10780, 'O', 'V'], // the meadow with trees left; the timber yard and the halls right
      [10780, 10900, 'O', 'O'], [10900, 11000, 'O', 'V'],
      [11000, 1e9, 'V', 'V'],                      // Vastemõisa: the farm complex left, the shop and the culture house right
    ],
    river: { s: 8595, exact: true, w: 8, name: 'Lemmjõgi', via: [[-155, -40], [-138, -36], [-90, -44], [-47, -31], [-12, -7], [0, 0], [31, -13], [70, -17], [121, -9], [186, -6], [216, 9]] },
    spire: { s: 15, side: 1, off: 31, h: 34 },   // Suure-Jaani church right at the start: the west tower and spire (the nave is a building below)
    crowds: [{ s: 40, side: -1, n: 14 }, { s: 205, side: -1, n: 12 }, { s: 530, side: 1, n: 12 }, { s: 845, side: 1, n: 14 }, { s: 1730, side: -1, n: 12 },
      { s: 2470, side: 1, n: 12 }, { s: 4125, side: -1, n: 14 }, { s: 4740, side: 1, n: 12 }, { s: 7410, side: -1, n: 12 }, { s: 7890, side: -1, n: 14 },
      { s: 8560, side: -1, n: 12 }, { s: 9710, side: 1, n: 14 }, { s: 10430, side: 1, n: 12 }, { s: 10905, side: 1, n: 14 }],
    marshals: [210, 525, 790, 1720, 2465, 4120, 7400, 7880, 8500, 9700, 10420, 10900],
    // advert boards: the exhaust shop at the start in Suure-Jaani, gravel on the gravel lanes, the liability firm before the finish
    ads: [[120, -1, 'summuti'], [555, 1, 'uuskruus'], [10950, 1, 'vastemoisa']],
    villages: [{ s: 400, name: 'Suure-Jaani', noClear: true }, { s: 8760, name: 'Kobruvere', noClear: true }, { s: 10980, name: 'Vastemõisa', noClear: true }],
  },
  {
    id: 'sauga5', hour: 23.25, lamps: true, light: 'Night · headlights', /* (4 Dec) his choice: a night stage after SS4's sunset */ short: 'SS5', name: 'Metsküla-Kildu', title: 'Uru Rally SS5 - Metsküla-Kildu', place: 'Vastemõisa - Lemmakõnnu - Ivaski - Metsküla, Viljandimaa', km: 11.42,
    desc: 'Night stage: 3 km of narrow asphalt out of Vastemõisa past Lemmakõnnu, left onto the Metsküla - Kildu gravel through the Ivaski farms and fields, then the Poolaka - Kuura and Tohvri silla forest roads in the dark, round the Sauga ring to the finish at the gate of the start house',
    // (3-4 Dec, Ats: his GPX 'SS5 Metsküla-Kildu' + a Street View / satellite recording; night stage; 'the finish just before the house and the
    // gates, the exact place where SS1 starts') ALL FROM OPEN MAP DATA (Maa- ja Ruumiamet), fetched by the sandbox itself this time
    // (tools/stagegeo, NOTES 'Rally step 65'): the route is the ETAK centre line chained along his GPX (136 points after three gpx.studio
    // spurs; 216 road points, max 10 m / mean 1.4 m from the GPX): Vastemõisa - Vaiassaare tee, Metsküla - Kildu tee, Poolaka - Kuura tee,
    // Tohvri silla tee, the Sauga ring, the drive. Heights: the 1 m LiDAR ground model (sheets 53772 / 53774 / 53781 / 53783, 34.8-85.4 m);
    // trees and forest cover: the 1 m nDSM (25 sheets); roof colours: the orthophoto. Villages from the EHAK settlement map. It starts where
    // SS4 finishes (the Viljandi road junction in Vastemõisa) and its last 90 m are SS1's first 90 m backwards: the rally runs in a loop.
    // Distances below are along the ETAK line in the national grid; `sMap` turns them into distances along the game road (0.2 % shorter:
    // the map projection's scale and the smoothed corners). Zones from the ETAK land cover 10-38 m out each side, every 50 m (notes_from_etak.py).
    sMap: [[0, 0], [500, 498], [1000, 996], [1500, 1494], [2000, 1995], [2500, 2493], [3000, 2991], [3500, 3489], [4000, 3987], [4500, 4488], [5000, 4986], [5500, 5484], [6000, 5985], [6500, 6483], [7000, 6981], [7500, 7479], [8000, 7980], [8500, 8478], [9000, 8979], [9500, 9477], [10000, 9978], [10500, 10476], [11000, 10977], [11500, 11478], [11522, 11499]],
    geo: GEO_SAUGA5,
    houseCell: 512,
    pts: [
      [58.442653, 25.443919, 85.44], [58.442449, 25.443120, 84.71], [58.442418, 25.442951, 84.56], [58.442395, 25.442783, 84.45],
      [58.442372, 25.442544, 84.35], [58.442368, 25.442418, 84.28], [58.442372, 25.442147, 84.40], [58.442402, 25.441829, 84.51],
      [58.442575, 25.440498, 84.82], [58.442580, 25.440410, 84.86], [58.442579, 25.440317, 84.83], [58.442565, 25.440186, 84.79],
      [58.442512, 25.440007, 84.68], [58.442478, 25.439956, 84.65], [58.442433, 25.439937, 84.65], [58.442416, 25.439669, 84.34],
      [58.442381, 25.438784, 83.51], [58.442380, 25.438616, 83.33], [58.442366, 25.438011, 82.61], [58.442367, 25.437566, 82.42],
      [58.442377, 25.437172, 82.56], [58.442380, 25.436757, 82.65], [58.442415, 25.434608, 80.79], [58.442431, 25.433307, 79.84],
      [58.442427, 25.432099, 80.08], [58.442412, 25.430379, 79.11], [58.442352, 25.427448, 76.96], [58.442323, 25.425712, 75.85],
      [58.442288, 25.422975, 73.79], [58.442274, 25.421464, 73.67], [58.442261, 25.420520, 73.22], [58.442203, 25.418896, 72.63],
      [58.442101, 25.416574, 72.22], [58.442065, 25.415628, 71.72], [58.442038, 25.415048, 71.79], [58.441937, 25.412344, 69.81],
      [58.441863, 25.410499, 68.62], [58.441823, 25.409264, 68.59], [58.441795, 25.408243, 69.22], [58.441793, 25.407661, 69.73],
      [58.441811, 25.407003, 70.03], [58.441837, 25.406662, 70.00], [58.441921, 25.405852, 69.86], [58.442187, 25.403632, 67.43],
      [58.442780, 25.398459, 65.80], [58.443588, 25.391604, 64.46], [58.443768, 25.390163, 64.71], [58.443790, 25.389846, 64.72],
      [58.443725, 25.389817, 64.66], [58.443594, 25.389729, 64.52], [58.443353, 25.389535, 64.35], [58.442232, 25.388600, 64.07],
      [58.441429, 25.387958, 64.08], [58.438764, 25.385762, 62.65], [58.437697, 25.384907, 63.33], [58.437393, 25.384653, 62.98],
      [58.437227, 25.384530, 62.76], [58.437042, 25.384415, 62.51], [58.436885, 25.384340, 62.44], [58.436748, 25.384289, 62.41],
      [58.436558, 25.384244, 62.33], [58.436283, 25.384215, 61.77], [58.436147, 25.384209, 61.42], [58.435665, 25.384215, 60.61],
      [58.435316, 25.384241, 60.09], [58.435173, 25.384243, 59.94], [58.435021, 25.384229, 59.93], [58.434913, 25.384194, 59.97],
      [58.434846, 25.384159, 60.00], [58.434771, 25.384110, 60.03], [58.433673, 25.383256, 60.53], [58.433244, 25.382937, 60.67],
      [58.431740, 25.381778, 60.08], [58.430904, 25.381145, 59.26], [58.430547, 25.380864, 59.69], [58.429670, 25.380201, 61.53],
      [58.429152, 25.379791, 61.76], [58.428896, 25.379571, 61.73], [58.428786, 25.379470, 61.81], [58.428515, 25.379193, 61.93],
      [58.428398, 25.379056, 61.95], [58.428211, 25.378819, 61.87], [58.426739, 25.376788, 60.73], [58.426314, 25.376193, 60.39],
      [58.425282, 25.374780, 58.27], [58.423935, 25.372915, 57.45], [58.423721, 25.372627, 57.48], [58.423470, 25.372310, 57.47],
      [58.423366, 25.372182, 57.43], [58.423193, 25.371994, 57.22], [58.423066, 25.371869, 57.13], [58.422376, 25.371281, 55.95],
      [58.422131, 25.371080, 56.16], [58.422031, 25.371013, 56.48], [58.421903, 25.370956, 56.91], [58.421745, 25.370922, 57.46],
      [58.421538, 25.370917, 57.93], [58.421158, 25.370953, 58.55], [58.420692, 25.371010, 58.83], [58.420028, 25.371108, 59.38],
      [58.419362, 25.371219, 59.49], [58.419346, 25.370954, 59.60], [58.419304, 25.370487, 59.60], [58.419196, 25.369491, 58.96],
      [58.419084, 25.368266, 58.57], [58.419042, 25.367645, 58.33], [58.419001, 25.366966, 57.47], [58.418954, 25.366074, 56.21],
      [58.418947, 25.365604, 55.69], [58.418939, 25.365303, 55.40], [58.418958, 25.364856, 55.13], [58.419000, 25.364370, 55.03],
      [58.419187, 25.362797, 54.24], [58.419260, 25.362047, 54.15], [58.419284, 25.361677, 54.02], [58.419327, 25.360755, 53.28],
      [58.419337, 25.360079, 52.86], [58.419332, 25.359888, 52.78], [58.419300, 25.359624, 52.69], [58.419080, 25.358110, 51.76],
      [58.418813, 25.356040, 51.16], [58.418436, 25.352611, 47.67], [58.418284, 25.351265, 45.96], [58.418116, 25.349943, 44.86],
      [58.417913, 25.348593, 43.33], [58.417643, 25.347063, 41.98], [58.417464, 25.346204, 41.20], [58.417212, 25.345060, 39.74],
      [58.417083, 25.344537, 39.55], [58.416952, 25.344075, 39.43], [58.416911, 25.343971, 39.47], [58.416839, 25.343816, 39.50],
      [58.416791, 25.343735, 39.53], [58.416729, 25.343644, 39.53], [58.416567, 25.343452, 39.47], [58.416179, 25.343057, 38.95],
      [58.415952, 25.342796, 38.76], [58.415849, 25.342667, 38.74], [58.415757, 25.342525, 38.64], [58.415621, 25.342284, 38.49],
      [58.415117, 25.341264, 38.07], [58.414955, 25.340921, 38.01], [58.414833, 25.340640, 38.00], [58.414771, 25.340479, 37.98],
      [58.414710, 25.340232, 37.97], [58.414615, 25.339760, 38.06], [58.414548, 25.339373, 38.44], [58.414329, 25.338259, 39.11],
      [58.414256, 25.337865, 38.99], [58.414214, 25.337543, 38.82], [58.414205, 25.337370, 38.67], [58.414206, 25.337211, 38.52],
      [58.414218, 25.337075, 38.42], [58.414233, 25.336986, 38.37], [58.414284, 25.336814, 38.28], [58.414339, 25.336696, 38.22],
      [58.414452, 25.336533, 38.28], [58.414496, 25.336484, 38.31], [58.414788, 25.336224, 38.41], [58.415933, 25.335385, 38.19],
      [58.416977, 25.334652, 39.01], [58.416756, 25.333936, 38.55], [58.415809, 25.330953, 38.23], [58.415761, 25.330750, 38.22],
      [58.415748, 25.330642, 38.15], [58.415737, 25.330493, 38.06], [58.415737, 25.330341, 38.03], [58.415743, 25.330230, 37.98],
      [58.415822, 25.329369, 37.90], [58.415866, 25.328848, 37.82], [58.415878, 25.328534, 37.60], [58.415869, 25.328266, 37.56],
      [58.415826, 25.327935, 37.50], [58.415794, 25.327738, 37.45], [58.415747, 25.327535, 37.39], [58.415722, 25.327450, 37.34],
      [58.415682, 25.327345, 37.33], [58.415644, 25.327262, 37.27], [58.415612, 25.327205, 37.23], [58.415550, 25.327122, 37.12],
      [58.415418, 25.327014, 36.97], [58.415374, 25.326992, 36.92], [58.415323, 25.326976, 36.87], [58.415270, 25.326976, 36.79],
      [58.415133, 25.326996, 36.50], [58.414040, 25.327342, 35.43], [58.412603, 25.327811, 35.89], [58.411195, 25.328289, 36.08],
      [58.408690, 25.329378, 36.19], [58.407195, 25.330042, 36.86], [58.404998, 25.331025, 35.35], [58.403715, 25.331624, 34.85],
      [58.403070, 25.331918, 35.47], [58.401680, 25.332505, 36.50], [58.399953, 25.333204, 35.71], [58.399874, 25.333943, 37.19],
      [58.399738, 25.334859, 37.87], [58.399642, 25.335470, 38.11], [58.399661, 25.336024, 38.77], [58.399704, 25.336563, 39.36],
      [58.399838, 25.337347, 38.76], [58.399981, 25.337880, 39.29], [58.400097, 25.338477, 39.41], [58.400131, 25.339070, 39.71],
      [58.400184, 25.339571, 38.36], [58.400190, 25.339680, 37.80], [58.400183, 25.339756, 37.57], [58.400133, 25.339728, 37.78],
      [58.400051, 25.339714, 38.06], [58.399966, 25.339688, 38.03], [58.399931, 25.339662, 37.96], [58.399688, 25.339403, 38.05],
      [58.399497, 25.339231, 38.45], [58.399430, 25.339152, 38.37], [58.399323, 25.339113, 38.32], [58.399197, 25.339091, 38.17], [58.398924, 25.339050, 39.72], // (step 73) the drive = SS1's first points, backwards
    ],
    halfW: 2.8,                 // ETAK widths: 6 m asphalt, 6-7 m gravel to Poolaka, 4-5 m after it, 3 m forest roads at the end
    runout: 1,                  // the route ends at the house (SS1's start spot): nothing past it (4 m reached into the house and the game dropped it)
    startS: 5,
    finishS: 11437,             // the flying finish 18 m before the wooden gate: the car stops in the drive where SS1 starts
    gate: 11455,                // SS1's open wooden gate, 66 m from the house along the drive (as in SS1)
    // (the stop after the line: stagecare.js's usual one. The 12 m hairpin 62 m before the line keeps the car to ~20-22 m/s there, and at
    // 15-24 m/s it stops on the drive every time, 20-45 m past the line, no hits: test/finishstop.mjs-style runs, NOTES step 65)
    splits: [3990, 7920],       // Lemmakõnnu (after the left turn onto the gravel); the Raistiku junction in Ivaski
    corridor: 380,
    surfaces: [[0, 'tarmac'], [3201, 'gravel']], // ETAK: Vastemõisa - Vaiassaare tee 'Püsikate' (repaved 2025; Street View 2011 still had gravel), gravel from the Metsküla - Kildu turn, the Sauga ring 'Pinnas' (as SS1: gravel)
    zones: [
      [0, 50, 'Y', 'Y'],
      [50, 200, 'V', 'V'],
      [200, 250, 'V', 'O'],
      [250, 300, 'Y', 'O'],
      [300, 350, 'V', 'V'],
      [350, 400, 'Y', 'V'],
      [400, 750, 'O', 'O'],
      [750, 850, 'Y', 'O'],
      [850, 1000, 'O', 'O'],
      [1000, 1150, 'O', 'F'],
      [1150, 1650, 'O', 'O'],
      [1650, 1850, 'O', 'F'],
      [1850, 2100, 'F', 'F'],
      [2100, 2450, 'O', 'F'],
      [2450, 2850, 'O', 'O'],
      [2850, 3000, 'O', 'F'],
      [3000, 3650, 'F', 'F'],
      [3650, 3850, 'F', 'O'],
      [3850, 3950, 'O', 'Y'],
      [3950, 4000, 'V', 'O'],
      [4000, 4200, 'O', 'O'],
      [4200, 4300, 'F', 'O'],
      [4300, 4450, 'F', 'F'],
      [4450, 4850, 'F', 'O'],
      [4850, 4950, 'O', 'O'],
      [4950, 5000, 'V', 'O'],
      [5000, 5650, 'O', 'O'],
      [5650, 5800, 'Y', 'O'],
      [5800, 6250, 'O', 'O'],
      [6250, 6300, 'F', 'O'],
      [6300, 6350, 'V', 'O'],
      [6350, 6400, 'Y', 'O'],
      [6400, 6800, 'O', 'O'],
      [6800, 6850, 'O', 'Y'],
      [6850, 7000, 'F', 'O'],
      [7000, 7050, 'F', 'V'],
      [7050, 7100, 'F', 'O'],
      [7100, 7200, 'O', 'V'],
      [7200, 7400, 'O', 'O'],
      [7400, 7450, 'O', 'F'],
      [7450, 7500, 'O', 'V'],
      [7500, 7550, 'V', 'O'],
      [7550, 7750, 'F', 'F'],
      [7750, 7800, 'O', 'F'],
      [7800, 7850, 'F', 'F'],
      [7850, 7900, 'O', 'O'],
      [7900, 7950, 'V', 'O'],
      [7950, 8150, 'O', 'O'],
      [8150, 8250, 'F', 'O'],
      [8250, 8300, 'O', 'O'],
      [8300, 8450, 'F', 'O'],
      [8450, 8500, 'O', 'O'],
      [8500, 8550, 'O', 'F'],
      [8550, 8600, 'F', 'F'],
      [8600, 8650, 'O', 'F'],
      [8650, 8700, 'O', 'O'],
      [8700, 8750, 'O', 'F'],
      [8750, 8800, 'O', 'Y'],
      [8800, 9200, 'O', 'O'],
      [9200, 9250, 'F', 'O'],
      [9250, 11350, 'F', 'F'],
      [11350, 11400, 'O', 'F'],
      [11400, 11500, 'V', 'F'],
      [11500, 1e9, 'V', 'V'],
    ],
    // spectators (side: +1 left, -1 right), on the open side at the junctions and the farms
    crowds: [{ s: 70, side: -1, n: 12 }, { s: 420, side: -1, n: 10 }, { s: 1400, side: 1, n: 12 }, { s: 3880, side: 1, n: 14 }, { s: 4440, side: -1, n: 12 },
      { s: 6180, side: 1, n: 14 }, { s: 7110, side: 1, n: 10 }, { s: 7920, side: -1, n: 12 }, { s: 8690, side: -1, n: 14 }, { s: 11370, side: 1, n: 14 }, { s: 11400, side: 1, n: 12 }],
    marshals: [249, 411, 842, 1401, 3201, 4435, 4926, 6193, 6994, 7915, 8706, 9887, 10974, 11371],
    ads: [[180, 1, 'vastemoisa'], [3330, -1, 'uuskruus'], [5300, 1, 'kartul']],
    villages: [{ s: 150, name: 'Vastemõisa', noClear: true }, { s: 3950, name: 'Lemmakõnnu', noClear: true }, { s: 7300, name: 'Ivaski', noClear: true }, { s: 11400, name: 'Metsküla', noClear: true }],
  },
  {
    id: 'sauga6', hour: 10.5, light: 'Final · morning sun', /* (4 Dec) the final: the morning after SS5's night */ short: 'SS6', name: 'Kildu-Suure-Jaani', title: 'Uru Rally SS6 - Final: Kildu-Suure-Jaani', place: 'Metsküla - Ilbaku - Kildu - Võlli - Arjadi - Ängi - Suure-Jaani, Viljandimaa', km: 28.02,
    desc: 'The final, 28 km: from the start house back along the SS5 forest roads (the Sauga ring, Tohvri silla tee, Poolaka - Kuura tee), north on the Ilbaku gravel, then asphalt from Ilbaku past Kildu and 15 km of fast two-lane road through Võlli, Arjadi and Ängi into Suure-Jaani, the finish on Pärnu tänav',
    // (4 Dec, Ats: 'SS6.gpx and Final SS6, do this next now' + a satellite / Street View recording, 321 s) FROM OPEN MAP DATA fetched by the
    // sandbox (tools/stagegeo, NOTES 'Rally step 72'): the ETAK line along his GPX (318 points after one doubled point; 569 road points, mean
    // 1.0 m / max 5.9 m from the GPX): the drive (the start house, SS1's gate), Sauga ring, Tohvri silla tee, Poolaka - Kuura tee (SS5's last
    // 5 km backwards, then on north), Ilbaku - Vaiassaare tee, Kildu - Oksa - Tõramaa tee (asphalt), Vastemõisa - Võlli - Suure-Jaani tee,
    // Pärnu tänav. Heights: the 1 m LiDAR ground (9 sheets, 33.2-72.6 m); trees: the 1 m nDSM (56 sheets); roofs: the orthophoto; villages: EHAK.
    // The finish is 190 m from SS4's start (Suure-Jaani church). Distances below along the ETAK line (national grid); `sMap` -> the game road.
    sMap: [[0, 0], [1000, 999], [2000, 1998], [3000, 3000], [4000, 3996], [5000, 4995], [6000, 5994], [7000, 6993], [8000, 7992], [9000, 8988], [10000, 9987], [11000, 10986], [12000, 11985], [13000, 12984], [14000, 13983], [15000, 14982], [16000, 15981], [17000, 16980], [18000, 17979], [19000, 18978], [20000, 19977], [21000, 20976], [22000, 21975], [23000, 22977], [24000, 23976], [25000, 24975], [26000, 25974], [27000, 26976], [28000, 27975], [28201, 28176]],
    geo: GEO_SAUGA6,
    houseCell: 512,
    pts: [
      [58.398924, 25.339050, 39.72], [58.399197, 25.339091, 38.17], [58.399323, 25.339113, 38.32], [58.399430, 25.339152, 38.37], // (step 73) the drive = SS1's first points [58.399412, 25.339070, 38.50],
      [58.399386, 25.338883, 39.18], [58.399367, 25.338809, 39.29], [58.399216, 25.338488, 38.87], [58.399011, 25.338134, 38.18],
      [58.398558, 25.337223, 37.51], [58.398403, 25.336805, 37.28], [58.398221, 25.336294, 35.02], [58.398013, 25.335480, 34.01],
      [58.397951, 25.335191, 33.67], [58.397934, 25.334560, 33.42], [58.397874, 25.334112, 33.24], [58.397935, 25.334066, 33.78],
      [58.398894, 25.333680, 34.07], [58.399976, 25.333193, 35.64], [58.401680, 25.332505, 36.50], [58.403070, 25.331918, 35.48],
      [58.403715, 25.331624, 34.85], [58.404998, 25.331025, 35.35], [58.407195, 25.330042, 36.86], [58.408690, 25.329378, 36.19],
      [58.411195, 25.328289, 36.08], [58.412603, 25.327811, 35.90], [58.414040, 25.327342, 35.42], [58.415133, 25.326996, 36.49],
      [58.415270, 25.326976, 36.79], [58.415323, 25.326976, 36.86], [58.415374, 25.326992, 36.91], [58.415418, 25.327014, 36.97],
      [58.415550, 25.327122, 37.12], [58.415612, 25.327205, 37.23], [58.415644, 25.327262, 37.27], [58.415682, 25.327345, 37.33],
      [58.415722, 25.327450, 37.34], [58.415747, 25.327535, 37.39], [58.415794, 25.327738, 37.45], [58.415826, 25.327935, 37.50],
      [58.415869, 25.328266, 37.56], [58.415878, 25.328534, 37.60], [58.415866, 25.328848, 37.82], [58.415822, 25.329369, 37.90],
      [58.415743, 25.330230, 37.98], [58.415737, 25.330341, 38.03], [58.415737, 25.330493, 38.06], [58.415748, 25.330642, 38.15],
      [58.415761, 25.330750, 38.22], [58.415809, 25.330953, 38.23], [58.416756, 25.333936, 38.56], [58.416977, 25.334652, 39.01],
      [58.419032, 25.333569, 39.12], [58.420151, 25.333005, 38.59], [58.420363, 25.332913, 38.36], [58.420503, 25.332867, 38.13],
      [58.421413, 25.332663, 38.43], [58.421550, 25.332609, 38.65], [58.421718, 25.332465, 38.83], [58.421888, 25.332298, 39.03],
      [58.422070, 25.332101, 39.15], [58.423940, 25.330234, 39.09], [58.424183, 25.329985, 39.03], [58.424423, 25.329764, 38.91],
      [58.424580, 25.329643, 38.87], [58.424724, 25.329548, 38.96], [58.425592, 25.329223, 39.52], [58.426380, 25.328914, 40.05],
      [58.426694, 25.328825, 39.80], [58.426812, 25.328812, 39.72], [58.426897, 25.328824, 39.74], [58.427003, 25.328855, 39.86],
      [58.427095, 25.328903, 39.99], [58.428330, 25.329706, 41.00], [58.428471, 25.329789, 41.05], [58.428603, 25.329909, 41.06],
      [58.428801, 25.330069, 41.20], [58.428883, 25.330149, 41.33], [58.429062, 25.330331, 41.44], [58.429382, 25.330684, 41.49],
      [58.429447, 25.330768, 41.52], [58.429479, 25.330826, 41.53], [58.429722, 25.331391, 41.61], [58.429947, 25.331954, 42.11],
      [58.430249, 25.332744, 42.38], [58.430338, 25.332930, 42.38], [58.430399, 25.333043, 42.35], [58.430475, 25.333142, 42.15],
      [58.430599, 25.333219, 41.79], [58.430908, 25.333377, 41.15], [58.431292, 25.333587, 40.78], [58.432470, 25.334261, 42.43],
      [58.432634, 25.334338, 42.75], [58.432807, 25.334399, 43.27], [58.433862, 25.334673, 44.55], [58.434409, 25.334802, 45.06],
      [58.434602, 25.334857, 44.97], [58.435285, 25.335021, 44.60], [58.435571, 25.335109, 44.78], [58.435890, 25.335257, 43.92],
      [58.436064, 25.335384, 43.60], [58.436262, 25.335567, 43.96], [58.436890, 25.336062, 45.68], [58.437474, 25.336513, 46.09],
      [58.437712, 25.336751, 46.52], [58.438099, 25.337021, 46.68], [58.438464, 25.337213, 46.86], [58.438560, 25.337243, 46.94],
      [58.438801, 25.337290, 47.12], [58.439726, 25.337422, 47.14], [58.440494, 25.337560, 46.97], [58.441199, 25.337702, 46.79],
      [58.442550, 25.337924, 46.85], [58.442890, 25.338004, 46.85], [58.443295, 25.338157, 47.00], [58.443571, 25.338271, 47.25],
      [58.443885, 25.338381, 47.06], [58.444218, 25.338486, 45.83], [58.444893, 25.338735, 45.16], [58.446000, 25.339161, 44.38],
      [58.447208, 25.339668, 44.00], [58.447547, 25.339823, 43.62], [58.448442, 25.340216, 43.35], [58.451283, 25.341411, 43.41],
      [58.451489, 25.341490, 44.08], [58.451641, 25.341561, 44.18], [58.451777, 25.341575, 44.11], [58.452016, 25.341611, 44.17],
      [58.452439, 25.341716, 43.89], [58.452683, 25.341804, 43.71], [58.453159, 25.342022, 43.82], [58.454148, 25.342371, 43.37],
      [58.454302, 25.342468, 42.95], [58.454509, 25.342653, 42.87], [58.454678, 25.342854, 43.17], [58.454832, 25.342993, 43.40],
      [58.454983, 25.343094, 43.62], [58.455109, 25.343154, 43.76], [58.455309, 25.343227, 43.70], [58.455462, 25.343274, 43.71],
      [58.455559, 25.343354, 43.70], [58.455638, 25.343443, 43.66], [58.455703, 25.343551, 43.64], [58.455768, 25.343741, 43.65],
      [58.455865, 25.344148, 43.77], [58.456031, 25.344906, 44.22], [58.456472, 25.346753, 44.31], [58.456637, 25.347461, 44.64],
      [58.456686, 25.347738, 44.78], [58.456703, 25.347976, 44.89], [58.456753, 25.349019, 45.68], [58.456902, 25.351856, 47.83],
      [58.456977, 25.353164, 48.79], [58.457027, 25.354170, 49.85], [58.457045, 25.354947, 50.31], [58.457125, 25.356219, 49.12],
      [58.457217, 25.358290, 48.73], [58.457240, 25.358696, 48.75], [58.457255, 25.358873, 48.76], [58.457279, 25.359035, 48.75],
      [58.457314, 25.359186, 48.72], [58.457554, 25.360082, 48.68], [58.458254, 25.362815, 48.16], [58.458340, 25.363017, 48.25],
      [58.458457, 25.363190, 48.42], [58.458903, 25.363665, 48.58], [58.459023, 25.363817, 48.62], [58.459300, 25.364245, 48.74],
      [58.459806, 25.365046, 49.10], [58.459966, 25.365258, 49.16], [58.462128, 25.367697, 50.58], [58.464555, 25.370452, 48.44],
      [58.465759, 25.371769, 54.29], [58.468101, 25.374439, 55.27], [58.469924, 25.376443, 56.82], [58.470479, 25.377062, 57.20],
      [58.470708, 25.377335, 57.23], [58.471238, 25.377988, 57.32], [58.471513, 25.378290, 57.46], [58.471547, 25.378308, 57.61],
      [58.472102, 25.380666, 58.97], [58.472310, 25.381517, 59.23], [58.472451, 25.382148, 59.40], [58.472490, 25.382371, 59.49],
      [58.472539, 25.382774, 59.65], [58.472577, 25.383270, 59.91], [58.472696, 25.385139, 60.55], [58.472756, 25.386240, 60.10],
      [58.472800, 25.387116, 59.67], [58.472832, 25.387403, 59.45], [58.472879, 25.387691, 59.19], [58.472934, 25.387972, 58.99],
      [58.472988, 25.388223, 58.92], [58.473174, 25.389020, 58.95], [58.473541, 25.390577, 59.46], [58.474388, 25.394111, 61.58],
      [58.475119, 25.397038, 65.87], [58.475324, 25.397906, 66.44], [58.475477, 25.398565, 66.18], [58.476776, 25.404294, 64.24],
      [58.476917, 25.404863, 64.17], [58.476973, 25.405069, 64.06], [58.477201, 25.405855, 63.88], [58.477395, 25.406606, 63.66],
      [58.477882, 25.408619, 63.01], [58.477955, 25.408873, 62.85], [58.478049, 25.409155, 62.87], [58.478210, 25.408922, 62.69],
      [58.478433, 25.408585, 62.42], [58.478865, 25.407873, 62.25], [58.479121, 25.407377, 62.04], [58.479273, 25.407038, 62.12],
      [58.479411, 25.406700, 62.01], [58.479578, 25.406257, 61.73], [58.479664, 25.406020, 61.49], [58.479846, 25.405450, 60.90],
      [58.479901, 25.405252, 60.70], [58.480299, 25.403684, 58.85], [58.480566, 25.402608, 57.35], [58.480662, 25.402154, 56.91],
      [58.480765, 25.401574, 56.92], [58.480946, 25.400272, 56.83], [58.481186, 25.398320, 56.30], [58.481286, 25.397430, 56.18],
      [58.481308, 25.397125, 56.28], [58.481325, 25.396849, 56.28], [58.481368, 25.395780, 55.58], [58.481408, 25.394489, 55.39],
      [58.481430, 25.393616, 55.49], [58.481473, 25.392374, 55.52], [58.481486, 25.392105, 55.68], [58.481507, 25.391774, 55.74],
      [58.481535, 25.391419, 55.55], [58.481562, 25.391201, 55.43], [58.481604, 25.390926, 55.31], [58.481668, 25.390546, 54.98],
      [58.481710, 25.390325, 54.67], [58.482147, 25.388189, 53.09], [58.482238, 25.387797, 53.33], [58.482317, 25.387486, 53.57],
      [58.482420, 25.387125, 53.78], [58.482872, 25.385607, 55.08], [58.482974, 25.385243, 55.34], [58.483303, 25.383958, 55.36],
      [58.483485, 25.383295, 55.34], [58.483726, 25.382504, 55.50], [58.484071, 25.381520, 54.49], [58.484397, 25.380638, 53.87],
      [58.484468, 25.380431, 53.82], [58.484524, 25.380248, 53.99], [58.484556, 25.380118, 54.15], [58.484589, 25.379969, 54.38],
      [58.484608, 25.379849, 54.59], [58.484630, 25.379671, 54.79], [58.484647, 25.379463, 54.85], [58.484658, 25.379212, 54.93],
      [58.484677, 25.378278, 55.15], [58.484703, 25.377616, 55.16], [58.484730, 25.377176, 55.01], [58.484765, 25.376820, 54.82],
      [58.484801, 25.376537, 54.76], [58.484850, 25.376250, 54.65], [58.484992, 25.375596, 53.41], [58.485262, 25.374482, 51.78],
      [58.485353, 25.374156, 51.35], [58.485456, 25.373859, 51.04], [58.485591, 25.373558, 50.76], [58.486450, 25.371717, 49.66],
      [58.488782, 25.366464, 50.65], [58.489521, 25.364791, 50.51], [58.490101, 25.363442, 50.77], [58.490245, 25.363050, 51.33],
      [58.490334, 25.362781, 51.55], [58.490398, 25.362555, 51.62], [58.490540, 25.361951, 51.55], [58.490884, 25.360056, 49.28],
      [58.491193, 25.358187, 47.18], [58.491264, 25.357832, 46.50], [58.491349, 25.357462, 45.72], [58.491566, 25.356611, 43.72],
      [58.491724, 25.355960, 43.15], [58.491848, 25.355373, 42.95], [58.492533, 25.351513, 42.25], [58.492561, 25.351316, 42.24],
      [58.492601, 25.350980, 42.21], [58.492625, 25.350641, 42.20], [58.492633, 25.350269, 42.12], [58.492631, 25.349799, 41.88],
      [58.492594, 25.348514, 40.92], [58.492551, 25.347706, 40.25], [58.492518, 25.347322, 40.01], [58.492348, 25.345848, 40.07],
      [58.492284, 25.345172, 40.18], [58.492260, 25.344841, 40.38], [58.492250, 25.344586, 40.71], [58.492256, 25.344336, 41.08],
      [58.492266, 25.344126, 41.46], [58.492287, 25.343894, 41.80], [58.492313, 25.343706, 42.06], [58.492355, 25.343466, 42.32],
      [58.492407, 25.343219, 42.61], [58.492468, 25.342978, 42.87], [58.492580, 25.342625, 42.40], [58.493784, 25.339407, 38.28],
      [58.494321, 25.337927, 38.32], [58.495776, 25.333979, 37.57], [58.496252, 25.332711, 38.41], [58.496393, 25.332370, 38.60],
      [58.496474, 25.332212, 38.74], [58.496565, 25.332070, 38.85], [58.496699, 25.331902, 38.98], [58.499215, 25.329684, 37.02],
      [58.499515, 25.329411, 36.86], [58.499671, 25.329300, 36.88], [58.499811, 25.329260, 36.82], [58.499885, 25.329250, 36.80],
      [58.500012, 25.329258, 36.07], [58.500103, 25.329276, 36.68], [58.500198, 25.329310, 36.60], [58.500353, 25.329403, 36.57],
      [58.500599, 25.329570, 36.54], [58.501198, 25.330023, 36.57], [58.502554, 25.331016, 37.16], [58.502811, 25.331211, 37.28],
      [58.502991, 25.331375, 37.31], [58.503138, 25.331537, 37.33], [58.503269, 25.331723, 37.32], [58.503381, 25.331913, 37.31],
      [58.503786, 25.332696, 37.45], [58.504159, 25.333473, 37.68], [58.504649, 25.334450, 38.02], [58.504835, 25.334882, 38.02],
      [58.505421, 25.336447, 38.77], [58.505526, 25.336706, 39.24], [58.505690, 25.337081, 39.54], [58.505796, 25.337301, 39.35],
      [58.505905, 25.337506, 39.14], [58.506005, 25.337672, 39.09], [58.506140, 25.337867, 39.17], [58.506223, 25.337967, 39.27],
      [58.506386, 25.338136, 39.42], [58.506580, 25.338313, 39.62], [58.506739, 25.338434, 39.74], [58.506806, 25.338475, 39.81],
      [58.507473, 25.338839, 39.98], [58.508040, 25.339161, 40.08], [58.508099, 25.339201, 40.09], [58.508266, 25.339355, 40.09],
      [58.508397, 25.339504, 40.15], [58.508554, 25.339702, 40.15], [58.510376, 25.342188, 41.49], [58.511057, 25.343107, 41.64],
      [58.511193, 25.343302, 41.59], [58.511336, 25.343524, 41.73], [58.511531, 25.343876, 41.73], [58.512116, 25.344994, 41.13],
      [58.513120, 25.346796, 41.10], [58.513359, 25.347189, 41.45], [58.513583, 25.347542, 41.60], [58.514042, 25.348183, 41.26],
      [58.514358, 25.348585, 41.27], [58.514820, 25.349204, 41.95], [58.515001, 25.349461, 42.26], [58.515126, 25.349653, 42.43],
      [58.515268, 25.349883, 42.70], [58.515399, 25.350108, 43.10], [58.515531, 25.350347, 43.65], [58.515647, 25.350581, 44.08],
      [58.515740, 25.350784, 44.36], [58.516645, 25.352907, 45.95], [58.516899, 25.353513, 45.95], [58.517443, 25.354767, 45.62],
      [58.518004, 25.356104, 45.52], [58.518141, 25.356467, 45.69], [58.518243, 25.356762, 45.78], [58.518320, 25.357024, 45.82],
      [58.518404, 25.357342, 45.83], [58.518447, 25.357540, 45.84], [58.518523, 25.357967, 45.93], [58.518565, 25.358327, 46.00],
      [58.518582, 25.358663, 45.98], [58.518587, 25.359095, 45.83], [58.518581, 25.359700, 45.70], [58.518463, 25.365410, 48.20],
      [58.518349, 25.370731, 49.94], [58.518248, 25.375027, 48.94], [58.518213, 25.376682, 48.98], [58.518203, 25.377496, 48.96],
      [58.518200, 25.377970, 48.84], [58.518202, 25.378918, 49.16], [58.518214, 25.380143, 49.58], [58.518246, 25.381538, 50.59],
      [58.518287, 25.383026, 51.47], [58.518299, 25.383651, 52.07], [58.518295, 25.384017, 52.23], [58.518283, 25.384275, 52.32],
      [58.518265, 25.384532, 52.41], [58.518221, 25.384911, 52.64], [58.518142, 25.385442, 53.15], [58.518058, 25.385948, 53.66],
      [58.517893, 25.387023, 54.49], [58.517861, 25.387269, 54.54], [58.517835, 25.387493, 54.57], [58.517811, 25.387788, 54.58],
      [58.517797, 25.388091, 54.58], [58.517805, 25.388584, 54.49], [58.517820, 25.388846, 54.33], [58.517836, 25.389052, 54.14],
      [58.517885, 25.389511, 54.06], [58.518174, 25.391750, 55.37], [58.518253, 25.392476, 56.24], [58.518265, 25.392655, 56.16],
      [58.518282, 25.393094, 55.46], [58.518283, 25.393394, 55.14], [58.518269, 25.393907, 54.58], [58.518194, 25.395371, 53.18],
      [58.518089, 25.397065, 52.19], [58.517914, 25.399301, 52.54], [58.517542, 25.403693, 55.66], [58.517484, 25.404420, 55.37],
      [58.517412, 25.405423, 54.88], [58.517383, 25.405902, 54.97], [58.517363, 25.406399, 55.00], [58.517357, 25.406767, 54.92],
      [58.517362, 25.407035, 54.77], [58.517373, 25.407350, 54.52], [58.517387, 25.407605, 54.39], [58.517415, 25.407930, 54.38],
      [58.517442, 25.408185, 54.42], [58.517473, 25.408410, 54.52], [58.517508, 25.408635, 54.66], [58.517568, 25.408947, 54.90],
      [58.517634, 25.409229, 55.12], [58.517818, 25.409899, 55.77], [58.517877, 25.410095, 55.86], [58.518009, 25.410477, 55.89],
      [58.518105, 25.410722, 55.86], [58.518191, 25.410918, 55.80], [58.518344, 25.411219, 55.93], [58.518416, 25.411349, 56.08],
      [58.518798, 25.411968, 57.95], [58.519708, 25.413417, 59.36], [58.519836, 25.413619, 59.49], [58.520041, 25.413913, 59.72],
      [58.520331, 25.414254, 59.78], [58.520591, 25.414519, 59.77], [58.520839, 25.414759, 59.64], [58.521373, 25.415248, 59.67],
      [58.521552, 25.415434, 59.71], [58.521666, 25.415585, 59.70], [58.521758, 25.415739, 59.64], [58.521837, 25.415904, 59.52],
      [58.521893, 25.416040, 59.38], [58.521947, 25.416207, 59.15], [58.521994, 25.416396, 58.86], [58.522052, 25.416715, 58.32],
      [58.522101, 25.417075, 57.78], [58.522152, 25.417528, 57.34], [58.522297, 25.418989, 57.09], [58.522368, 25.419608, 57.15],
      [58.522404, 25.419860, 57.25], [58.522441, 25.420091, 57.43], [58.522505, 25.420424, 57.80], [58.522586, 25.420768, 58.29],
      [58.522696, 25.421205, 58.87], [58.523921, 25.425867, 61.13], [58.525137, 25.430434, 65.77], [58.525293, 25.430978, 66.03],
      [58.525362, 25.431196, 66.08], [58.525483, 25.431547, 66.12], [58.525596, 25.431841, 66.14], [58.525725, 25.432157, 66.21],
      [58.525884, 25.432535, 66.25], [58.526394, 25.433686, 67.00], [58.526579, 25.434093, 67.26], [58.526756, 25.434469, 67.48],
      [58.527001, 25.434971, 67.72], [58.527269, 25.435466, 67.79], [58.527407, 25.435689, 67.82], [58.527564, 25.435919, 67.82],
      [58.527806, 25.436234, 67.81], [58.528211, 25.436701, 67.83], [58.530233, 25.438920, 66.36], [58.532658, 25.441613, 66.72],
      [58.532828, 25.441811, 66.79], [58.532954, 25.441981, 66.90], [58.533048, 25.442139, 66.95], [58.533135, 25.442310, 66.95],
      [58.533201, 25.442462, 66.95], [58.533271, 25.442674, 66.85], [58.533344, 25.442948, 66.71], [58.533403, 25.443241, 66.59],
      [58.533436, 25.443475, 66.52], [58.533453, 25.443695, 66.55], [58.533462, 25.443875, 66.61], [58.533469, 25.444457, 66.94],
      [58.533464, 25.444794, 67.13], [58.533449, 25.445248, 67.21], [58.533406, 25.446082, 66.30], [58.533364, 25.446586, 65.41],
      [58.533338, 25.446822, 64.95], [58.533306, 25.447057, 64.54], [58.533248, 25.447374, 64.01], [58.533164, 25.447781, 63.52],
      [58.533072, 25.448182, 63.30], [58.533031, 25.448403, 63.29], [58.532998, 25.448609, 63.42], [58.532980, 25.448768, 63.55],
      [58.532972, 25.448934, 63.68], [58.532976, 25.449110, 63.83], [58.532985, 25.449235, 64.00], [58.533009, 25.449402, 64.18],
      [58.533066, 25.449683, 64.41], [58.533255, 25.450452, 65.20], [58.533359, 25.450833, 65.60], [58.533423, 25.451021, 65.86],
      [58.533478, 25.451170, 66.17], [58.533545, 25.451310, 66.37], [58.533612, 25.451432, 66.53], [58.533691, 25.451555, 66.67],
      [58.533821, 25.451719, 66.77], [58.534069, 25.451975, 66.80], [58.534417, 25.452300, 66.80], [58.534631, 25.452517, 66.85],
      [58.534775, 25.452672, 66.94], [58.534948, 25.452892, 67.00], [58.535025, 25.453014, 67.05], [58.535107, 25.453181, 67.08],
      [58.535195, 25.453419, 67.17], [58.535250, 25.453647, 67.38], [58.535282, 25.453815, 67.62], [58.535401, 25.454811, 69.58],
      [58.535436, 25.455030, 69.99], [58.535483, 25.455267, 70.22], [58.535526, 25.455459, 70.21], [58.535570, 25.455632, 70.04],
      [58.535810, 25.456490, 68.43], [58.535999, 25.457130, 67.49], [58.536047, 25.457264, 67.36], [58.536119, 25.457434, 67.30],
      [58.536198, 25.457589, 67.30], [58.536264, 25.457706, 67.35], [58.536361, 25.457863, 67.40], [58.537509, 25.459584, 68.08],
      [58.537658, 25.459835, 68.32], [58.537729, 25.459971, 68.45], [58.537809, 25.460138, 68.61], [58.538044, 25.460648, 69.10],
      [58.538137, 25.460861, 69.19], [58.538244, 25.461132, 69.15], [58.538298, 25.461295, 69.23], [58.538366, 25.461526, 69.25],
      [58.538468, 25.461940, 69.28], [58.538554, 25.462365, 69.64], [58.538600, 25.462675, 69.79], [58.538610, 25.462924, 70.02],
      [58.538600, 25.463324, 70.40], [58.538510, 25.463328, 70.44], [58.538385, 25.463349, 70.40], [58.538271, 25.463383, 70.53],
      [58.537793, 25.463574, 71.49], [58.537043, 25.463818, 72.47], [58.536861, 25.463888, 72.37], [58.536812, 25.463922, 72.36],
      [58.536692, 25.464028, 72.12], [58.536555, 25.464201, 71.99], [58.536424, 25.464390, 71.85], [58.535541, 25.465869, 71.67],
      [58.535304, 25.466328, 71.26],
    ],
    halfW: 2.9,                 // 3-5 m forest gravel, 6-7 m on the asphalt roads
    runout: 20,                 // the route ends at the T-junction with the Viljandi road: nothing straight on
    startS: 5,                  // by the house, as SS1
    gateEN: [578299.1, 6474012.1, 0.422, 0.907], // (step 73) SS1's wooden gate (its place on SS1's road, s 66): SS6 turns west 10 m before it, so it stands beside the road on the branch into the forest
    finishS: 28040,             // the flying finish on Pärnu tänav, 160 m before the Viljandi road (after the hairpin in from the Võlli road)
    splits: [7430, 12330, 20600], // Paelama (end of the Poolaka road); onto the Võlli road; Arjadi
    corridor: 380,
    surfaces: [[0, 'gravel'], [10374, 'tarmac']], // ETAK: Sauga ring 'Pinnas', the forest and farm roads 'Kruuskate', asphalt ('Püsikate') from the Kildu - Oksa - Tõramaa turn
    lines: [[10374, 27779]],    // centre dashes on Kildu - Oksa - Tõramaa tee and the Võlli road (Street View 2023); none on Pärnu tänav
    zones: [
      [0, 50, 'F', 'Y'],
      [50, 150, 'V', 'F'],
      [150, 2350, 'F', 'F'],
      [2350, 2400, 'F', 'O'],
      [2400, 2550, 'O', 'O'],
      [2550, 2600, 'O', 'F'],
      [2600, 2800, 'O', 'O'],
      [2800, 2900, 'Y', 'O'],
      [2900, 3100, 'F', 'O'],
      [3100, 3350, 'O', 'O'],
      [3350, 3400, 'F', 'F'],
      [3400, 3450, 'V', 'F'],
      [3450, 3500, 'V', 'O'],
      [3500, 3550, 'O', 'O'],
      [3550, 3750, 'F', 'O'],
      [3750, 3800, 'O', 'O'],
      [3800, 3850, 'O', 'F'],
      [3850, 4050, 'O', 'O'],
      [4050, 4100, 'F', 'F'],
      [4100, 4250, 'O', 'F'],
      [4250, 4300, 'F', 'F'],
      [4300, 4350, 'O', 'O'],
      [4350, 4550, 'O', 'F'],
      [4550, 4650, 'F', 'O'],
      [4650, 4700, 'F', 'F'],
      [4700, 4750, 'O', 'F'],
      [4750, 4850, 'F', 'F'],
      [4850, 5100, 'O', 'F'],
      [5100, 5150, 'V', 'O'],
      [5150, 5200, 'V', 'F'],
      [5200, 5300, 'F', 'F'],
      [5300, 5350, 'O', 'F'],
      [5350, 5450, 'V', 'F'],
      [5450, 5700, 'O', 'F'],
      [5700, 5850, 'F', 'F'],
      [5850, 6050, 'O', 'F'],
      [6050, 6100, 'Y', 'O'],
      [6100, 6750, 'O', 'O'],
      [6750, 6950, 'O', 'F'],
      [6950, 7000, 'F', 'F'],
      [7000, 7100, 'F', 'O'],
      [7100, 7300, 'O', 'O'],
      [7300, 7450, 'F', 'F'],
      [7450, 7550, 'O', 'O'],
      [7550, 7800, 'F', 'F'],
      [7800, 8000, 'O', 'F'],
      [8000, 8200, 'O', 'O'],
      [8200, 8450, 'O', 'F'],
      [8450, 8500, 'F', 'O'],
      [8500, 8650, 'F', 'F'],
      [8650, 8700, 'F', 'O'],
      [8700, 8850, 'F', 'F'],
      [8850, 9450, 'F', 'O'],
      [9450, 10200, 'O', 'O'],
      [10200, 10250, 'O', 'V'],
      [10250, 10350, 'F', 'O'],
      [10350, 10550, 'O', 'O'],
      [10550, 10600, 'Y', 'O'],
      [10600, 10750, 'V', 'O'],
      [10750, 10800, 'V', 'V'],
      [10800, 10850, 'O', 'V'],
      [10850, 11100, 'O', 'O'],
      [11100, 11150, 'F', 'O'],
      [11150, 11300, 'O', 'O'],
      [11300, 11350, 'Y', 'O'],
      [11350, 11400, 'V', 'O'],
      [11400, 11600, 'O', 'O'],
      [11600, 11700, 'V', 'O'],
      [11700, 11750, 'V', 'F'],
      [11750, 11850, 'Y', 'F'],
      [11850, 11900, 'O', 'F'],
      [11900, 11950, 'O', 'O'],
      [11950, 12100, 'V', 'O'],
      [12100, 12300, 'O', 'Y'],
      [12300, 12650, 'O', 'O'],
      [12650, 12700, 'O', 'Y'],
      [12700, 12750, 'O', 'V'],
      [12750, 13100, 'O', 'O'],
      [13100, 13150, 'F', 'O'],
      [13150, 13550, 'F', 'F'],
      [13550, 13650, 'F', 'O'],
      [13650, 13700, 'O', 'F'],
      [13700, 14400, 'F', 'F'],
      [14400, 14450, 'F', 'O'],
      [14450, 14550, 'O', 'O'],
      [14550, 14650, 'F', 'F'],
      [14650, 14700, 'O', 'F'],
      [14700, 15350, 'F', 'F'],
      [15350, 15450, 'O', 'F'],
      [15450, 15650, 'F', 'F'],
      [15650, 15750, 'F', 'O'],
      [15750, 16600, 'F', 'F'],
      [16600, 16700, 'Y', 'O'],
      [16700, 17150, 'F', 'F'],
      [17150, 17200, 'F', 'O'],
      [17200, 17250, 'F', 'Y'],
      [17250, 17300, 'V', 'V'],
      [17300, 17850, 'O', 'O'],
      [17850, 17900, 'O', 'V'],
      [17900, 17950, 'O', 'Y'],
      [17950, 18050, 'O', 'O'],
      [18050, 18400, 'F', 'O'],
      [18400, 18500, 'F', 'F'],
      [18500, 18750, 'O', 'F'],
      [18750, 18800, 'O', 'O'],
      [18800, 18850, 'V', 'V'],
      [18850, 18900, 'O', 'O'],
      [18900, 18950, 'V', 'O'],
      [18950, 19000, 'V', 'Y'],
      [19000, 19050, 'O', 'V'],
      [19050, 19250, 'O', 'O'],
      [19250, 19350, 'V', 'O'],
      [19350, 19450, 'O', 'O'],
      [19450, 19550, 'V', 'O'],
      [19550, 19800, 'O', 'O'],
      [19800, 19900, 'V', 'O'],
      [19900, 20000, 'O', 'F'],
      [20000, 20150, 'O', 'O'],
      [20150, 20350, 'F', 'O'],
      [20350, 20550, 'F', 'F'],
      [20550, 21300, 'F', 'O'],
      [21300, 21350, 'O', 'O'],
      [21350, 21500, 'F', 'O'],
      [21500, 21550, 'F', 'F'],
      [21550, 21800, 'O', 'F'],
      [21800, 21850, 'O', 'O'],
      [21850, 21950, 'O', 'V'],
      [21950, 22100, 'O', 'O'],
      [22100, 22200, 'F', 'F'],
      [22200, 22350, 'O', 'F'],
      [22350, 22400, 'O', 'Y'],
      [22400, 22500, 'O', 'V'],
      [22500, 22550, 'F', 'V'],
      [22550, 22650, 'F', 'O'],
      [22650, 22800, 'O', 'O'],
      [22800, 23150, 'O', 'F'],
      [23150, 23200, 'F', 'F'],
      [23200, 23300, 'F', 'O'],
      [23300, 23550, 'F', 'F'],
      [23550, 23600, 'V', 'F'],
      [23600, 23650, 'V', 'O'],
      [23650, 23750, 'O', 'O'],
      [23750, 23800, 'O', 'F'],
      [23800, 24400, 'O', 'O'],
      [24400, 24500, 'F', 'O'],
      [24500, 24850, 'O', 'O'],
      [24850, 25000, 'O', 'F'],
      [25000, 26300, 'O', 'O'],
      [26300, 26350, 'O', 'F'],
      [26350, 26400, 'O', 'O'],
      [26400, 26450, 'O', 'V'],
      [26450, 26500, 'V', 'V'],
      [26500, 26550, 'V', 'O'],
      [26550, 26600, 'Y', 'F'],
      [26600, 26650, 'O', 'O'],
      [26650, 26700, 'O', 'V'],
      [26700, 27150, 'O', 'O'],
      [27150, 27250, 'O', 'F'],
      [27250, 27350, 'O', 'V'],
      [27350, 27400, 'O', 'O'],
      [27400, 27450, 'O', 'Y'],
      [27450, 27500, 'Y', 'Y'],
      [27500, 27600, 'Y', 'V'],
      [27600, 27650, 'O', 'V'],
      [27650, 27700, 'V', 'O'],
      [27700, 27950, 'V', 'V'],
      [27950, 28000, 'V', 'O'],
      [28000, 1e9, 'V', 'V'],
    ],
    crowds: [{ s: 150, side: -1, n: 12 }, { s: 960, side: -1, n: 12 }, { s: 2910, side: -1, n: 12 }, { s: 3450, side: -1, n: 12 }, { s: 5390, side: -1, n: 12 }, { s: 6990, side: -1, n: 12 }, { s: 8140, side: -1, n: 12 }, { s: 10374, side: -1, n: 14 }, { s: 10700, side: -1, n: 12 }, { s: 12326, side: -1, n: 14 }, { s: 13868, side: -1, n: 12 }, { s: 17990, side: -1, n: 14 }, { s: 19400, side: -1, n: 12 }, { s: 22400, side: 1, n: 12 }, { s: 24728, side: -1, n: 12 }, { s: 26695, side: 1, n: 12 }, { s: 27760, side: -1, n: 14 }, { s: 27980, side: -1, n: 12 }],
    marshals: [395, 2915, 5389, 6988, 8140, 10374, 11547, 12326, 13188, 15661, 17969, 20598, 22323, 24728, 26695, 27470, 27779],
    spireEN: [585497.7, 6489116.1, 34], // (step 73) Suure-Jaani church, 180 m from the end, where SS4 has it (its tower and spire over the town at the finish)
    // (step 73) the Lemmjõgi under Võlli sild (ETAK 'Sild' + the river's centre line, chained over the dam 23 m downstream; ~5 m wide there)
    river: { s: 17849, exact: true, w: 6, name: 'Lemmjõgi', via: [[194, 54], [187, 46], [156, 24], [127, 47], [99, 59], [71, 30], [38, 7], [0, 0], [-39, -8], [-34, -25], [-38, -25], [-72, -46], [-86, -36], [-96, -55], [-129, -72], [-168, -72], [-196, -83]] },
    ads: [[300, 1, 'uuskruus'], [10420, -1, 'kartul'], [12400, 1, 'vastemoisa'], [27500, -1, 'summuti']],
    signs: [[28188, -1, 'giveway', '']], // the give-way sign at the Viljandi road (his video's last frame); the village / town signs and bus stops come from src/geo/objects.js (step 74)
    villages: [{ s: 100, name: 'Metsküla', noClear: true }, { s: 3450, name: 'Ivaski', noClear: true }, { s: 5400, name: 'Lemmakõnnu', noClear: true }, { s: 10700, name: 'Ilbaku', noClear: true },
      { s: 11720, name: 'Kildu', noClear: true }, { s: 18900, name: 'Võlli', noClear: true }, { s: 22450, name: 'Arjadi', noClear: true }, { s: 26500, name: 'Ängi', noClear: true }, { s: 27900, name: 'Suure-Jaani', noClear: true }],
  },
];

// A stage whose route was corrected after its notes were written keeps the notes in the old distances and gives `sMap`
// ([[old s, new s], ...], the same spots on the old and the new road). Every distance in the notes is converted here, once.
function remapStage(ST) {
  const M = ST.sMap; if (!M || ST._remapped) return;
  const f = (s) => {
    if (!(s < 1e8)) return s; // (1e9 = 'to the end')
    if (s <= M[0][0]) return s;
    for (let k = 1; k < M.length; k++) if (s <= M[k][0]) return Math.round(M[k - 1][1] + (M[k][1] - M[k - 1][1]) * (s - M[k - 1][0]) / (M[k][0] - M[k - 1][0]));
    const a = M[M.length - 2], b = M[M.length - 1]; return Math.round(b[1] + (s - b[0]) * (b[1] - a[1]) / (b[0] - a[0]));
  };
  for (const k of ['startS', 'finishS', 'gate', 'railx']) if (typeof ST[k] === 'number' && ST[k]) ST[k] = f(ST[k]);
  for (const k of ['splits', 'marshals']) if (ST[k]) ST[k] = ST[k].map(f);
  for (const k of ['surfaces']) if (ST[k]) ST[k] = ST[k].map((r) => [f(r[0])].concat(r.slice(1)));
  for (const k of ['zones', 'lines', 'poles', 'villageFill']) // ('ditches' are written in the corrected distances already: not remapped)
    if (ST[k]) ST[k] = ST[k].map((r) => [f(r[0]), f(r[1])].concat(r.slice(2)));
  for (const k of ['ponds', 'crowds', 'villages', 'buildings']) if (ST[k]) for (const o of ST[k]) o.s = f(o.s);
  for (const k of ['walls']) if (ST[k]) for (const o of ST[k]) { o.s0 = f(o.s0); o.s1 = f(o.s1); }
  for (const k of ['river', 'tower', 'chimney', 'spire']) if (ST[k]) ST[k].s = f(ST[k].s);
  if (ST.ads) ST.ads = ST.ads.map((a) => [f(a[0])].concat(a.slice(1)));
  if (ST.signs) ST.signs = ST.signs.map((a) => [f(a[0])].concat(a.slice(1)));
  if (ST.finishNew) ST.finishS = ST.finishNew;
  ST._remapped = true; ST.sOld = f; // (kept for tools: old distance -> new)
}
for (const ST of STAGES) remapStage(ST);

// (step 92, 19 Dec 2026) RALLY TARTU: the second rally of the Sauga Rally, in and around Tartu. Ats: 'select stage routes ... and build the stages', places that
// matter to him (pins at Raadi, Vahi and Lähte, the schools in Kõrveküla and Lähte, Tähtvere and Maaülikool, Karlova and Tähe, the
// observatory, the town hall). Routes drafted by Claude on the ETAK road graph (tools/stagegeo/fetch_stage.py + gen_stage.py, the same
// open-data pipeline as SS5 / SS6). Appended to STAGES (src/rallies.js puts every non-Uru stage in Rally Tartu, in this order).
const TARTU_STAGES = [
  {
    id: 'tartu1', rally: 'tartu', hour: 16.3, light: 'Evening · low sun', short: 'SS1', name: 'Raadi', title: 'Rally Tartu SS1 - Raadi', place: 'Raadi airfield - Estonian National Museum (ERM), Tartu', km: 5.57,
    desc: 'The opening stage, as Rally Estonia starts at Raadi: from the Raadi streets onto the old airfield, flat out down the 80 m wide concrete runway, the connector and Lennuvälja tee, a short gravel link and the old runway that rises into the roof of the ERM, the finish in front of the museum',
    // (step 92) the route: his Raadi pin (Nõlvakaare tänav), Ermi tänav, the runway (ETAK 'Muu tee', 80 m: driven down its clear north lane,
    // 24 m north of its centre line, as the aerial photo shows sand and gravel heaps and parked lorries on the rest), the connector south, Lennuvälja tee,
    // Raadiraja tänav and a gravel link ('Kruuskate'), the old runway (70 m) towards ERM. Heights: the 1 m LiDAR ground (sheets 54754 / 54763, 56.9-73.6 m);
    // trees: the 1 m nDSM (20 sheets); roofs: the orthophoto; the concrete: ETAK road widths (`paved`, tools/stagegeo/paved.py); ERM drawn
    // by stagefx.js (`ermEN`, ETAK's footprint, its generic house dropped). Distances below along the ETAK line; `sMap` -> the game road.
    sMap: [[0, 0], [508, 507], [1421, 1416], [2039, 2033], [2681, 2672], [3242, 3233], [3792, 3781], [4314, 4300], [4896, 4881], [5454, 5438], [6025, 6006], [6055, 6037]],
    geo: GEO_TARTU1,
    paved: PAVED_TARTU1,
    pavedSand: SAND_TARTU1,     // the sand and gravel heaps the runway stores now (the aerial photo; the LiDAR ground over the concrete)
    ermEN: [660711.5, 6476181, 660390.5, 6476028, 71, 15], // ERM: the low end (where the old runway runs into its roof), the high end (the glass front), width, height
    houseCell: 512,
    pts: [
      [58.407841, 26.754057, 60.71], [58.408153, 26.752902, 60.27], [58.40836, 26.752116, 60.03], [58.408371, 26.752037, 60.04],
      [58.408371, 26.751988, 60.06], [58.408362, 26.75194, 60.05], [58.408343, 26.751897, 60.04], [58.408298, 26.751833, 60.04],
      [58.40676, 26.750322, 60.4], [58.406604, 26.751013, 60.54], [58.40634, 26.752144, 60.86], [58.406221, 26.752612, 60.17],
      [58.406192, 26.752745, 60.49], [58.406153, 26.752952, 60.46], [58.406074, 26.753302, 60.45], [58.406012, 26.753612, 60.49],
      [58.405952, 26.753969, 60.53], [58.405905, 26.754295, 60.62], [58.405863, 26.754729, 60.61], [58.405275, 26.754584, 60.04],
      [58.404918, 26.754519, 60.53], [58.40505, 26.751814, 60.0], [58.404969, 26.751783, 60.08], [58.404854, 26.760836, 61.44],
      [58.404829, 26.763295, 61.81], [58.404827, 26.763503, 61.85], [58.40483, 26.764578, 62.0], [58.404754, 26.77142, 64.87],
      [58.404727, 26.775985, 65.84], [58.404661, 26.779847, 66.19], [58.404632, 26.782388, 65.81], [58.403452, 26.782331, 65.84],
      [58.402516, 26.782284, 66.13], [58.401601, 26.78227, 65.63], [58.400747, 26.782238, 65.68], [58.400219, 26.782253, 65.48],
      [58.399592, 26.782293, 65.48], [58.399136, 26.782314, 65.61], [58.398936, 26.782376, 65.86], [58.398241, 26.782423, 66.39],
      [58.397875, 26.782426, 66.14], [58.39765, 26.782381, 65.94], [58.397406, 26.782444, 65.76], [58.397399, 26.781409, 64.98],
      [58.397359, 26.77848, 63.15], [58.397336, 26.77722, 62.9], [58.397319, 26.774493, 62.45], [58.397258, 26.768943, 62.37],
      [58.397267, 26.768307, 62.4], [58.398002, 26.768413, 62.66], [58.398871, 26.76845, 63.1], [58.399183, 26.768399, 63.23],
      [58.399535, 26.768307, 63.29], [58.399908, 26.76811, 63.45], [58.400524, 26.7677, 64.16], [58.400491, 26.767471, 64.09],
      [58.400344, 26.766673, 63.66], [58.399805, 26.76432, 62.36], [58.398396, 26.758025, 60.52], [58.397848, 26.755529, 60.07],
      [58.397098, 26.752248, 58.91], [58.39676, 26.7507, 57.83], [58.396463, 26.750949, 57.51], [58.396433, 26.750838, 57.44],
      [58.396067, 26.749226, 57.68], [58.395655, 26.747387, 56.98], [58.395507, 26.746946, 56.91],
    ],
    runout: 1,                  // (the route ends beside ERM's wall: no straight run-out)
    shelters: true,             // (step 93) bus shelters at the stops (objects.js: Nõlvakaare)
    halfW: 3.4,                 // ETAK widths: Raadi streets 8 m, Lennuvälja tee 6 m (the runways are drawn as concrete either side)
    startS: 5,
    finishS: 5590,              // the flying finish on the old runway, 230 m before ERM's low end: the stop is on the concrete
    splits: [2681, 4311],       // the end of the runway; the gravel link
    corridor: 380,
    surfaces: [[0, 'tarmac'], [4311, 'gravel'], [4685, 'tarmac']], // ETAK: all 'Püsikate' but Raadiraja tänav and the link to the old runway ('Kruuskate')
    zones: [
      [0, 50, 'V', 'Y'],
      [50, 100, 'V', 'V'],
      [100, 200, 'Y', 'Y'],
      [200, 250, 'V', 'Y'],
      [250, 450, 'Y', 'Y'],
      [450, 500, 'V', 'Y'],
      [500, 3150, 'O', 'O'],
      [3150, 3200, 'B', 'B'],
      [3200, 3250, 'O', 'B'],
      [3250, 3300, 'B', 'F'],
      [3300, 3500, 'O', 'O'],
      [3500, 3600, 'F', 'O'],
      [3600, 3700, 'F', 'F'],
      [3700, 3750, 'B', 'F'],
      [3750, 3800, 'O', 'F'],
      [3800, 3850, 'B', 'F'],
      [3850, 3900, 'B', 'O'],
      [3900, 4000, 'B', 'F'],
      [4000, 4050, 'O', 'F'],
      [4050, 4150, 'B', 'F'],
      [4150, 4200, 'F', 'B'],
      [4200, 4300, 'F', 'O'],
      [4300, 4450, 'O', 'O'],
      [4450, 4500, 'O', 'F'],
      [4500, 5500, 'O', 'O'],
      [5500, 5650, 'O', 'Y'],
      [5650, 5700, 'O', 'V'],
      [5700, 5850, 'O', 'O'],
      [5850, 5950, 'O', 'V'],
      [5950, 6050, 'O', 'Y'],
      [6050, 1e9, 'O', 'O']
    ],
    crowds: [{ s: 520, side: -1, n: 14 }, { s: 1650, side: 1, n: 12 }, { s: 2640, side: -1, n: 14 }, { s: 3480, side: 1, n: 12 }, { s: 4330, side: -1, n: 12 }, { s: 5000, side: 1, n: 14 }, { s: 5470, side: -1, n: 16 }],
    marshals: [319, 891, 2681, 3056, 3487, 4311, 4685, 5454],
    villages: [{ s: 150, name: 'Raadi', noClear: true }],
  },
  {
    id: 'tartu2', rally: 'tartu', hour: 10.2, light: 'Morning', short: 'SS2', name: 'Vahi', title: 'Rally Tartu SS2 - Vahi', place: 'Vahi - Kõrveküla school, Tartu vald', km: 9.12,
    desc: 'North of the town: out of the Vahi streets, across the Jõgeva road, then six kilometres of narrow gravel - Vahi tee through the fields, Vahi - Pärna into the forest past the lake, Allika and Metsaveere tee through Lombi - and onto Kooli tänav, past the Kõrveküla blocks to the school.',
    // (step 93) the route (stages/t2/t2.gpx, drafted on the ETAK roads, stages/tartu_plan): his Vahi pin, Mõlla tn, Müta tn, across the
    // Tartu-Jõgeva-Aravete tee, Viinapruuli tn, Vahi tee (gravel), Vahi - Pärna, Allika tee, Metsaveere tee, Kooli tn to Kõrveküla school.
    // Heights: the 1 m LiDAR ground (sheets 54754 / 54852 / 54763 / 54861, 35.8-58.6 m); trees: the 1 m nDSM (23 sheets); roofs: the orthophoto;
    // the 4-storey blocks on Kooli tn: his panel-block model (`blocks`); bus stops + shelters: objects.js. Distances along the ETAK line; `sMap` -> the game road.
    sMap: [[0, 0], [512, 511], [1254, 1250], [1757, 1753], [2300, 2295], [2822, 2816], [3428, 3420], [4015, 4007], [4552, 4542], [5171, 5160], [5767, 5755], [6269, 6256], [6914, 6900], [7435, 7419], [7941, 7924], [8482, 8464], [8999, 8979], [9373, 9352]],
    geo: GEO_TARTU2,
    houseCell: 512,
    pts: [
      [58.413653, 26.701564, 35.77],
      [58.413689, 26.702347, 36.88],
      [58.413717, 26.702563, 37.31],
      [58.414042, 26.702543, 37.79],
      [58.414239, 26.702496, 38.02],
      [58.414414, 26.702426, 38.13],
      [58.414636, 26.702321, 38.26],
      [58.415187, 26.702095, 39.19],
      [58.415459, 26.701972, 39.87],
      [58.415556, 26.701937, 40.08],
      [58.415614, 26.701937, 40.16],
      [58.415645, 26.701948, 40.17],
      [58.415695, 26.701982, 40.19],
      [58.415827, 26.702089, 40.36],
      [58.415979, 26.702225, 40.66],
      [58.416089, 26.702285, 40.87],
      [58.416218, 26.702323, 41.04],
      [58.416272, 26.702327, 41.14],
      [58.416327, 26.702317, 41.27],
      [58.416383, 26.702298, 41.34],
      [58.416457, 26.702265, 41.39],
      [58.416661, 26.702153, 42.12],
      [58.416739, 26.702157, 42.6],
      [58.416924, 26.703055, 44.11],
      [58.417022, 26.703652, 46.05],
      [58.416909, 26.703773, 46.2],
      [58.417094, 26.704565, 45.23],
      [58.418855, 26.711295, 46.06],
      [58.419874, 26.715133, 48.55],
      [58.42011, 26.716006, 49.29],
      [58.420182, 26.716437, 49.47],
      [58.421813, 26.715442, 50.19],
      [58.423445, 26.714428, 49.96],
      [58.423631, 26.714324, 49.84],
      [58.423771, 26.714264, 49.75],
      [58.423907, 26.714225, 49.63],
      [58.424012, 26.71421, 49.53],
      [58.424127, 26.714208, 49.4],
      [58.424394, 26.714231, 49.2],
      [58.425911, 26.714397, 47.31],
      [58.42615, 26.714435, 47.04],
      [58.426356, 26.714479, 46.81],
      [58.426591, 26.714562, 46.55],
      [58.426806, 26.714649, 46.24],
      [58.427082, 26.714779, 45.87],
      [58.428575, 26.71552, 45.58],
      [58.428809, 26.715644, 45.67],
      [58.4295, 26.716041, 46.46],
      [58.430521, 26.716643, 46.45],
      [58.430897, 26.716874, 46.34],
      [58.431007, 26.716909, 46.36],
      [58.431126, 26.716887, 46.33],
      [58.431241, 26.716844, 46.34],
      [58.431431, 26.716693, 46.54],
      [58.431857, 26.716407, 47.01],
      [58.433035, 26.715592, 47.0],
      [58.433165, 26.715488, 47.0],
      [58.43566, 26.713745, 48.15],
      [58.436422, 26.713205, 48.42],
      [58.437087, 26.712773, 49.13],
      [58.438144, 26.712061, 49.69],
      [58.438516, 26.711801, 49.48],
      [58.43967, 26.710971, 49.03],
      [58.439772, 26.710924, 49.1],
      [58.439838, 26.710912, 49.13],
      [58.43998, 26.710938, 48.96],
      [58.440152, 26.710999, 48.51],
      [58.440471, 26.711086, 48.3],
      [58.44329, 26.711659, 47.75],
      [58.444074, 26.711833, 47.19],
      [58.444193, 26.711405, 46.71],
      [58.444253, 26.711266, 46.65],
      [58.444319, 26.71121, 46.51],
      [58.444398, 26.711218, 46.35],
      [58.444459, 26.711275, 46.29],
      [58.444502, 26.711376, 46.29],
      [58.444519, 26.711511, 46.3],
      [58.444507, 26.711629, 46.32],
      [58.444467, 26.711772, 46.44],
      [58.444413, 26.711899, 46.53],
      [58.444751, 26.71194, 45.29],
      [58.44547, 26.711945, 45.54],
      [58.446211, 26.711962, 46.09],
      [58.446471, 26.711985, 45.82],
      [58.446682, 26.712059, 45.81],
      [58.447457, 26.712505, 48.45],
      [58.447617, 26.712611, 48.78],
      [58.447741, 26.712715, 49.11],
      [58.44771, 26.712908, 49.12],
      [58.447689, 26.713107, 49.17],
      [58.447695, 26.713892, 48.97],
      [58.447731, 26.71519, 48.38],
      [58.447759, 26.716466, 48.04],
      [58.44775, 26.71666, 47.99],
      [58.447724, 26.716853, 47.94],
      [58.447676, 26.717061, 47.93],
      [58.447597, 26.717329, 47.97],
      [58.447525, 26.717528, 48.04],
      [58.447447, 26.717686, 48.1],
      [58.44737, 26.7178, 48.2],
      [58.44684, 26.718453, 49.34],
      [58.445328, 26.720407, 54.01],
      [58.444816, 26.721102, 54.55],
      [58.44446, 26.721566, 54.6],
      [58.443981, 26.722166, 54.7],
      [58.443726, 26.7225, 54.54],
      [58.443502, 26.722838, 54.3],
      [58.442926, 26.723786, 54.97],
      [58.442218, 26.724938, 54.73],
      [58.441137, 26.726725, 54.75],
      [58.440908, 26.72712, 54.9],
      [58.440817, 26.72733, 54.92],
      [58.44079, 26.727541, 54.98],
      [58.440814, 26.727731, 55.07],
      [58.441157, 26.728651, 56.72],
      [58.441313, 26.729109, 57.71],
      [58.441386, 26.72941, 58.04],
      [58.441485, 26.729914, 58.49],
      [58.441719, 26.731157, 58.27],
      [58.441817, 26.731726, 57.67],
      [58.441835, 26.73192, 57.38],
      [58.44137, 26.732267, 57.46],
      [58.440542, 26.732938, 56.51],
      [58.440309, 26.733131, 56.08],
      [58.439752, 26.733613, 54.9],
      [58.438533, 26.73464, 52.72],
      [58.438381, 26.734758, 52.51],
      [58.438215, 26.734859, 52.31],
      [58.438076, 26.73492, 52.23],
      [58.437703, 26.734987, 52.05],
      [58.437288, 26.735088, 51.78],
      [58.436766, 26.735195, 51.86],
      [58.434984, 26.735598, 50.48],
      [58.434148, 26.735758, 49.76],
      [58.433618, 26.735835, 49.37],
      [58.433479, 26.735877, 49.36],
      [58.433388, 26.735921, 49.39],
      [58.433326, 26.735991, 49.38],
      [58.433271, 26.736104, 49.4],
      [58.433214, 26.736306, 49.53],
      [58.432669, 26.738928, 49.42],
      [58.432608, 26.739176, 49.23],
      [58.432564, 26.739294, 49.02],
      [58.432499, 26.739391, 48.81],
      [58.432437, 26.739447, 48.65],
      [58.432352, 26.739494, 48.5],
      [58.432246, 26.739518, 48.38],
      [58.431501, 26.739503, 48.34],
      [58.431388, 26.739516, 48.48],
      [58.431244, 26.739543, 48.61],
      [58.431137, 26.73958, 48.66],
      [58.43105, 26.73962, 48.71],
      [58.430922, 26.739697, 48.82],
      [58.430706, 26.739861, 48.82],
      [58.429559, 26.740808, 49.18],
      [58.428652, 26.741598, 49.06],
      [58.428359, 26.741834, 49.15],
      [58.427719, 26.742371, 49.45],
      [58.427474, 26.742563, 49.61],
      [58.427399, 26.742607, 49.75],
      [58.427288, 26.742648, 50.01],
      [58.427215, 26.742651, 50.12],
      [58.427131, 26.742639, 50.22],
      [58.426802, 26.742522, 50.46],
      [58.42653, 26.742442, 50.62],
      [58.426476, 26.742945, 50.47],
      [58.426434, 26.743651, 49.85],
      [58.426286, 26.745534, 49.46],
      [58.42613, 26.747593, 49.04],
      [58.42603, 26.74904, 48.77],
      [58.425934, 26.750164, 49.1],
      [58.425896, 26.75042, 49.27],
      [58.425853, 26.750652, 49.42],
      [58.425731, 26.751185, 49.74],
      [58.425053, 26.754032, 51.26],
      [58.42482, 26.754976, 52.03],
      [58.424781, 26.755161, 52.17],
      [58.424664, 26.755574, 52.3],
      [58.424524, 26.756, 52.45],
      [58.424409, 26.756279, 52.42],
      [58.424092, 26.756998, 52.36],
      [58.42373, 26.757868, 52.72],
      [58.423667, 26.758051, 52.81],
      [58.423613, 26.758281, 52.93],
      [58.423575, 26.758562, 53.07],
      [58.423499, 26.759412, 53.53],
      [58.423446, 26.760414, 54.08],
      [58.423446, 26.760518, 54.13],
      [58.423495, 26.760562, 54.08],
      [58.423526, 26.760739, 54.02],
      [58.423686, 26.762061, 55.47],
      [58.423574, 26.763005, 56.02],
      [58.42375, 26.763074, 55.71],
      [58.423774, 26.76309, 55.68],
      [58.423881, 26.763418, 56.03],
      [58.423961, 26.763559, 57.64],
      [58.423994, 26.763587, 57.75]
    ],
    runout: 1,                  // (the data runs on 230 m past the finish, to the school)
    shelters: true,
    blocks: true,
    halfW: 3.0,                 // ETAK widths: Vahi streets 4-7 m, the gravel 4-6 m, Kooli tn 5-6 m
    startS: 5,
    finishS: 9140,              // the flying finish on Kooli tn at Lasteaia tn, before the school's 3 m paths
    splits: [2480, 6114],       // Vahi - Pärna; Allika tee -> Metsaveere tee
    corridor: 380,
    surfaces: [[0, 'tarmac'], [1338, 'gravel'], [8026, 'tarmac']], // ETAK: 'Püsikate' to Viinapruuli tn, 'Kruuskate' Vahi tee - Metsaveere tee, Kooli tn paved
    zones: [
      [0, 50, 'F', 'V'],
      [50, 100, 'O', 'V'],
      [100, 150, 'F', 'V'],
      [150, 200, 'Y', 'V'],
      [200, 300, 'V', 'V'],
      [300, 350, 'V', 'O'],
      [350, 450, 'V', 'V'],
      [450, 500, 'Y', 'V'],
      [500, 1000, 'O', 'O'],
      [1000, 1150, 'Y', 'O'],
      [1150, 2600, 'O', 'O'],
      [2600, 3200, 'F', 'F'],
      [3200, 3350, 'V', 'O'],
      [3350, 3400, 'F', 'O'],
      [3400, 3450, 'F', 'F'],
      [3450, 3500, 'F', 'V'],
      [3500, 4300, 'F', 'F'],
      [4300, 4950, 'O', 'F'],
      [4950, 5350, 'O', 'O'],
      [5350, 5400, 'F', 'V'],
      [5400, 5600, 'O', 'O'],
      [5600, 5800, 'F', 'O'],
      [5800, 5850, 'O', 'O'],
      [5850, 5950, 'O', 'F'],
      [5950, 6000, 'F', 'F'],
      [6000, 6050, 'O', 'F'],
      [6050, 6100, 'F', 'F'],
      [6100, 6150, 'Y', 'F'],
      [6150, 6200, 'V', 'F'],
      [6200, 6250, 'Y', 'F'],
      [6250, 6300, 'B', 'F'],
      [6300, 6400, 'O', 'F'],
      [6400, 6600, 'F', 'F'],
      [6600, 6700, 'O', 'F'],
      [6700, 6750, 'F', 'O'],
      [6750, 6950, 'O', 'O'],
      [6950, 7050, 'F', 'O'],
      [7050, 7100, 'O', 'O'],
      [7100, 7400, 'O', 'F'],
      [7400, 7800, 'O', 'O'],
      [7800, 7850, 'O', 'V'],
      [7850, 7900, 'O', 'Y'],
      [7900, 7950, 'O', 'V'],
      [7950, 8050, 'O', 'O'],
      [8050, 8100, 'O', 'V'],
      [8100, 8150, 'O', 'Y'],
      [8150, 8200, 'O', 'O'],
      [8200, 8300, 'V', 'O'],
      [8300, 8350, 'Y', 'O'],
      [8350, 8600, 'O', 'O'],
      [8600, 8650, 'O', 'Y'],
      [8650, 8750, 'O', 'V'],
      [8750, 8800, 'V', 'V'],
      [8800, 8850, 'Y', 'V'],
      [8850, 8900, 'V', 'Y'],
      [8900, 9000, 'V', 'V'],
      [9000, 9050, 'V', 'Y'],
      [9050, 9100, 'Y', 'V'],
      [9100, 9250, 'V', 'V'],
      [9250, 9300, 'Y', 'V'],
      [9300, 9350, 'V', 'V'],
      [9350, 1e9, 'Y', 'V']
    ],
    crowds: [{ s: 530, side: 1, n: 14 }, { s: 1360, side: 1, n: 12 }, { s: 2500, side: -1, n: 10 }, { s: 4600, side: 1, n: 12 }, { s: 6130, side: -1, n: 10 }, { s: 8050, side: 1, n: 12 }, { s: 9100, side: -1, n: 16 }],
    marshals: [512, 1338, 2480, 4586, 6114, 8026, 8801, 9140],
    villages: [{ s: 150, name: 'Vahi', noClear: true }, { s: 8250, name: 'Kõrveküla', noClear: true }],
  },
];
for (const ST of TARTU_STAGES) { remapStage(ST); STAGES.push(ST); }
