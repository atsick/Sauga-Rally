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
    id: 'sauga1', hour: 7.25, mist: 0.7, light: 'Morning mist', /* (29 Nov) time of day */ short: 'SS1', name: 'Uru', title: 'Sauga Rally SS1 - Uru', place: 'Tohvri, Viljandimaa', km: 7.12,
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
    id: 'sauga2', hour: 11, light: 'Late morning', /* (29 Nov) time of day */ short: 'SS2', name: 'Kõidama', title: 'Sauga Rally SS2 - Kõidama', place: 'Kõidama - Reegoldi - Olustvere, Viljandimaa', km: 11.50,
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
    id: 'sauga3', hour: 14.5, light: 'Afternoon', /* (29 Nov) time of day */ short: 'SS3', name: 'Suure-Jaani', title: 'Sauga Rally SS3 - Suure-Jaani', place: 'Kõidama - Lõhavere - Suure-Jaani, Viljandimaa', km: 5.37,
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
    id: 'sauga4', hour: 17.2, lamps: true, light: 'Sunset · headlights on', /* (29 Nov) time of day */ short: 'SS4', name: 'Vastemõisa', title: 'Sauga Rally SS4 - Vastemõisa', place: 'Suure-Jaani - Kobruvere - Vastemõisa, Viljandimaa', km: 11.10,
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
    id: 'sauga5', hour: 23.25, lamps: true, light: 'Night · headlights', /* (4 Dec) his choice: a night stage after SS4's sunset */ short: 'SS5', name: 'Metsküla-Kildu', title: 'Sauga Rally SS5 - Metsküla-Kildu', place: 'Vastemõisa - Lemmakõnnu - Ivaski - Metsküla, Viljandimaa', km: 11.42,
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
      [58.399494, 25.339229, 38.45], [58.399430, 25.339154, 38.37], [58.399322, 25.339111, 38.33], [58.398911, 25.339047, 39.78],
    ],
    halfW: 2.8,                 // ETAK widths: 6 m asphalt, 6-7 m gravel to Poolaka, 4-5 m after it, 3 m forest roads at the end
    runout: 4,                  // the route ends at the house (SS1's start spot): nothing straight on past it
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
  if (ST.finishNew) ST.finishS = ST.finishNew;
  ST._remapped = true; ST.sOld = f; // (kept for tools: old distance -> new)
}
for (const ST of STAGES) remapStage(ST);

