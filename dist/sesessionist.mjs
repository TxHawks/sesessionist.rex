// SE/SESSION/IST (MIT, see LICENSE). Generated from src/ by scripts/build.mjs; don't edit.
// Includes tui, Copyright 2026 Vercel, Inc. (Apache-2.0), and Unicode data: see THIRD_PARTY_NOTICES.md.

// src/main.ts
import { homedir as homedir3 } from "node:os";
import { resolve as resolve4 } from "node:path";

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/text/width-data.js
var zeroWidth = [
  768,
  879,
  1155,
  1161,
  1425,
  1469,
  1471,
  1471,
  1473,
  1474,
  1476,
  1477,
  1479,
  1479,
  1536,
  1541,
  1552,
  1562,
  1564,
  1564,
  1611,
  1631,
  1648,
  1648,
  1750,
  1757,
  1759,
  1764,
  1767,
  1768,
  1770,
  1773,
  1807,
  1807,
  1809,
  1809,
  1840,
  1866,
  1958,
  1968,
  2027,
  2035,
  2045,
  2045,
  2070,
  2073,
  2075,
  2083,
  2085,
  2087,
  2089,
  2093,
  2137,
  2139,
  2192,
  2193,
  2199,
  2207,
  2250,
  2306,
  2362,
  2362,
  2364,
  2364,
  2369,
  2376,
  2381,
  2381,
  2385,
  2391,
  2402,
  2403,
  2433,
  2433,
  2492,
  2492,
  2497,
  2500,
  2509,
  2509,
  2530,
  2531,
  2558,
  2558,
  2561,
  2562,
  2620,
  2620,
  2625,
  2626,
  2631,
  2632,
  2635,
  2637,
  2641,
  2641,
  2672,
  2673,
  2677,
  2677,
  2689,
  2690,
  2748,
  2748,
  2753,
  2757,
  2759,
  2760,
  2765,
  2765,
  2786,
  2787,
  2810,
  2815,
  2817,
  2817,
  2876,
  2876,
  2879,
  2879,
  2881,
  2884,
  2893,
  2893,
  2901,
  2902,
  2914,
  2915,
  2946,
  2946,
  3008,
  3008,
  3021,
  3021,
  3072,
  3072,
  3076,
  3076,
  3132,
  3132,
  3134,
  3136,
  3142,
  3144,
  3146,
  3149,
  3157,
  3158,
  3170,
  3171,
  3201,
  3201,
  3260,
  3260,
  3263,
  3263,
  3270,
  3270,
  3276,
  3277,
  3298,
  3299,
  3328,
  3329,
  3387,
  3388,
  3393,
  3396,
  3405,
  3405,
  3426,
  3427,
  3457,
  3457,
  3530,
  3530,
  3538,
  3540,
  3542,
  3542,
  3633,
  3633,
  3636,
  3642,
  3655,
  3662,
  3761,
  3761,
  3764,
  3772,
  3784,
  3790,
  3864,
  3865,
  3893,
  3893,
  3895,
  3895,
  3897,
  3897,
  3953,
  3966,
  3968,
  3972,
  3974,
  3975,
  3981,
  3991,
  3993,
  4028,
  4038,
  4038,
  4141,
  4144,
  4146,
  4151,
  4153,
  4154,
  4157,
  4158,
  4184,
  4185,
  4190,
  4192,
  4209,
  4212,
  4226,
  4226,
  4229,
  4230,
  4237,
  4237,
  4253,
  4253,
  4448,
  4607,
  4957,
  4959,
  5906,
  5908,
  5938,
  5939,
  5970,
  5971,
  6002,
  6003,
  6068,
  6069,
  6071,
  6077,
  6086,
  6086,
  6089,
  6099,
  6109,
  6109,
  6155,
  6159,
  6277,
  6278,
  6313,
  6313,
  6432,
  6434,
  6439,
  6440,
  6450,
  6450,
  6457,
  6459,
  6679,
  6680,
  6683,
  6683,
  6742,
  6742,
  6744,
  6750,
  6752,
  6752,
  6754,
  6754,
  6757,
  6764,
  6771,
  6780,
  6783,
  6783,
  6832,
  6877,
  6880,
  6891,
  6912,
  6915,
  6964,
  6964,
  6966,
  6970,
  6972,
  6972,
  6978,
  6978,
  7019,
  7027,
  7040,
  7041,
  7074,
  7077,
  7080,
  7081,
  7083,
  7085,
  7142,
  7142,
  7144,
  7145,
  7149,
  7149,
  7151,
  7153,
  7212,
  7219,
  7222,
  7223,
  7376,
  7378,
  7380,
  7392,
  7394,
  7400,
  7405,
  7405,
  7412,
  7412,
  7416,
  7417,
  7616,
  7679,
  8203,
  8207,
  8234,
  8238,
  8288,
  8292,
  8294,
  8303,
  8400,
  8432,
  11503,
  11505,
  11647,
  11647,
  11744,
  11775,
  12330,
  12333,
  12441,
  12442,
  42607,
  42610,
  42612,
  42621,
  42654,
  42655,
  42736,
  42737,
  43010,
  43010,
  43014,
  43014,
  43019,
  43019,
  43045,
  43046,
  43052,
  43052,
  43204,
  43205,
  43232,
  43249,
  43263,
  43263,
  43302,
  43309,
  43335,
  43345,
  43392,
  43394,
  43443,
  43443,
  43446,
  43449,
  43452,
  43453,
  43493,
  43493,
  43561,
  43566,
  43569,
  43570,
  43573,
  43574,
  43587,
  43587,
  43596,
  43596,
  43644,
  43644,
  43696,
  43696,
  43698,
  43700,
  43703,
  43704,
  43710,
  43711,
  43713,
  43713,
  43756,
  43757,
  43766,
  43766,
  44005,
  44005,
  44008,
  44008,
  44013,
  44013,
  55216,
  55295,
  64286,
  64286,
  65024,
  65039,
  65056,
  65071,
  65279,
  65279,
  65529,
  65531,
  66045,
  66045,
  66272,
  66272,
  66422,
  66426,
  68097,
  68099,
  68101,
  68102,
  68108,
  68111,
  68152,
  68154,
  68159,
  68159,
  68325,
  68326,
  68900,
  68903,
  68969,
  68973,
  69291,
  69292,
  69370,
  69375,
  69446,
  69456,
  69506,
  69509,
  69633,
  69633,
  69688,
  69702,
  69744,
  69744,
  69747,
  69748,
  69759,
  69761,
  69811,
  69814,
  69817,
  69818,
  69821,
  69821,
  69826,
  69826,
  69837,
  69837,
  69888,
  69890,
  69927,
  69931,
  69933,
  69940,
  70003,
  70003,
  70016,
  70017,
  70070,
  70078,
  70089,
  70092,
  70095,
  70095,
  70191,
  70193,
  70196,
  70196,
  70198,
  70199,
  70206,
  70206,
  70209,
  70209,
  70367,
  70367,
  70371,
  70378,
  70400,
  70401,
  70459,
  70460,
  70464,
  70464,
  70502,
  70508,
  70512,
  70516,
  70587,
  70592,
  70606,
  70606,
  70608,
  70608,
  70610,
  70610,
  70625,
  70626,
  70712,
  70719,
  70722,
  70724,
  70726,
  70726,
  70750,
  70750,
  70835,
  70840,
  70842,
  70842,
  70847,
  70848,
  70850,
  70851,
  71090,
  71093,
  71100,
  71101,
  71103,
  71104,
  71132,
  71133,
  71219,
  71226,
  71229,
  71229,
  71231,
  71232,
  71339,
  71339,
  71341,
  71341,
  71344,
  71349,
  71351,
  71351,
  71453,
  71453,
  71455,
  71455,
  71458,
  71461,
  71463,
  71467,
  71727,
  71735,
  71737,
  71738,
  71995,
  71996,
  71998,
  71998,
  72003,
  72003,
  72148,
  72151,
  72154,
  72155,
  72160,
  72160,
  72193,
  72202,
  72243,
  72248,
  72251,
  72254,
  72263,
  72263,
  72273,
  72278,
  72281,
  72283,
  72330,
  72342,
  72344,
  72345,
  72544,
  72544,
  72546,
  72548,
  72550,
  72550,
  72752,
  72758,
  72760,
  72765,
  72767,
  72767,
  72850,
  72871,
  72874,
  72880,
  72882,
  72883,
  72885,
  72886,
  73009,
  73014,
  73018,
  73018,
  73020,
  73021,
  73023,
  73029,
  73031,
  73031,
  73104,
  73105,
  73109,
  73109,
  73111,
  73111,
  73459,
  73460,
  73472,
  73473,
  73526,
  73530,
  73536,
  73536,
  73538,
  73538,
  73562,
  73562,
  78896,
  78912,
  78919,
  78933,
  90398,
  90409,
  90413,
  90415,
  92912,
  92916,
  92976,
  92982,
  94031,
  94031,
  94095,
  94098,
  94180,
  94180,
  113821,
  113822,
  113824,
  113827,
  118528,
  118573,
  118576,
  118598,
  119143,
  119145,
  119155,
  119170,
  119173,
  119179,
  119210,
  119213,
  119362,
  119364,
  121344,
  121398,
  121403,
  121452,
  121461,
  121461,
  121476,
  121476,
  121499,
  121503,
  121505,
  121519,
  122880,
  122886,
  122888,
  122904,
  122907,
  122913,
  122915,
  122916,
  122918,
  122922,
  123023,
  123023,
  123184,
  123190,
  123566,
  123566,
  123628,
  123631,
  124140,
  124143,
  124398,
  124399,
  124643,
  124643,
  124646,
  124646,
  124654,
  124655,
  124661,
  124661,
  125136,
  125142,
  125252,
  125258,
  917505,
  917505,
  917536,
  917631,
  917760,
  917999
];
var wide = [
  4352,
  4447,
  8986,
  8987,
  9001,
  9002,
  9193,
  9196,
  9200,
  9200,
  9203,
  9203,
  9725,
  9726,
  9748,
  9749,
  9776,
  9783,
  9800,
  9811,
  9855,
  9855,
  9866,
  9871,
  9875,
  9875,
  9889,
  9889,
  9898,
  9899,
  9917,
  9918,
  9924,
  9925,
  9934,
  9934,
  9940,
  9940,
  9962,
  9962,
  9970,
  9971,
  9973,
  9973,
  9978,
  9978,
  9981,
  9981,
  9989,
  9989,
  9994,
  9995,
  10024,
  10024,
  10060,
  10060,
  10062,
  10062,
  10067,
  10069,
  10071,
  10071,
  10133,
  10135,
  10160,
  10160,
  10175,
  10175,
  11035,
  11036,
  11088,
  11088,
  11093,
  11093,
  11904,
  11929,
  11931,
  12019,
  12032,
  12245,
  12272,
  12329,
  12334,
  12350,
  12353,
  12438,
  12443,
  12543,
  12549,
  12591,
  12593,
  12686,
  12688,
  12773,
  12783,
  12830,
  12832,
  12871,
  12880,
  42124,
  42128,
  42182,
  43360,
  43388,
  44032,
  55203,
  63744,
  64255,
  65040,
  65049,
  65072,
  65106,
  65108,
  65126,
  65128,
  65131,
  65281,
  65376,
  65504,
  65510,
  94176,
  94179,
  94192,
  94198,
  94208,
  101589,
  101631,
  101662,
  101760,
  101874,
  110576,
  110579,
  110581,
  110587,
  110589,
  110590,
  110592,
  110882,
  110898,
  110898,
  110928,
  110930,
  110933,
  110933,
  110948,
  110951,
  110960,
  111355,
  119552,
  119638,
  119648,
  119670,
  126980,
  126980,
  127183,
  127183,
  127374,
  127374,
  127377,
  127386,
  127488,
  127490,
  127504,
  127547,
  127552,
  127560,
  127568,
  127569,
  127584,
  127589,
  127744,
  127776,
  127789,
  127797,
  127799,
  127868,
  127870,
  127891,
  127904,
  127946,
  127951,
  127955,
  127968,
  127984,
  127988,
  127988,
  127992,
  128062,
  128064,
  128064,
  128066,
  128252,
  128255,
  128317,
  128331,
  128334,
  128336,
  128359,
  128378,
  128378,
  128405,
  128406,
  128420,
  128420,
  128507,
  128591,
  128640,
  128709,
  128716,
  128716,
  128720,
  128722,
  128725,
  128728,
  128732,
  128735,
  128747,
  128748,
  128756,
  128764,
  128992,
  129003,
  129008,
  129008,
  129292,
  129338,
  129340,
  129349,
  129351,
  129535,
  129648,
  129660,
  129664,
  129674,
  129678,
  129734,
  129736,
  129736,
  129741,
  129756,
  129759,
  129770,
  129775,
  129784,
  131072,
  196605,
  196608,
  262141
];
var ambiguous = [
  161,
  161,
  164,
  164,
  167,
  168,
  170,
  170,
  174,
  174,
  176,
  180,
  182,
  186,
  188,
  191,
  198,
  198,
  208,
  208,
  215,
  216,
  222,
  225,
  230,
  230,
  232,
  234,
  236,
  237,
  240,
  240,
  242,
  243,
  247,
  250,
  252,
  252,
  254,
  254,
  257,
  257,
  273,
  273,
  275,
  275,
  283,
  283,
  294,
  295,
  299,
  299,
  305,
  307,
  312,
  312,
  319,
  322,
  324,
  324,
  328,
  331,
  333,
  333,
  338,
  339,
  358,
  359,
  363,
  363,
  462,
  462,
  464,
  464,
  466,
  466,
  468,
  468,
  470,
  470,
  472,
  472,
  474,
  474,
  476,
  476,
  593,
  593,
  609,
  609,
  708,
  708,
  711,
  711,
  713,
  715,
  717,
  717,
  720,
  720,
  728,
  731,
  733,
  733,
  735,
  735,
  913,
  929,
  931,
  937,
  945,
  961,
  963,
  969,
  1025,
  1025,
  1040,
  1103,
  1105,
  1105,
  8208,
  8208,
  8211,
  8214,
  8216,
  8217,
  8220,
  8221,
  8224,
  8226,
  8228,
  8231,
  8240,
  8240,
  8242,
  8243,
  8245,
  8245,
  8251,
  8251,
  8254,
  8254,
  8308,
  8308,
  8319,
  8319,
  8321,
  8324,
  8364,
  8364,
  8451,
  8451,
  8453,
  8453,
  8457,
  8457,
  8467,
  8467,
  8470,
  8470,
  8481,
  8482,
  8486,
  8486,
  8491,
  8491,
  8531,
  8532,
  8539,
  8542,
  8544,
  8555,
  8560,
  8569,
  8585,
  8585,
  8592,
  8601,
  8632,
  8633,
  8658,
  8658,
  8660,
  8660,
  8679,
  8679,
  8704,
  8704,
  8706,
  8707,
  8711,
  8712,
  8715,
  8715,
  8719,
  8719,
  8721,
  8721,
  8725,
  8725,
  8730,
  8730,
  8733,
  8736,
  8739,
  8739,
  8741,
  8741,
  8743,
  8748,
  8750,
  8750,
  8756,
  8759,
  8764,
  8765,
  8776,
  8776,
  8780,
  8780,
  8786,
  8786,
  8800,
  8801,
  8804,
  8807,
  8810,
  8811,
  8814,
  8815,
  8834,
  8835,
  8838,
  8839,
  8853,
  8853,
  8857,
  8857,
  8869,
  8869,
  8895,
  8895,
  8978,
  8978,
  9312,
  9449,
  9451,
  9547,
  9552,
  9587,
  9600,
  9615,
  9618,
  9621,
  9632,
  9633,
  9635,
  9641,
  9650,
  9651,
  9654,
  9655,
  9660,
  9661,
  9664,
  9665,
  9670,
  9672,
  9675,
  9675,
  9678,
  9681,
  9698,
  9701,
  9711,
  9711,
  9733,
  9734,
  9737,
  9737,
  9742,
  9743,
  9756,
  9756,
  9758,
  9758,
  9792,
  9792,
  9794,
  9794,
  9824,
  9825,
  9827,
  9829,
  9831,
  9834,
  9836,
  9837,
  9839,
  9839,
  9886,
  9887,
  9919,
  9919,
  9926,
  9933,
  9935,
  9939,
  9941,
  9953,
  9955,
  9955,
  9960,
  9961,
  9963,
  9969,
  9972,
  9972,
  9974,
  9977,
  9979,
  9980,
  9982,
  9983,
  10045,
  10045,
  10102,
  10111,
  11094,
  11097,
  12872,
  12879,
  57344,
  63743,
  65533,
  65533,
  127232,
  127242,
  127248,
  127277,
  127280,
  127337,
  127344,
  127373,
  127375,
  127376,
  127387,
  127404,
  983040,
  1048573,
  1048576,
  1114109
];
var pictographic = [
  169,
  169,
  174,
  174,
  8252,
  8252,
  8265,
  8265,
  8482,
  8482,
  8505,
  8505,
  8596,
  8601,
  8617,
  8618,
  8986,
  8987,
  9e3,
  9e3,
  9167,
  9167,
  9193,
  9203,
  9208,
  9210,
  9410,
  9410,
  9642,
  9643,
  9654,
  9654,
  9664,
  9664,
  9723,
  9726,
  9728,
  9732,
  9742,
  9742,
  9745,
  9745,
  9748,
  9749,
  9752,
  9752,
  9757,
  9757,
  9760,
  9760,
  9762,
  9763,
  9766,
  9766,
  9770,
  9770,
  9774,
  9775,
  9784,
  9786,
  9792,
  9792,
  9794,
  9794,
  9800,
  9811,
  9823,
  9824,
  9827,
  9827,
  9829,
  9830,
  9832,
  9832,
  9851,
  9851,
  9854,
  9855,
  9874,
  9879,
  9881,
  9881,
  9883,
  9884,
  9888,
  9889,
  9895,
  9895,
  9898,
  9899,
  9904,
  9905,
  9917,
  9918,
  9924,
  9925,
  9928,
  9928,
  9934,
  9935,
  9937,
  9937,
  9939,
  9940,
  9961,
  9962,
  9968,
  9973,
  9975,
  9978,
  9981,
  9981,
  9986,
  9986,
  9989,
  9989,
  9992,
  9997,
  9999,
  9999,
  10002,
  10002,
  10004,
  10004,
  10006,
  10006,
  10013,
  10013,
  10017,
  10017,
  10024,
  10024,
  10035,
  10036,
  10052,
  10052,
  10055,
  10055,
  10060,
  10060,
  10062,
  10062,
  10067,
  10069,
  10071,
  10071,
  10083,
  10084,
  10133,
  10135,
  10145,
  10145,
  10160,
  10160,
  10175,
  10175,
  10548,
  10549,
  11013,
  11015,
  11035,
  11036,
  11088,
  11088,
  11093,
  11093,
  12336,
  12336,
  12349,
  12349,
  12951,
  12951,
  12953,
  12953,
  126980,
  126980,
  127020,
  127023,
  127124,
  127135,
  127151,
  127152,
  127168,
  127168,
  127183,
  127184,
  127222,
  127231,
  127344,
  127345,
  127358,
  127359,
  127374,
  127374,
  127377,
  127386,
  127406,
  127461,
  127489,
  127503,
  127514,
  127514,
  127535,
  127535,
  127538,
  127546,
  127548,
  127551,
  127561,
  127583,
  127590,
  127777,
  127780,
  127891,
  127894,
  127895,
  127897,
  127899,
  127902,
  127984,
  127987,
  127989,
  127991,
  127994,
  128e3,
  128253,
  128255,
  128317,
  128329,
  128334,
  128336,
  128359,
  128367,
  128368,
  128371,
  128378,
  128391,
  128391,
  128394,
  128397,
  128400,
  128400,
  128405,
  128406,
  128420,
  128421,
  128424,
  128424,
  128433,
  128434,
  128444,
  128444,
  128450,
  128452,
  128465,
  128467,
  128476,
  128478,
  128481,
  128481,
  128483,
  128483,
  128488,
  128488,
  128495,
  128495,
  128499,
  128499,
  128506,
  128591,
  128640,
  128709,
  128715,
  128722,
  128725,
  128741,
  128745,
  128745,
  128747,
  128752,
  128755,
  128767,
  128986,
  129023,
  129036,
  129039,
  129096,
  129103,
  129114,
  129119,
  129160,
  129167,
  129198,
  129199,
  129212,
  129215,
  129218,
  129231,
  129241,
  129279,
  129292,
  129338,
  129340,
  129349,
  129351,
  129535,
  129624,
  129631,
  129646,
  129791,
  130048,
  131069
];
var astralSpans = [
  66045,
  66045,
  0,
  66272,
  66272,
  0,
  66422,
  66426,
  0,
  68097,
  68099,
  0,
  68101,
  68102,
  0,
  68108,
  68111,
  0,
  68152,
  68154,
  0,
  68159,
  68159,
  0,
  68325,
  68326,
  0,
  68900,
  68903,
  0,
  68969,
  68973,
  0,
  69291,
  69292,
  0,
  69370,
  69375,
  0,
  69446,
  69456,
  0,
  69506,
  69509,
  0,
  69633,
  69633,
  0,
  69688,
  69702,
  0,
  69744,
  69744,
  0,
  69747,
  69748,
  0,
  69759,
  69761,
  0,
  69811,
  69814,
  0,
  69817,
  69818,
  0,
  69821,
  69821,
  0,
  69826,
  69826,
  0,
  69837,
  69837,
  0,
  69888,
  69890,
  0,
  69927,
  69931,
  0,
  69933,
  69940,
  0,
  70003,
  70003,
  0,
  70016,
  70017,
  0,
  70070,
  70078,
  0,
  70089,
  70092,
  0,
  70095,
  70095,
  0,
  70191,
  70193,
  0,
  70196,
  70196,
  0,
  70198,
  70199,
  0,
  70206,
  70206,
  0,
  70209,
  70209,
  0,
  70367,
  70367,
  0,
  70371,
  70378,
  0,
  70400,
  70401,
  0,
  70459,
  70460,
  0,
  70464,
  70464,
  0,
  70502,
  70508,
  0,
  70512,
  70516,
  0,
  70587,
  70592,
  0,
  70606,
  70606,
  0,
  70608,
  70608,
  0,
  70610,
  70610,
  0,
  70625,
  70626,
  0,
  70712,
  70719,
  0,
  70722,
  70724,
  0,
  70726,
  70726,
  0,
  70750,
  70750,
  0,
  70835,
  70840,
  0,
  70842,
  70842,
  0,
  70847,
  70848,
  0,
  70850,
  70851,
  0,
  71090,
  71093,
  0,
  71100,
  71101,
  0,
  71103,
  71104,
  0,
  71132,
  71133,
  0,
  71219,
  71226,
  0,
  71229,
  71229,
  0,
  71231,
  71232,
  0,
  71339,
  71339,
  0,
  71341,
  71341,
  0,
  71344,
  71349,
  0,
  71351,
  71351,
  0,
  71453,
  71453,
  0,
  71455,
  71455,
  0,
  71458,
  71461,
  0,
  71463,
  71467,
  0,
  71727,
  71735,
  0,
  71737,
  71738,
  0,
  71995,
  71996,
  0,
  71998,
  71998,
  0,
  72003,
  72003,
  0,
  72148,
  72151,
  0,
  72154,
  72155,
  0,
  72160,
  72160,
  0,
  72193,
  72202,
  0,
  72243,
  72248,
  0,
  72251,
  72254,
  0,
  72263,
  72263,
  0,
  72273,
  72278,
  0,
  72281,
  72283,
  0,
  72330,
  72342,
  0,
  72344,
  72345,
  0,
  72544,
  72544,
  0,
  72546,
  72548,
  0,
  72550,
  72550,
  0,
  72752,
  72758,
  0,
  72760,
  72765,
  0,
  72767,
  72767,
  0,
  72850,
  72871,
  0,
  72874,
  72880,
  0,
  72882,
  72883,
  0,
  72885,
  72886,
  0,
  73009,
  73014,
  0,
  73018,
  73018,
  0,
  73020,
  73021,
  0,
  73023,
  73029,
  0,
  73031,
  73031,
  0,
  73104,
  73105,
  0,
  73109,
  73109,
  0,
  73111,
  73111,
  0,
  73459,
  73460,
  0,
  73472,
  73473,
  0,
  73526,
  73530,
  0,
  73536,
  73536,
  0,
  73538,
  73538,
  0,
  73562,
  73562,
  0,
  78896,
  78912,
  0,
  78919,
  78933,
  0,
  90398,
  90409,
  0,
  90413,
  90415,
  0,
  92912,
  92916,
  0,
  92976,
  92982,
  0,
  94031,
  94031,
  0,
  94095,
  94098,
  0,
  94176,
  94179,
  2,
  94180,
  94180,
  0,
  94192,
  94198,
  2,
  94208,
  101589,
  2,
  101631,
  101662,
  2,
  101760,
  101874,
  2,
  110576,
  110579,
  2,
  110581,
  110587,
  2,
  110589,
  110590,
  2,
  110592,
  110882,
  2,
  110898,
  110898,
  2,
  110928,
  110930,
  2,
  110933,
  110933,
  2,
  110948,
  110951,
  2,
  110960,
  111355,
  2,
  113821,
  113822,
  0,
  113824,
  113827,
  0,
  118528,
  118573,
  0,
  118576,
  118598,
  0,
  119143,
  119145,
  0,
  119155,
  119170,
  0,
  119173,
  119179,
  0,
  119210,
  119213,
  0,
  119362,
  119364,
  0,
  119552,
  119638,
  2,
  119648,
  119670,
  2,
  121344,
  121398,
  0,
  121403,
  121452,
  0,
  121461,
  121461,
  0,
  121476,
  121476,
  0,
  121499,
  121503,
  0,
  121505,
  121519,
  0,
  122880,
  122886,
  0,
  122888,
  122904,
  0,
  122907,
  122913,
  0,
  122915,
  122916,
  0,
  122918,
  122922,
  0,
  123023,
  123023,
  0,
  123184,
  123190,
  0,
  123566,
  123566,
  0,
  123628,
  123631,
  0,
  124140,
  124143,
  0,
  124398,
  124399,
  0,
  124643,
  124643,
  0,
  124646,
  124646,
  0,
  124654,
  124655,
  0,
  124661,
  124661,
  0,
  125136,
  125142,
  0,
  125252,
  125258,
  0,
  126980,
  126980,
  6,
  127020,
  127023,
  5,
  127124,
  127135,
  5,
  127151,
  127152,
  5,
  127168,
  127168,
  5,
  127183,
  127183,
  6,
  127184,
  127184,
  5,
  127222,
  127231,
  5,
  127232,
  127242,
  3,
  127248,
  127277,
  3,
  127280,
  127337,
  3,
  127344,
  127345,
  7,
  127346,
  127357,
  3,
  127358,
  127359,
  7,
  127360,
  127373,
  3,
  127374,
  127374,
  6,
  127375,
  127376,
  3,
  127377,
  127386,
  6,
  127387,
  127404,
  3,
  127406,
  127461,
  5,
  127488,
  127488,
  2,
  127489,
  127490,
  6,
  127491,
  127503,
  5,
  127504,
  127513,
  2,
  127514,
  127514,
  6,
  127515,
  127534,
  2,
  127535,
  127535,
  6,
  127536,
  127537,
  2,
  127538,
  127546,
  6,
  127547,
  127547,
  2,
  127548,
  127551,
  5,
  127552,
  127560,
  2,
  127561,
  127567,
  5,
  127568,
  127569,
  6,
  127570,
  127583,
  5,
  127584,
  127589,
  2,
  127590,
  127743,
  5,
  127744,
  127776,
  6,
  127777,
  127777,
  5,
  127780,
  127788,
  5,
  127789,
  127797,
  6,
  127798,
  127798,
  5,
  127799,
  127868,
  6,
  127869,
  127869,
  5,
  127870,
  127891,
  6,
  127894,
  127895,
  5,
  127897,
  127899,
  5,
  127902,
  127903,
  5,
  127904,
  127946,
  6,
  127947,
  127950,
  5,
  127951,
  127955,
  6,
  127956,
  127967,
  5,
  127968,
  127984,
  6,
  127987,
  127987,
  5,
  127988,
  127988,
  6,
  127989,
  127989,
  5,
  127991,
  127991,
  5,
  127992,
  127994,
  6,
  127995,
  127999,
  2,
  128e3,
  128062,
  6,
  128063,
  128063,
  5,
  128064,
  128064,
  6,
  128065,
  128065,
  5,
  128066,
  128252,
  6,
  128253,
  128253,
  5,
  128255,
  128317,
  6,
  128329,
  128330,
  5,
  128331,
  128334,
  6,
  128336,
  128359,
  6,
  128367,
  128368,
  5,
  128371,
  128377,
  5,
  128378,
  128378,
  6,
  128391,
  128391,
  5,
  128394,
  128397,
  5,
  128400,
  128400,
  5,
  128405,
  128406,
  6,
  128420,
  128420,
  6,
  128421,
  128421,
  5,
  128424,
  128424,
  5,
  128433,
  128434,
  5,
  128444,
  128444,
  5,
  128450,
  128452,
  5,
  128465,
  128467,
  5,
  128476,
  128478,
  5,
  128481,
  128481,
  5,
  128483,
  128483,
  5,
  128488,
  128488,
  5,
  128495,
  128495,
  5,
  128499,
  128499,
  5,
  128506,
  128506,
  5,
  128507,
  128591,
  6,
  128640,
  128709,
  6,
  128715,
  128715,
  5,
  128716,
  128716,
  6,
  128717,
  128719,
  5,
  128720,
  128722,
  6,
  128725,
  128728,
  6,
  128729,
  128731,
  5,
  128732,
  128735,
  6,
  128736,
  128741,
  5,
  128745,
  128745,
  5,
  128747,
  128748,
  6,
  128749,
  128752,
  5,
  128755,
  128755,
  5,
  128756,
  128764,
  6,
  128765,
  128767,
  5,
  128986,
  128991,
  5,
  128992,
  129003,
  6,
  129004,
  129007,
  5,
  129008,
  129008,
  6,
  129009,
  129023,
  5,
  129036,
  129039,
  5,
  129096,
  129103,
  5,
  129114,
  129119,
  5,
  129160,
  129167,
  5,
  129198,
  129199,
  5,
  129212,
  129215,
  5,
  129218,
  129231,
  5,
  129241,
  129279,
  5,
  129292,
  129338,
  6,
  129340,
  129349,
  6,
  129351,
  129535,
  6,
  129624,
  129631,
  5,
  129646,
  129647,
  5,
  129648,
  129660,
  6,
  129661,
  129663,
  5,
  129664,
  129674,
  6,
  129675,
  129677,
  5,
  129678,
  129734,
  6,
  129735,
  129735,
  5,
  129736,
  129736,
  6,
  129737,
  129740,
  5,
  129741,
  129756,
  6,
  129757,
  129758,
  5,
  129759,
  129770,
  6,
  129771,
  129774,
  5,
  129775,
  129784,
  6,
  129785,
  129791,
  5,
  130048,
  131069,
  5,
  131072,
  196605,
  2,
  196608,
  262141,
  2,
  917505,
  917505,
  0,
  917536,
  917631,
  0,
  917760,
  917999,
  0,
  983040,
  1048573,
  3,
  1048576,
  1114109,
  3
];

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/text/width.js
var ZERO = 0;
var NARROW = 1;
var WIDE = 2;
var AMBIGUOUS = 3;
var PICTOGRAPHIC = 4;
var plane = new Uint8Array(65536).fill(NARROW);
var astralCount = astralSpans.length / 3;
function mark(table, kind) {
  for (let index = 0; index < table.length; index += 2) {
    const start = table[index] | 0;
    const end = table[index + 1] | 0;
    const last = end < 65535 ? end : 65535;
    if (kind === PICTOGRAPHIC) {
      for (let point = start; point <= last; point++) {
        plane[point] = plane[point] | PICTOGRAPHIC;
      }
    } else if (start <= last) {
      plane.fill(kind, start, last + 1);
    }
  }
}
mark(ambiguous, AMBIGUOUS);
mark(wide, WIDE);
mark(zeroWidth, ZERO);
mark(pictographic, PICTOGRAPHIC);
function kindOf(codePoint) {
  if (codePoint < 65536) {
    return plane[codePoint] | 0;
  }
  let low = 0;
  let high = astralCount - 1;
  while (low <= high) {
    const middle = low + high >> 1;
    const at = middle * 3;
    if (codePoint < astralSpans[at]) {
      high = middle - 1;
    } else if (codePoint > astralSpans[at + 1]) {
      low = middle + 1;
    } else {
      return astralSpans[at + 2] | 0;
    }
  }
  return NARROW;
}
function pointWidth(codePoint, ambiguousWidth) {
  const kind = kindOf(codePoint) & 3;
  if (kind === AMBIGUOUS) {
    return ambiguousWidth;
  }
  return kind;
}
function isPictographic(codePoint) {
  return (kindOf(codePoint) & PICTOGRAPHIC) !== 0;
}
function isRegionalIndicator(codePoint) {
  return codePoint >= 127462 && codePoint <= 127487;
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/text/text.js
var ZWJ = 8205;
var VS15 = 65038;
var VS16 = 65039;
var KEYCAP = 8419;
function isControl(codePoint) {
  return codePoint < 32 || codePoint >= 127 && codePoint <= 159;
}
function isSkinTone(codePoint) {
  return codePoint >= 127995 && codePoint <= 127999;
}
function isKeycapBase(codePoint) {
  return codePoint >= 48 && codePoint <= 57 || codePoint === 35 || codePoint === 42;
}
function sizeOf(codePoint) {
  return codePoint > 65535 ? 2 : 1;
}
function clusterAt(text2, index, ambiguousWidth = 1) {
  return scan(text2, index, ambiguousWidth);
}
function scan(text2, index, ambiguousWidth) {
  const first = text2.charCodeAt(index);
  if (first >= 32 && first < 127) {
    const next2 = index + 1 < text2.length ? text2.charCodeAt(index + 1) : 0;
    if (next2 < 768) {
      return (index + 1) * 4 + 1;
    }
  }
  if (first >= 160 && (first < 55296 || first > 57343)) {
    const following = index + 1 < text2.length ? text2.charCodeAt(index + 1) : 32;
    if ((following < 55296 || following > 57343) && pointWidth(following, 1) !== 0) {
      return (index + 1) * 4 + pointWidth(first, ambiguousWidth);
    }
  }
  return scanCluster(text2, index, ambiguousWidth);
}
function scanCluster(text2, index, ambiguousWidth) {
  const base = text2.codePointAt(index) ?? 0;
  let end = index + sizeOf(base);
  if (isControl(base)) {
    return end * 4 + 1;
  }
  let width = pointWidth(base, ambiguousWidth);
  const emoji = isPictographic(base);
  if (isRegionalIndicator(base)) {
    const next2 = text2.codePointAt(end) ?? 0;
    if (isRegionalIndicator(next2)) {
      return (end + 2) * 4 + 2;
    }
    return end * 4 + width;
  }
  while (end < text2.length) {
    const next2 = text2.codePointAt(end) ?? 0;
    if (next2 === VS16) {
      if (emoji) {
        width = 2;
      }
    } else if (next2 === VS15) {
      if (emoji) {
        width = 1;
      }
    } else if (next2 === KEYCAP) {
      if (isKeycapBase(base)) {
        width = 2;
      }
    } else if (next2 === ZWJ) {
      const joined2 = text2.codePointAt(end + 1) ?? 0;
      if (emoji && isPictographic(joined2)) {
        width = 2;
        end += 1 + sizeOf(joined2);
        continue;
      }
    } else if (isSkinTone(next2)) {
      if (!emoji) {
        break;
      }
      width = 2;
    } else if (pointWidth(next2, 1) !== 0 || isControl(next2)) {
      break;
    }
    end += sizeOf(next2);
  }
  return end * 4 + width;
}
function clusterEnd(packed) {
  return packed >> 2;
}
function clusterWidth(packed) {
  return packed & 3;
}
function isClusterStart(text2, at) {
  if (at <= 0) {
    return true;
  }
  const code2 = text2.charCodeAt(at);
  if (code2 < 128) {
    return true;
  }
  if (code2 >= 55296 && code2 <= 57343) {
    return false;
  }
  if (code2 === ZWJ || code2 === VS15 || code2 === VS16 || code2 === KEYCAP) {
    return false;
  }
  if (text2.charCodeAt(at - 1) === ZWJ) {
    return false;
  }
  return isControl(code2) || pointWidth(code2, 1) !== 0;
}
function clusterBoundary(text2, index) {
  if (index <= 0) {
    return 0;
  }
  if (index >= text2.length) {
    return text2.length;
  }
  if (isClusterStart(text2, index)) {
    return index;
  }
  let at = index - 1;
  while (at > 0 && !isClusterStart(text2, at)) {
    at--;
  }
  while (at < text2.length) {
    const end = clusterEnd(clusterAt(text2, at));
    if (index <= at) {
      return at;
    }
    if (index < end) {
      return end;
    }
    at = end;
  }
  return text2.length;
}
function isBreakingSpace(char) {
  return char === " " || char === "	" || char === "\n" || char === "\r";
}
function isCjkLetter(codePoint) {
  return codePoint >= 12353 && codePoint <= 12447 || codePoint >= 12449 && codePoint <= 12543 || codePoint >= 12784 && codePoint <= 12799 || codePoint >= 13312 && codePoint <= 19903 || codePoint >= 19968 && codePoint <= 40959 || codePoint >= 63744 && codePoint <= 64255 || codePoint >= 65382 && codePoint <= 65437 || codePoint >= 110592 && codePoint <= 110847 || codePoint >= 131072 && codePoint <= 262143;
}
function isClosing(codePoint) {
  switch (codePoint) {
    case 33:
    case 41:
    case 44:
    case 46:
    case 47:
    case 58:
    case 59:
    case 63:
    case 93:
    case 125:
    case 12289:
    case 12290:
    case 12293:
    case 12297:
    case 12299:
    case 12301:
    case 12303:
    case 12305:
    case 12309:
    case 12311:
    case 12313:
    case 12315:
    case 12316:
    case 12318:
    case 12319:
    case 12336:
    case 12337:
    case 12338:
    case 12339:
    case 12340:
    case 12341:
    case 12347:
    case 12349:
    case 12353:
    case 12355:
    case 12357:
    case 12359:
    case 12361:
    case 12387:
    case 12419:
    case 12421:
    case 12423:
    case 12430:
    case 12437:
    case 12438:
    case 12443:
    case 12444:
    case 12445:
    case 12446:
    case 12448:
    case 12449:
    case 12451:
    case 12453:
    case 12455:
    case 12457:
    case 12483:
    case 12515:
    case 12517:
    case 12519:
    case 12526:
    case 12533:
    case 12534:
    case 12539:
    case 12540:
    case 12541:
    case 12542:
    case 8217:
    case 8221:
    case 8229:
    case 8230:
    case 8252:
    case 8263:
    case 8264:
    case 8265:
    case 65281:
    case 65289:
    case 65292:
    case 65294:
    case 65306:
    case 65307:
    case 65311:
    case 65341:
    case 65373:
    case 65376:
    case 65377:
    case 65379:
    case 65380:
    case 65381:
    case 65383:
    case 65384:
    case 65385:
    case 65386:
    case 65387:
    case 65388:
    case 65389:
    case 65390:
    case 65391:
    case 65392:
    case 65438:
    case 65439:
      return true;
    default:
      return false;
  }
}
function isOpening(codePoint) {
  switch (codePoint) {
    case 40:
    case 91:
    case 123:
    case 8216:
    case 8220:
    case 8222:
    case 12296:
    case 12298:
    case 12300:
    case 12302:
    case 12304:
    case 12308:
    case 12310:
    case 12312:
    case 12314:
    case 12317:
    case 65288:
    case 65339:
    case 65371:
    case 65375:
    case 65378:
      return true;
    default:
      return false;
  }
}
function isGlue(codePoint) {
  return codePoint === 160 || codePoint === 8239 || codePoint === 8288 || codePoint === 65279;
}
function breaksBetweenCodes(first, last, next2) {
  if (first < 128 && last < 128 && next2 < 128) {
    return false;
  }
  if (isGlue(first) || isGlue(last) || isGlue(next2) || last === 8205 || next2 === 8205) {
    return false;
  }
  if (!isCjkLetter(first) && !isCjkLetter(next2)) {
    return false;
  }
  return !isClosing(next2) && !isOpening(first);
}
function breaksBetween(before2, after2) {
  const first = before2.codePointAt(0) ?? 0;
  const last = before2.length > 0 ? before2.charCodeAt(before2.length - 1) : 0;
  const next2 = after2.codePointAt(0) ?? 0;
  return breaksBetweenCodes(first, last, next2);
}
function widthOf(text2, ambiguousWidth = 1) {
  let width = 0;
  let index = 0;
  while (index < text2.length) {
    const packed = scan(text2, index, ambiguousWidth);
    width += clusterWidth(packed);
    index = clusterEnd(packed);
  }
  return width;
}
function wrap(text2, columns, ambiguousWidth = 1) {
  if (text2 === "") {
    return [];
  }
  const room2 = Math.max(1, columns);
  const lines = [];
  for (const paragraph of text2.split("\n")) {
    let line = "";
    let used = 0;
    let breakAt = 0;
    let breakUsed = 0;
    let previous = "";
    let index = 0;
    while (index < paragraph.length) {
      const packed = scan(paragraph, index, ambiguousWidth);
      const end = clusterEnd(packed);
      const cluster = paragraph.slice(index, end);
      index = end;
      if (isBreakingSpace(cluster)) {
        if (used + 1 > room2) {
          lines.push(line);
          line = "";
          used = 0;
          breakAt = 0;
          previous = "";
          continue;
        }
        line += " ";
        used += 1;
        breakAt = line.length;
        breakUsed = used;
        previous = "";
        continue;
      }
      const width = clusterWidth(packed);
      if (used > 0 && breaksBetween(previous, cluster)) {
        breakAt = line.length;
        breakUsed = used;
      }
      previous = cluster;
      if (used + width > room2 && breakAt > 0) {
        lines.push(line.slice(0, breakAt).trimEnd());
        line = line.slice(breakAt);
        used -= breakUsed;
        breakAt = 0;
      }
      if (used + width > room2 && used > 0) {
        lines.push(line);
        line = "";
        used = 0;
      }
      line += cluster;
      used += width;
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/cells/cells.js
var SPACE = 32;
var CLUSTER = 2147483648;
var CONTINUATION = 0;
var MAX_CELLS = 16777216;
function cellCount(value) {
  const size = Math.floor(value);
  if (!(size >= 0) || size > 2147483647) {
    return 0;
  }
  return size;
}
function createCells(columns, rows) {
  const width = cellCount(columns);
  const height = cellCount(rows);
  const total = width * height;
  const fits = total <= MAX_CELLS;
  const size = fits ? total : 0;
  const cells2 = {
    columns: fits ? width : 0,
    rows: fits ? height : 0,
    chars: new Uint32Array(size).fill(SPACE),
    styles: new Uint32Array(size),
    widths: new Uint8Array(size).fill(1),
    clusters: [],
    ambiguousWidth: 1
  };
  return cells2;
}
function pictureOf(codePoint) {
  if (codePoint === 9) {
    return SPACE;
  }
  if (codePoint < 32) {
    return 9216 + codePoint;
  }
  if (codePoint === 127) {
    return 9249;
  }
  return 65533;
}
function cellCodeOf(value) {
  if (!Number.isInteger(value) || value < 0 || value > 1114111) {
    return 65533;
  }
  if (value >= 55296 && value <= 57343) {
    return 65533;
  }
  return isControl(value) ? pictureOf(value) : value;
}
function blank(cells2, at, style) {
  cells2.chars[at] = SPACE;
  cells2.widths[at] = 1;
  cells2.styles[at] = style;
}
function release(cells2, at, rowStart, rowEnd) {
  if (cells2.widths[at] === 0 && at > rowStart) {
    blank(cells2, at - 1, cells2.styles[at - 1]);
  }
  if (cells2.widths[at] === 2 && at + 1 < rowEnd) {
    blank(cells2, at + 1, cells2.styles[at + 1]);
  }
}
function write(cells2, x, y, text2, style = 0, right = cells2.columns, left = 0) {
  let column = x | 0;
  const row = y | 0;
  const edge = Math.min(right | 0, cells2.columns);
  const origin = Math.max(left | 0, 0);
  if (row < 0 || row >= cells2.rows || column >= edge) {
    return column;
  }
  const rowStart = row * cells2.columns;
  const rowEnd = rowStart + cells2.columns;
  const chars = cells2.chars;
  const widths = cells2.widths;
  const styles = cells2.styles;
  const clusters = cells2.clusters;
  const ambiguous2 = cells2.ambiguousWidth;
  const length = text2.length;
  let index = 0;
  let unit = text2.charCodeAt(0);
  while (index < length && column < edge) {
    if (unit >= 32 && unit < 127 && column >= origin) {
      let next2 = index + 1 < length ? text2.charCodeAt(index + 1) : 0;
      while (unit >= 32 && unit < 127 && next2 < 128 && column < edge) {
        const at2 = rowStart + column;
        if (widths[at2] !== 1) {
          release(cells2, at2, rowStart, rowEnd);
        }
        chars[at2] = unit;
        widths[at2] = 1;
        styles[at2] = style;
        column++;
        index++;
        if (index === length) {
          return column;
        }
        unit = next2;
        next2 = index + 1 < length ? text2.charCodeAt(index + 1) : 0;
      }
      if (column >= edge) {
        break;
      }
    }
    const first = unit;
    const packed = scan(text2, index, ambiguous2);
    const end = clusterEnd(packed);
    const width = clusterWidth(packed);
    const start = index;
    index = end;
    unit = text2.charCodeAt(index);
    if (width === 0 || column < origin) {
      column += width;
      continue;
    }
    const at = rowStart + column;
    if (column + width > edge) {
      release(cells2, at, rowStart, rowEnd);
      blank(cells2, at, style);
      column = edge;
      continue;
    }
    if (widths[at] !== 1) {
      release(cells2, at, rowStart, rowEnd);
    }
    if (end === start + 1 && first >= 32 && first < 127) {
      chars[at] = first;
      widths[at] = 1;
      styles[at] = style;
      column += 1;
      continue;
    }
    const codePoint = text2.codePointAt(start) ?? SPACE;
    if (end - start === (codePoint > 65535 ? 2 : 1)) {
      const surrogate = codePoint >= 55296 && codePoint <= 57343;
      chars[at] = surrogate ? 65533 : isControl(codePoint) ? pictureOf(codePoint) : codePoint;
    } else {
      chars[at] = (CLUSTER | clusters.length) >>> 0;
      const slice2 = text2.slice(start, end);
      clusters.push(slice2.isWellFormed() ? slice2 : slice2.toWellFormed());
    }
    widths[at] = width;
    styles[at] = style;
    if (width === 2) {
      if (widths[at + 1] !== 1) {
        release(cells2, at + 1, rowStart, rowEnd);
      }
      chars[at + 1] = CONTINUATION;
      widths[at + 1] = 0;
      styles[at + 1] = style;
    }
    column += width;
  }
  return column;
}
function setCell(cells2, x, y, codePoint, style = 0) {
  const column = x | 0;
  const row = y | 0;
  if (column < 0 || row < 0 || column >= cells2.columns || row >= cells2.rows) {
    return;
  }
  const rowStart = row * cells2.columns;
  const at = rowStart + column;
  if (cells2.widths[at] !== 1) {
    release(cells2, at, rowStart, rowStart + cells2.columns);
  }
  cells2.chars[at] = cellCodeOf(codePoint);
  cells2.widths[at] = 1;
  cells2.styles[at] = style;
}
function fill(cells2, rect, style = 0) {
  const left = Math.max(0, rect.x | 0);
  const top = Math.max(0, rect.y | 0);
  const right = Math.min(cells2.columns, rect.x + rect.columns | 0);
  const bottom = Math.min(cells2.rows, rect.y + rect.rows | 0);
  const chars = cells2.chars;
  const widths = cells2.widths;
  const styles = cells2.styles;
  for (let row = top; row < bottom; row++) {
    const rowStart = row * cells2.columns;
    if (left >= right) {
      continue;
    }
    release(cells2, rowStart + left, rowStart, rowStart + cells2.columns);
    release(cells2, rowStart + right - 1, rowStart, rowStart + cells2.columns);
    const rowEnd = rowStart + right;
    for (let at = rowStart + left; at < rowEnd; at++) {
      chars[at] = SPACE;
      widths[at] = 1;
      styles[at] = style;
    }
  }
}
function clear(cells2) {
  cells2.chars.fill(SPACE);
  cells2.styles.fill(0);
  cells2.widths.fill(1);
  cells2.clusters.length = 0;
}
function cellText(cells2, at) {
  if (cells2.widths[at] === 0) {
    return "";
  }
  const value = cells2.chars[at] ?? 32;
  return value >= CLUSTER ? cells2.clusters[value - CLUSTER] ?? "�" : value > 1114111 ? "�" : String.fromCodePoint(value);
}
function rowText(cells2, y) {
  if (!(y >= 0) || y >= cells2.rows) {
    return "";
  }
  let text2 = "";
  const rowStart = (y | 0) * cells2.columns;
  for (let column = 0; column < cells2.columns; column++) {
    text2 += cellText(cells2, rowStart + column);
  }
  return text2;
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/terminal/terminal.js
import { writeSync } from "node:fs";

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/terminal/keys.js
var ESC = "\x1B";
var SS3 = "O";
var PASTE_START = "\x1B[200~";
var PASTE_END = "\x1B[201~";
var REPLY_OSC = "\x1B]";
var REPLY_APC = "\x1B_";
var tildeKeys = {
  "1": "home",
  "2": "insert",
  "3": "delete",
  "4": "end",
  "5": "pageup",
  "6": "pagedown",
  "7": "home",
  "8": "end",
  "11": "f1",
  "12": "f2",
  "13": "f3",
  "14": "f4",
  "15": "f5",
  "17": "f6",
  "18": "f7",
  "19": "f8",
  "20": "f9",
  "21": "f10",
  "23": "f11",
  "24": "f12"
};
var letterKeys = {
  A: "up",
  B: "down",
  C: "right",
  D: "left",
  H: "home",
  F: "end",
  P: "f1",
  Q: "f2",
  R: "f3",
  S: "f4"
};
function baseOf(name, text2) {
  if (name !== "char") {
    return name;
  }
  return text2 === " " ? "space" : text2.toLowerCase();
}
function key(name, text2 = "", modifiers = 0, event = "press", base = baseOf(name, text2)) {
  const bits = Math.max(0, modifiers - 1);
  return {
    name,
    text: text2,
    base,
    event,
    ctrl: (bits & 4) !== 0,
    alt: (bits & 2) !== 0,
    shift: (bits & 1) !== 0,
    newline: void 0,
    mouse: void 0,
    alone: false
  };
}
function newlineKey(modifiers, from, event = "press") {
  const item = key("newline", "", modifiers, event);
  item.newline = from;
  return item;
}
function controlKey(code2, alt) {
  const modifiers = alt ? 3 : 1;
  if (code2 === 13) {
    return alt ? newlineKey(modifiers, "cr") : key("enter");
  }
  if (code2 === 10) {
    return newlineKey(modifiers, "lf");
  }
  if (code2 === 9) {
    return key("tab", "", modifiers);
  }
  if (code2 === 127) {
    return key("backspace", "", modifiers);
  }
  if (code2 === 0) {
    return key("char", " ", alt ? 7 : 5);
  }
  return key("char", String.fromCharCode(code2 + 96), alt ? 7 : 5);
}
function fromCodePoint(code2, modifiers, event = "press", typed = "") {
  if (code2 === 13) {
    return modifiers > 1 ? newlineKey(modifiers, "cr", event) : key("enter", "", 1, event);
  }
  if (code2 === 9) {
    return key("tab", "", modifiers, event);
  }
  if (code2 === 27) {
    return key("escape", "", modifiers, event);
  }
  if (code2 === 127 || code2 === 8) {
    return key("backspace", "", modifiers, event);
  }
  const plain = String.fromCodePoint(code2);
  return key("char", typed || plain, modifiers, event, baseOf("char", plain));
}
var PRIVATE_START = 57344;
var PRIVATE_END = 63743;
var modifierKeys = {
  57441: "shift",
  57442: "ctrl",
  57443: "alt",
  57447: "shift",
  57448: "ctrl",
  57449: "alt"
};
var KEYPAD_TEXT = "0123456789./*-+";
var keypadKeys = {
  57414: "enter",
  57417: "left",
  57418: "right",
  57419: "up",
  57420: "down",
  57421: "pageup",
  57422: "pagedown",
  57423: "home",
  57424: "end",
  57425: "insert",
  57426: "delete"
};
function eventOf(field2) {
  const event = field2.split(":")[1];
  return event === "2" ? "repeat" : event === "3" ? "release" : "press";
}
function codeKey(parts, modifiers, event) {
  const code2 = parseInt((parts[0] ?? "").split(":")[0] ?? "", 10) || 0;
  const modifier = modifierKeys[code2];
  if (modifier) {
    return key(modifier, "", modifiers, event);
  }
  if (modifiers - 1 & 56) {
    return null;
  }
  if (code2 >= 57399 && code2 < 57399 + KEYPAD_TEXT.length) {
    return key("char", KEYPAD_TEXT[code2 - 57399] ?? "", modifiers, event);
  }
  const keypad = keypadKeys[code2];
  if (keypad) {
    return key(keypad, "", modifiers, event);
  }
  if (code2 >= PRIVATE_START && code2 <= PRIVATE_END || code2 > 1114111) {
    return null;
  }
  const typed = parts[2];
  let text2 = "";
  if (typed) {
    for (const unit of typed.split(":")) {
      const point = parseInt(unit, 10);
      if (point > 31 && point <= 1114111 && (point < PRIVATE_START || point > PRIVATE_END)) {
        text2 += String.fromCodePoint(point);
      }
    }
  }
  return fromCodePoint(code2, modifiers, event, text2);
}
var BUTTONS = ["left", "middle", "right", "none"];
var SCROLLS = ["scroll-up", "scroll-down", "scroll-left", "scroll-right"];
function mouseKey(params, final) {
  const parts = params.slice(1).split(";");
  const code2 = parseInt(parts[0] ?? "", 10);
  const x = parseInt(parts[1] ?? "", 10);
  const y = parseInt(parts[2] ?? "", 10);
  if (!(code2 >= 0 && code2 < 128 && x >= 1 && y >= 1) || final !== "M" && final !== "m") {
    return null;
  }
  const item = key("mouse", "", 1 + (code2 >> 2 & 7));
  const button = BUTTONS[code2 & 3] ?? "none";
  let action = final === "m" ? "release" : "press";
  if (code2 & 64) {
    action = SCROLLS[code2 & 3] ?? "scroll-up";
  } else if (code2 & 32) {
    action = button === "none" ? "move" : "drag";
  }
  item.mouse = { action, button: code2 & 64 ? "none" : button, x: x - 1, y: y - 1 };
  return item;
}
function csiKey(params, final) {
  if (params.startsWith("<")) {
    return mouseKey(params, final);
  }
  if (params === "" && (final === "I" || final === "O")) {
    return key(final === "I" ? "focus" : "blur");
  }
  if (params.startsWith("?")) {
    return null;
  }
  if (final === "t") {
    const report = params.split(";");
    if (report.length === 3 && /^[0-9]+$/.test(report[0] ?? "") && /^[0-9]+$/.test(report[1] ?? "") && /^[0-9]+$/.test(report[2] ?? "")) {
      return key("reply", `[${params}t`);
    }
    return null;
  }
  const parts = params.split(";");
  const modifiers = parseInt(parts[1] ?? "1", 10) || 1;
  const event = eventOf(parts[1] ?? "");
  if (final === "~") {
    if (parts[0] === "27" && parts.length >= 3) {
      const code2 = parseInt(parts[2] ?? "", 10) || 0;
      if (code2 <= 0 || code2 > 1114111 || code2 >= 55296 && code2 <= 57343 || code2 >= PRIVATE_START && code2 <= PRIVATE_END) {
        return null;
      }
      return fromCodePoint(code2, modifiers, event);
    }
    const name2 = tildeKeys[parts[0] ?? ""];
    return name2 ? key(name2, "", modifiers, event) : null;
  }
  if (final === "u") {
    return codeKey(parts, modifiers, event);
  }
  if (final === "Z") {
    return key("tab", "", 2, event);
  }
  const name = letterKeys[final];
  return name ? key(name, "", modifiers, event) : null;
}
function isTyped(item) {
  if (item.event === "release") {
    return false;
  }
  const name = item.name;
  return name !== "reply" && name !== "focus" && name !== "blur" && name !== "shift" && name !== "ctrl" && name !== "alt" && name !== "mouse";
}
function createKeyReader(options = {}) {
  const escapeDelay = options.escapeDelay ?? 25;
  const sequenceDelay = options.sequenceDelay ?? 250;
  let pasting = false;
  let pasted = "";
  let discarding = "";
  let held = "";
  let heldDelay = 0;
  let heldAlone = false;
  function holdFor(prefix, delay) {
    held = prefix;
    heldDelay = delay;
  }
  function read(input) {
    const keys = [];
    let chunk;
    if (held && !pasting && input.startsWith(ESC) && !held.startsWith(REPLY_OSC) && !held.startsWith(REPLY_APC)) {
      if (held === ESC) {
        chunk = held + input;
      } else if (held === ESC + ESC) {
        const escape = key("escape", "", 3);
        escape.alone = true;
        keys.push(escape);
        chunk = input;
      } else {
        chunk = input;
      }
    } else {
      chunk = held + input;
    }
    held = "";
    heldDelay = 0;
    heldAlone = false;
    let index = 0;
    while (index < chunk.length) {
      if (pasting) {
        const close = chunk.indexOf(PASTE_END, index);
        if (close < 0) {
          const tail = chunk.slice(index);
          let keep = 0;
          for (let size = Math.min(PASTE_END.length - 1, tail.length); size > 0; size--) {
            if (tail.endsWith(PASTE_END.slice(0, size))) {
              keep = size;
              break;
            }
          }
          pasted += tail.slice(0, tail.length - keep);
          if (keep > 0) {
            holdFor(tail.slice(tail.length - keep), 0);
          }
          break;
        }
        keys.push(key("paste", pasted + chunk.slice(index, close)));
        pasting = false;
        pasted = "";
        index = close + PASTE_END.length;
        continue;
      }
      if (discarding) {
        const st = chunk.indexOf("\x1B\\", index);
        const bell = discarding === "osc" ? chunk.indexOf("\x07", index) : -1;
        const close = st < 0 ? bell : bell < 0 ? st : Math.min(st, bell);
        if (close < 0) {
          if (chunk.length > index && chunk.endsWith(ESC)) {
            holdFor(ESC, sequenceDelay);
          }
          break;
        }
        discarding = "";
        index = close + (close === bell ? 1 : 2);
        continue;
      }
      if (chunk.startsWith(PASTE_START, index)) {
        pasting = true;
        index += PASTE_START.length;
        continue;
      }
      if (chunk.startsWith(REPLY_APC, index)) {
        const close = chunk.indexOf("\x1B\\", index);
        if (close < 0) {
          if (chunk.length - index < 4096) {
            holdFor(chunk.slice(index), sequenceDelay);
            break;
          }
          discarding = "apc";
          index += 2;
          continue;
        }
        keys.push(key("reply", chunk.slice(index + 2, close)));
        index = close + 2;
        continue;
      }
      if (chunk.startsWith(REPLY_OSC, index)) {
        const bell = chunk.indexOf("\x07", index);
        const st = chunk.indexOf("\x1B\\", index);
        const close = bell < 0 ? st : st < 0 ? bell : Math.min(bell, st);
        if (close < 0) {
          if (chunk.length - index < 256) {
            holdFor(chunk.slice(index), sequenceDelay);
            break;
          }
          discarding = "osc";
          index += 2;
          continue;
        }
        keys.push(key("reply", chunk.slice(index + 2, close)));
        index = close + (close === bell ? 1 : 2);
        continue;
      }
      const char = chunk[index];
      if (char === ESC) {
        const next2 = chunk[index + 1];
        const alt = next2 === ESC;
        const at = alt ? index + 1 : index;
        if (alt) {
          if (chunk.startsWith(PASTE_START, at) || chunk.startsWith(REPLY_OSC, at) || chunk.startsWith(REPLY_APC, at)) {
            keys.push(key("escape"));
            index = at;
            continue;
          }
        }
        const symbol = chunk[at + 1];
        if (symbol === "[" || symbol === "O") {
          let end = at + 2;
          while (end < chunk.length && chunk.charCodeAt(end) >= 48 && chunk.charCodeAt(end) <= 63) {
            end++;
          }
          while (end < chunk.length && chunk.charCodeAt(end) >= 32 && chunk.charCodeAt(end) <= 47) {
            end++;
          }
          if (end >= chunk.length) {
            if (chunk.length - index < 32) {
              holdFor(chunk.slice(index), sequenceDelay);
              break;
            }
            index = end;
            continue;
          }
          const parsed = csiKey(chunk.slice(at + 2, end), chunk[end] ?? "");
          if (parsed) {
            if (alt) {
              parsed.alt = true;
            }
            keys.push(parsed);
            index = end + 1;
            continue;
          }
          const point3 = chunk.codePointAt(end);
          const width = point3 !== void 0 && point3 > 65535 ? 2 : 1;
          if (!alt && point3 !== void 0 && end === at + 2 && point3 >= 32 && point3 !== 127) {
            keys.push(key("char", String.fromCodePoint(point3)));
          }
          index = end + width;
          continue;
        }
        if (symbol === void 0) {
          holdFor(chunk.slice(index), escapeDelay);
          break;
        }
        if (alt) {
          keys.push(key("escape", "", 3));
          index = at + 1;
          continue;
        }
        const code3 = symbol.charCodeAt(0);
        if (code3 < 32 || code3 === 127) {
          keys.push(controlKey(code3, true));
          index = at + 2;
          continue;
        }
        const point2 = chunk.codePointAt(at + 1) ?? code3;
        keys.push(key("char", String.fromCodePoint(point2), 3));
        index = at + 2 + (point2 > 65535 ? 1 : 0);
        continue;
      }
      const code2 = chunk.charCodeAt(index);
      if (code2 < 32 || code2 === 127) {
        keys.push(controlKey(code2, false));
        index += 1;
        continue;
      }
      const point = chunk.codePointAt(index) ?? code2;
      keys.push(key("char", String.fromCodePoint(point)));
      index += point > 65535 ? 2 : 1;
    }
    let typed = 0;
    for (const item of keys) {
      if (isTyped(item)) {
        typed++;
      }
    }
    if (typed + (held === ESC || held === ESC + ESC || held === ESC + SS3 ? 1 : 0) === 1) {
      for (const item of keys) {
        if (isTyped(item) && item.name !== "paste") {
          item.alone = true;
        }
      }
    }
    if (held === ESC || held === ESC + ESC || held === ESC + SS3) {
      heldAlone = typed === 0;
    }
    if (held && heldDelay === 0) {
      for (const item of flush()) {
        keys.push(item);
      }
    }
    return keys;
  }
  function flushDelay() {
    if (discarding) {
      return sequenceDelay;
    }
    return held ? heldDelay : 0;
  }
  function flush() {
    if (pasting) {
      return [];
    }
    if (discarding) {
      discarding = "";
      held = "";
      heldDelay = 0;
      heldAlone = false;
      return [];
    }
    if (!held) {
      return [];
    }
    const prefix = held;
    const alone = heldAlone;
    held = "";
    heldDelay = 0;
    heldAlone = false;
    if (prefix === ESC) {
      const escape = key("escape");
      escape.alone = alone;
      return [escape];
    }
    if (prefix === ESC + ESC) {
      const escape = key("escape", "", 3);
      escape.alone = alone;
      return [escape];
    }
    if (prefix === ESC + SS3) {
      const letter = key("char", "O", 4);
      letter.alone = alone;
      return [letter];
    }
    return [];
  }
  return { read, flush, flushDelay };
}
function matchesShortcut(item, shortcut) {
  const parts = shortcut.toLowerCase().split("+");
  const name = parts[parts.length - 1];
  const wants = (modifier) => parts.includes(modifier);
  if (wants("ctrl") !== item.ctrl || wants("alt") !== item.alt || wants("shift") !== item.shift) {
    return false;
  }
  if (item.name !== "char") {
    return item.name === name;
  }
  return item.text === " " ? name === "space" : item.text.toLowerCase() === name;
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/terminal/terminal.js
function plainOutput(env, isTTY) {
  return !isTTY || (env.TERM ?? "").toLowerCase() === "dumb";
}
var PASTE_ON = "\x1B[?2004h";
var PASTE_OFF = "\x1B[?2004l";
var inputFramed = true;
var ENTER = "\x1B[?1049h\x1B[?2004h\x1B[>1u\x1B[H\x1B[2J";
var LEAVE = "\x1B[0m\x1B[?25h\x1B[<u\x1B[?1007l\x1B[?2004l\x1B[?1049l";
var CURSOR_DEFAULT = "\x1B[0 q";
var ALT_SCROLL_ON = "\x1B[?1007h";
var ALT_SCROLL_OFF = "\x1B[?1007l";
var ENTER_INLINE = "\x1B[?2004h\x1B[>1u";
var LEAVE_INLINE = "\x1B[0m\x1B[?25h\x1B[<u\x1B[?2004l";
var FOCUS_ON = "\x1B[?1004h";
var FOCUS_OFF = "\x1B[?1004l";
var EVENTS_ON = "\x1B[<u\x1B[>27u" + FOCUS_ON;
var EVENTS_OFF = FOCUS_OFF;
var MOUSE_ON = ALT_SCROLL_OFF + "\x1B[?1003h\x1B[?1006h";
var MOUSE_CLICKS_ON = ALT_SCROLL_OFF + "\x1B[?1000h\x1B[?1006h";
var MOUSE_OFF = "\x1B[?1006l\x1B[?1003l\x1B[?1000l";
function mouseMode(setting) {
  if (setting === void 0 || setting === false) {
    return "off";
  }
  if (setting === true) {
    return "motion";
  }
  return setting.motion === false ? "clicks" : "motion";
}
var BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function base64(text2) {
  return base64Bytes(new TextEncoder().encode(text2));
}
function base64Bytes(bytes) {
  let out = "";
  for (let at = 0; at < bytes.length; at += 3) {
    const first = bytes[at] ?? 0;
    const second = bytes[at + 1] ?? 0;
    const third = bytes[at + 2] ?? 0;
    const group = first << 16 | second << 8 | third;
    out += BASE64[group >> 18 & 63] ?? "";
    out += BASE64[group >> 12 & 63] ?? "";
    out += at + 1 < bytes.length ? BASE64[group >> 6 & 63] ?? "" : "=";
    out += at + 2 < bytes.length ? BASE64[group & 63] ?? "" : "=";
  }
  return out;
}
function watch(name, handler) {
  try {
    process.on(name, handler);
  } catch {
  }
}
function unwatch(name, handler) {
  try {
    process.off(name, handler);
  } catch {
  }
}
var SIGNALS = [
  { name: "SIGHUP", code: 129 },
  { name: "SIGINT", code: 130 },
  { name: "SIGQUIT", code: 131 },
  { name: "SIGTERM", code: 143 }
];
var SIGNAL_TIMEOUT = 2e3;
var SUSPEND_RESTART = 100;
function bindTerminal(options) {
  const customInput = options.input;
  const customOutput = options.output;
  const reader = createKeyReader(options.keyDelays);
  const inline = options.inline ?? false;
  let mouse2 = inline ? "off" : mouseMode(options.mouse);
  const plain = options.plain ?? plainOutput(process.env, customOutput ? customOutput.isTTY === true : process.stdout.isTTY === true);
  let bound = false;
  let suspended = false;
  let pasteOn = false;
  let keeper = null;
  let restartTimer = null;
  let inputWatched = false;
  let resizeWatched = false;
  let lastSize = size();
  let terminating = false;
  let cellReport = null;
  let screenReport = null;
  const signals = SIGNALS.map(({ name, code: code2 }) => ({
    name,
    handler: () => {
      void terminate(code2, name);
    }
  }));
  function size() {
    if (customOutput) {
      return { columns: customOutput.columns || 80, rows: customOutput.rows || 24 };
    }
    return { columns: process.stdout.columns || 80, rows: process.stdout.rows || 24 };
  }
  function cellSize() {
    if (cellReport) {
      return cellReport;
    }
    if (!screenReport) {
      return null;
    }
    const screen = size();
    return {
      width: Math.max(1, Math.round(screenReport.width / screen.columns)),
      height: Math.max(1, Math.round(screenReport.height / screen.rows))
    };
  }
  function pixelSize() {
    if (screenReport) {
      return screenReport;
    }
    if (!cellReport) {
      return null;
    }
    const screen = size();
    return {
      width: cellReport.width * screen.columns,
      height: cellReport.height * screen.rows
    };
  }
  function reportPixels() {
    options.onPixels?.(cellSize(), pixelSize());
  }
  function askPixels() {
    if (!plain) {
      write2("\x1B[14t\x1B[16t");
    }
  }
  function readPixels(report) {
    const parts = report.slice(1, -1).split(";");
    if (parts.length !== 3) {
      return false;
    }
    const code2 = parseInt(parts[0] ?? "", 10);
    const height = parseInt(parts[1] ?? "", 10);
    const width = parseInt(parts[2] ?? "", 10);
    if (!(width > 0 && height > 0) || code2 !== 4 && code2 !== 6) {
      return false;
    }
    const found = { width, height };
    if (code2 === 6) {
      cellReport = found;
    } else {
      screenReport = found;
    }
    reportPixels();
    return true;
  }
  function write2(bytes) {
    if (customOutput) {
      customOutput.write(bytes);
    } else {
      process.stdout.write(bytes);
    }
  }
  function rawMode(on) {
    if (customInput) {
      if (customInput.isTTY && customInput.setRawMode) {
        customInput.setRawMode(on);
      }
    } else if (process.stdin.isTTY) {
      process.stdin.setRawMode(on);
    }
  }
  function frameInput(on) {
    if (customInput) {
      if (!customInput.write) {
        return false;
      }
      try {
        customInput.write(on ? PASTE_ON : PASTE_OFF);
        return true;
      } catch {
        return false;
      }
    }
    try {
      writeSync(process.stdin.fd, on ? PASTE_ON : PASTE_OFF);
      return true;
    } catch {
      return false;
    }
  }
  const decoder = new TextDecoder();
  let flushTimer = null;
  function scheduleFlush() {
    if (flushTimer !== null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    const delay = reader.flushDelay();
    if (delay > 0) {
      flushTimer = setTimeout(() => {
        flushTimer = null;
        if (bound) {
          deliver(reader.flush());
        }
      }, delay);
    }
  }
  function readReply(item) {
    return item.name === "reply" && item.text.startsWith("[") && item.text.endsWith("t") && readPixels(item.text);
  }
  function deliver(keys) {
    let kept = null;
    for (let index = 0; index < keys.length; index++) {
      if (readReply(keys[index])) {
        if (!kept) {
          kept = keys.slice(0, index);
        }
      } else if (kept) {
        kept.push(keys[index]);
      }
    }
    const out = kept ?? keys;
    if (out.length === 0) {
      return;
    }
    if (options.onKeys) {
      options.onKeys(out);
    } else {
      for (const item of out) {
        options.onKey(item);
      }
    }
  }
  const onData = (chunk) => {
    if (!bound) {
      return;
    }
    deliver(reader.read(decoder.decode(chunk, { stream: true })));
    scheduleFlush();
  };
  const onResize = () => {
    if (!bound) {
      return;
    }
    lastSize = size();
    screenReport = null;
    options.onResize?.(lastSize);
    reportPixels();
    askPixels();
  };
  function leave() {
    if (restartTimer !== null) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
    if (keeper !== null) {
      clearInterval(keeper);
      keeper = null;
    }
    if (!bound) {
      return;
    }
    bound = false;
    if (flushTimer !== null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (pasteOn) {
      frameInput(false);
      pasteOn = false;
    }
    inputFramed = true;
    if (!plain) {
      if (options.onRestore) {
        write2(options.onRestore());
      }
      write2(
        // Ends a synchronized update a signal caught in the middle of.
        "\x1B[?2026l" + (options.keyEvents ? EVENTS_OFF : mouse2 === "off" ? "" : FOCUS_OFF) + (mouse2 === "off" ? "" : MOUSE_OFF) + (inline ? LEAVE_INLINE : LEAVE)
      );
    }
    rawMode(false);
    if (customInput) {
      customInput.pause();
      if (inputWatched) {
        if (customInput.off) {
          customInput.off("data", onData);
          inputWatched = false;
        } else if (customInput.removeListener) {
          customInput.removeListener("data", onData);
          inputWatched = false;
        }
      }
    } else {
      process.stdin.pause();
    }
    if (customOutput && resizeWatched) {
      if (customOutput.off) {
        customOutput.off("resize", onResize);
        resizeWatched = false;
      } else if (customOutput.removeListener) {
        customOutput.removeListener("resize", onResize);
        resizeWatched = false;
      }
    }
    process.off("exit", onExit);
    unwatch("SIGCONT", onContinue);
    unwatch("SIGTSTP", suspend);
    process.off("uncaughtException", onCrash);
    for (const { name, handler } of signals) {
      unwatch(name, handler);
    }
  }
  function setMouse(setting) {
    const next2 = inline ? "off" : mouseMode(setting);
    if (next2 === mouse2) {
      return;
    }
    const previous = mouse2;
    mouse2 = next2;
    if (!bound || plain) {
      return;
    }
    if (!options.keyEvents && previous === "off" !== (next2 === "off")) {
      write2(next2 === "off" ? FOCUS_OFF : FOCUS_ON);
    }
    if (previous !== "off") {
      write2(MOUSE_OFF);
    }
    if (next2 === "motion") {
      write2(MOUSE_ON);
    } else if (next2 === "clicks") {
      write2(MOUSE_CLICKS_ON);
    } else {
      write2(ALT_SCROLL_ON);
    }
  }
  function enter() {
    bound = true;
    inputFramed = !plain;
    scheduleFlush();
    if (!plain) {
      write2((inline ? ENTER_INLINE : ENTER) + (options.keyEvents ? EVENTS_ON : mouse2 === "off" ? "" : FOCUS_ON) + (mouse2 === "motion" ? MOUSE_ON : mouse2 === "clicks" ? MOUSE_CLICKS_ON : inline ? "" : ALT_SCROLL_ON));
    } else {
      const inputTTY = customInput ? customInput.isTTY === true : process.stdin.isTTY === true;
      inputFramed = false;
      if (inputTTY) {
        pasteOn = frameInput(true);
      }
    }
    rawMode(true);
    if (customInput) {
      if (!inputWatched) {
        customInput.on("data", onData);
        inputWatched = true;
      }
      customInput.resume();
    } else {
      if (!inputWatched) {
        process.stdin.on("data", onData);
        inputWatched = true;
      }
      process.stdin.resume();
    }
    if (!plain) {
      if (customOutput) {
        if (customOutput.on && !resizeWatched) {
          customOutput.on("resize", onResize);
          resizeWatched = true;
        }
      } else if (!resizeWatched) {
        process.stdout.on("resize", onResize);
        resizeWatched = true;
      }
    }
    process.on("exit", onExit);
    watch("SIGCONT", onContinue);
    watch("SIGTSTP", suspend);
    process.on("uncaughtException", onCrash);
    for (const { name, handler } of signals) {
      watch(name, handler);
    }
    askPixels();
    reportPixels();
  }
  function restore() {
    leave();
  }
  async function terminate(code2, name) {
    if (terminating) {
      return;
    }
    terminating = true;
    try {
      options.onSignalStart?.();
    } catch {
    }
    leave();
    const timer = setTimeout(() => process.exit(code2), SIGNAL_TIMEOUT);
    try {
      await options.onSignal?.(name);
    } catch {
    }
    clearTimeout(timer);
    process.exit(code2);
  }
  const onExit = () => leave();
  function onCrash(error) {
    leave();
    process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}
`);
    process.exit(1);
  }
  function suspend() {
    if (!bound || suspended) {
      return;
    }
    suspended = true;
    leave();
    keeper = setInterval(() => {
    }, 1e3);
    watch("SIGCONT", onContinue);
    try {
      process.kill(process.pid, "SIGTSTP");
    } catch {
      suspended = false;
      if (keeper !== null) {
        clearInterval(keeper);
        keeper = null;
      }
      restart();
      return;
    }
    restartTimer = setTimeout(onContinue, SUSPEND_RESTART);
  }
  function restart() {
    enter();
    const next2 = size();
    if (next2.columns !== lastSize.columns || next2.rows !== lastSize.rows) {
      lastSize = next2;
      options.onResize?.(next2);
    }
    options.onResume?.();
  }
  function onContinue() {
    if (restartTimer !== null) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
    unwatch("SIGCONT", onContinue);
    if (!suspended) {
      return;
    }
    suspended = false;
    if (keeper !== null) {
      clearInterval(keeper);
      keeper = null;
    }
    restart();
  }
  enter();
  return {
    get columns() {
      return size().columns;
    },
    get rows() {
      return size().rows;
    },
    /** One cell's size in device pixels, or null when the terminal hasn't reported it. */
    get cellSize() {
      return cellSize();
    },
    /** The screen's size in device pixels, or null when the terminal hasn't reported it. */
    get pixelSize() {
      return pixelSize();
    },
    /** Writes bytes as they are: a renderer's frame. */
    write: (bytes) => write2(bytes),
    /**
     * Puts text on the system clipboard, through the terminal (OSC 52): it works over SSH too.
     * Some terminals ask first, or need it turned on.
     */
    copy: (text2) => {
      if (!plain) {
        write2(`\x1B]52;c;${base64(text2)}\x07`);
      }
    },
    /** Asks for the terminal's background color; the answer comes as a `reply` key. */
    askBackground: () => {
      if (!plain) {
        write2("\x1B]11;?\x1B\\");
      }
    },
    /** Changes how much of the mouse the terminal sends, while the app runs. */
    setMouse,
    /** Puts the terminal back and stops the process until it's continued. */
    suspend,
    restore
  };
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/cells/style.js
var BOLD = 1;
var DIM = 2;
var ITALIC = 4;
var UNDERLINE = 8;
var INVERSE = 16;
var STRIKETHROUGH = 32;
var DEFAULT_COLOR = -1;
var RGB = 16777216;
var PACKED = 2147483648;
var MOST_STYLES = 1 << 16;
var MOST_ALIASES = 1 << 13;
function unpack(value) {
  const red = value >> 10 & 31;
  const green = value >> 5 & 31;
  const blue = value & 31;
  return (red << 3 | red >> 2) << 16 | (green << 3 | green >> 2) << 8 | blue << 3 | blue >> 2;
}
function packedColor(id, background) {
  return unpack(background ? id & 32767 : id >>> 15 & 32767);
}
function hexDigit(code2) {
  if (code2 >= 48 && code2 <= 57) {
    return code2 - 48;
  }
  if (code2 >= 97 && code2 <= 102) {
    return code2 - 87;
  }
  if (code2 >= 65 && code2 <= 70) {
    return code2 - 55;
  }
  return -1;
}
function colorOf(color) {
  if (color === void 0 || color === "default") {
    return DEFAULT_COLOR;
  }
  if (typeof color === "number") {
    return Math.max(0, Math.min(255, color | 0));
  }
  if (color.length !== 7 || color.charCodeAt(0) !== 35) {
    return DEFAULT_COLOR;
  }
  let value = 0;
  for (let index = 1; index < 7; index++) {
    const digit = hexDigit(color.charCodeAt(index));
    if (digit < 0) {
      return DEFAULT_COLOR;
    }
    value = value * 16 + digit;
  }
  return RGB | value;
}
function level(value, threshold) {
  const channel2 = value >= 0 ? Math.min(value, 255) : 0;
  const raise = threshold >= 0 ? Math.min(threshold, 1) : 0;
  const raised = Math.floor(channel2 * 31 / 255 + raise);
  return raised > 31 ? 31 : raised;
}
function rgb(fg, bg, fgThreshold = 0.5, bgThreshold = 0.5) {
  return (PACKED | level(fg >> 16 & 255, fgThreshold) << 25 | level(fg >> 8 & 255, fgThreshold) << 20 | level(fg & 255, fgThreshold) << 15 | level(bg >> 16 & 255, bgThreshold) << 10 | level(bg >> 8 & 255, bgThreshold) << 5 | level(bg & 255, bgThreshold)) >>> 0;
}
function createStyles() {
  const foregrounds = [DEFAULT_COLOR];
  const backgrounds = [DEFAULT_COLOR];
  const attributes = [0];
  const links = [""];
  const linkIds = /* @__PURE__ */ new Map([["", 0]]);
  const linkUrls = [""];
  let aliasCount = 0;
  const tables = [/* @__PURE__ */ new Map([[0, 0]])];
  let generation = 0;
  function dropAliases() {
    linkIds.clear();
    linkIds.set("", 0);
    for (let id = 1; id < linkUrls.length; id++) {
      linkIds.set(linkUrls[id] ?? "", id);
    }
    aliasCount = 0;
  }
  function reset() {
    foregrounds.length = 1;
    backgrounds.length = 1;
    attributes.length = 1;
    links.length = 1;
    linkIds.clear();
    linkIds.set("", 0);
    linkUrls.length = 1;
    aliasCount = 0;
    tables.length = 0;
    tables.push(/* @__PURE__ */ new Map([[0, 0]]));
    generation++;
  }
  function linkOf(url) {
    if (!url) {
      return 0;
    }
    const known = linkIds.get(url);
    if (known !== void 0) {
      return known;
    }
    let clean = "";
    for (let index = 0; index < url.length; index++) {
      const code2 = url.charCodeAt(index);
      if (code2 >= 32 && code2 !== 127 && !(code2 >= 128 && code2 < 160)) {
        clean += url[index] ?? "";
      }
    }
    const shared = linkIds.get(clean);
    if (shared !== void 0) {
      if (aliasCount >= MOST_ALIASES) {
        dropAliases();
      }
      linkIds.set(url, shared);
      aliasCount++;
      return shared;
    }
    const id = linkUrls.length;
    linkIds.set(clean, id);
    linkUrls.push(clean);
    return id;
  }
  function idOf(fg, bg, attrs, link = 0) {
    const slot = attrs + link * 64;
    let table = tables[slot];
    if (!table) {
      table = /* @__PURE__ */ new Map();
      tables[slot] = table;
    }
    const key2 = (fg + 1) * 67108864 + (bg + 1);
    const known = table.get(key2);
    if (known !== void 0) {
      return known;
    }
    const id = foregrounds.length;
    foregrounds.push(fg);
    backgrounds.push(bg);
    attributes.push(attrs);
    links.push(linkUrls[link] ?? "");
    table.set(key2, id);
    return id;
  }
  function style(input) {
    if (foregrounds.length >= MOST_STYLES) {
      reset();
    }
    const attrs = (input.bold ? BOLD : 0) | (input.dim ? DIM : 0) | (input.italic ? ITALIC : 0) | (input.underline ? UNDERLINE : 0) | (input.inverse ? INVERSE : 0) | (input.strikethrough ? STRIKETHROUGH : 0);
    return idOf(colorOf(input.fg), colorOf(input.bg), attrs, linkOf(input.link));
  }
  function colors(fg, bg) {
    if (foregrounds.length >= MOST_STYLES) {
      reset();
    }
    return idOf(fg < 0 ? DEFAULT_COLOR : RGB | fg & 16777215, bg < 0 ? DEFAULT_COLOR : RGB | bg & 16777215, 0);
  }
  return {
    // How many URLs the map holds that are aliases of a link's, kept for the next ask.
    aliases: () => aliasCount,
    attributes,
    backgrounds,
    colors,
    foregrounds,
    // Counts the times the tables started over, as they do when they fill: ids from before a
    // start are gone.
    generation: () => generation,
    links,
    rgb,
    style
  };
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/cells/renderer.js
var GAP = 4;
var NO_BYTES = new Uint8Array(0);
function createOutput() {
  const out = { bytes: new Uint8Array(64 * 1024), length: 0 };
  return out;
}
function room(out, more) {
  if (out.length + more <= out.bytes.length) {
    return;
  }
  const grown = new Uint8Array(Math.max(out.bytes.length * 2, out.length + more));
  grown.set(out.bytes.subarray(0, out.length));
  out.bytes = grown;
}
function writeAscii(out, value) {
  room(out, value.length);
  const bytes = out.bytes;
  let length = out.length;
  for (let index = 0; index < value.length; index++) {
    bytes[length++] = value.charCodeAt(index);
  }
  out.length = length;
}
function writeNumber(out, value) {
  room(out, 10);
  const bytes = out.bytes;
  if (value === 0) {
    bytes[out.length++] = 48;
    return;
  }
  let divisor = 1;
  while (divisor * 10 <= value) {
    divisor *= 10;
  }
  let length = out.length;
  while (divisor > 0) {
    bytes[length++] = 48 + (value / divisor | 0) % 10;
    divisor = divisor / 10 | 0;
  }
  out.length = length;
}
function drawable(value) {
  if (value > 31 && value < 127) {
    return value;
  }
  if (value > 159 && (value < 55296 || value > 57343 && value <= 1114111)) {
    return value;
  }
  return 65533;
}
function writeCodePoint(out, value) {
  const point = drawable(value);
  room(out, 4);
  const bytes = out.bytes;
  let length = out.length;
  if (point < 128) {
    bytes[length++] = point;
  } else if (point < 2048) {
    bytes[length++] = 192 | point >> 6;
    bytes[length++] = 128 | point & 63;
  } else if (point < 65536) {
    bytes[length++] = 224 | point >> 12;
    bytes[length++] = 128 | point >> 6 & 63;
    bytes[length++] = 128 | point & 63;
  } else {
    bytes[length++] = 240 | point >> 18;
    bytes[length++] = 128 | point >> 12 & 63;
    bytes[length++] = 128 | point >> 6 & 63;
    bytes[length++] = 128 | point & 63;
  }
  out.length = length;
}
function writeText(out, value) {
  for (let index = 0; index < value.length; ) {
    const point = value.codePointAt(index) ?? 32;
    writeCodePoint(out, point);
    index += point > 65535 ? 2 : 1;
  }
}
function clampCursor(value, limit) {
  if (!Number.isFinite(value) || value <= 0 || limit <= 0) {
    return 0;
  }
  const whole = Math.floor(value);
  return whole < limit ? whole : limit;
}
var cube = [0, 95, 135, 175, 215, 255];
function nearestLevel(value) {
  let best = 0;
  for (let index = 1; index < 6; index++) {
    if (Math.abs(cube[index] - value) < Math.abs(cube[best] - value)) {
      best = index;
    }
  }
  return best;
}
function rgbTo256(rgb2) {
  const red = rgb2 >> 16 & 255;
  const green = rgb2 >> 8 & 255;
  const blue = rgb2 & 255;
  const r = nearestLevel(red);
  const g = nearestLevel(green);
  const b = nearestLevel(blue);
  const cubeIndex = 16 + 36 * r + 6 * g + b;
  const cubeDistance = (cube[r] - red) ** 2 + (cube[g] - green) ** 2 + (cube[b] - blue) ** 2;
  const gray = Math.max(0, Math.min(23, Math.round(((red + green + blue) / 3 - 8) / 10)));
  const level2 = 8 + gray * 10;
  const grayDistance = (level2 - red) ** 2 + (level2 - green) ** 2 + (level2 - blue) ** 2;
  return grayDistance < cubeDistance ? 232 + gray : cubeIndex;
}
var basic = [
  0,
  8388608,
  32768,
  8421376,
  128,
  8388736,
  32896,
  12632256,
  8421504,
  16711680,
  65280,
  16776960,
  255,
  16711935,
  65535,
  16777215
];
function rgbOfIndex(index) {
  if (index < 16) {
    return basic[index];
  }
  if (index >= 232) {
    const level2 = 8 + (index - 232) * 10;
    return level2 << 16 | level2 << 8 | level2;
  }
  const value = index - 16;
  return cube[value / 36 | 0] << 16 | cube[(value / 6 | 0) % 6] << 8 | cube[value % 6];
}
function rgbTo16(rgb2) {
  let best = 0;
  let bestDistance = Infinity;
  for (let index = 0; index < 16; index++) {
    const color = basic[index] | 0;
    const distance = ((color >> 16 & 255) - (rgb2 >> 16 & 255)) ** 2 + ((color >> 8 & 255) - (rgb2 >> 8 & 255)) ** 2 + ((color & 255) - (rgb2 & 255)) ** 2;
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  }
  return best;
}
function lengthOf(cells2, y) {
  const start = y * cells2.columns;
  for (let x = cells2.columns - 1; x >= 0; x--) {
    const at = start + x;
    if (cells2.chars[at] !== 32 || cells2.styles[at] !== 0) {
      return x + Math.max(1, cells2.widths[at] | 0);
    }
  }
  return 0;
}
function unchanged(next2, before2, start, end) {
  const chars = next2.chars;
  const beforeChars = before2.chars;
  for (let at = start; at < end; at++) {
    if (chars[at] !== beforeChars[at]) {
      return false;
    }
  }
  const cellStyles = next2.styles;
  const beforeStyles = before2.styles;
  for (let at = start; at < end; at++) {
    if (cellStyles[at] !== beforeStyles[at]) {
      return false;
    }
  }
  const widths = next2.widths;
  const beforeWidths = before2.widths;
  for (let at = start; at < end; at++) {
    if (widths[at] !== beforeWidths[at]) {
      return false;
    }
  }
  const clusters = next2.clusters;
  const beforeClusters = before2.clusters;
  for (let at = start; at < end; at++) {
    if (chars[at] >= CLUSTER && clusters[chars[at] - CLUSTER] !== beforeClusters[beforeChars[at] - CLUSTER]) {
      return false;
    }
  }
  return true;
}
function shapeOf(cursor) {
  const named = cursor.shape;
  if (!named) {
    return 0;
  }
  const steady = cursor.blink === false ? 1 : 0;
  return (named === "block" ? 1 : named === "underline" ? 3 : 5) + steady;
}
function createRenderer(styles, options = {}) {
  const colors = options.colors ?? "truecolor";
  const inline = options.inline ?? false;
  const plain = options.plain ?? false;
  const out = createOutput();
  const shapeOut = { bytes: new Uint8Array(6), length: 0 };
  let previous = null;
  let style = -1;
  let link = "";
  const trimmed = [];
  let cursorX = -1;
  let placed = false;
  let cursorY = inline ? 0 : -1;
  let frameColumns = 0;
  let frameRows = 0;
  let generation = styles.generation();
  let shape = 0;
  function resetShape() {
    if (shape === 0) {
      return;
    }
    shape = 0;
    writeAscii(out, CURSOR_DEFAULT);
  }
  function shapeBytes(cursor) {
    if (!cursor) {
      return NO_BYTES;
    }
    const code2 = shapeOf(cursor);
    if (code2 === shape) {
      return NO_BYTES;
    }
    shape = code2;
    shapeOut.length = 0;
    writeAscii(shapeOut, "\x1B[");
    writeNumber(shapeOut, code2);
    writeAscii(shapeOut, " q");
    return shapeOut.bytes.slice(0, shapeOut.length);
  }
  function color(value, background) {
    if (value === DEFAULT_COLOR || colors === "none") {
      return;
    }
    const isRgb = (value & RGB) !== 0;
    const rgb2 = value & 16777215;
    if (colors === "truecolor" && isRgb) {
      rgbOut(background ? ";48;2;" : ";38;2;", rgb2);
      return;
    }
    if (colors === "16") {
      const index = isRgb ? rgbTo16(rgb2) : value < 16 ? value : rgbTo16(rgbOfIndex(value));
      writeAscii(out, ";");
      writeNumber(out, (background ? 40 : 30) + (index < 8 ? index : 60 + index - 8));
      return;
    }
    writeAscii(out, background ? ";48;5;" : ";38;5;");
    writeNumber(out, isRgb ? rgbTo256(rgb2) : value);
  }
  function rgbOut(prefix, rgb2) {
    writeAscii(out, prefix);
    writeNumber(out, rgb2 >> 16 & 255);
    writeAscii(out, ";");
    writeNumber(out, rgb2 >> 8 & 255);
    writeAscii(out, ";");
    writeNumber(out, rgb2 & 255);
  }
  function setPacked(id) {
    const fg = packedColor(id, false);
    const bg = packedColor(id, true);
    if (style >= PACKED && colors === "truecolor") {
      const fgChanged = fg !== packedColor(style, false);
      const bgChanged = bg !== packedColor(style, true);
      style = id;
      if (fgChanged) {
        rgbOut("\x1B[38;2;", fg);
        if (bgChanged) {
          rgbOut(";48;2;", bg);
        }
      } else {
        rgbOut("\x1B[48;2;", bg);
      }
      writeAscii(out, "m");
      return;
    }
    style = id;
    writeAscii(out, "\x1B[0");
    color(RGB | fg, false);
    color(RGB | bg, true);
    writeAscii(out, "m");
    if (link) {
      writeAscii(out, "\x1B]8;;\x1B\\");
      link = "";
    }
  }
  function setStyle(id) {
    if (id === style) {
      return;
    }
    if (id >= PACKED) {
      setPacked(id);
      return;
    }
    style = id;
    const attrs = styles.attributes[id] ?? 0;
    writeAscii(out, "\x1B[0");
    if (attrs & BOLD) {
      writeAscii(out, ";1");
    }
    if (attrs & DIM) {
      writeAscii(out, ";2");
    }
    if (attrs & ITALIC) {
      writeAscii(out, ";3");
    }
    if (attrs & UNDERLINE) {
      writeAscii(out, ";4");
    }
    if (attrs & INVERSE) {
      writeAscii(out, ";7");
    }
    if (attrs & STRIKETHROUGH) {
      writeAscii(out, ";9");
    }
    color(styles.foregrounds[id] ?? DEFAULT_COLOR, false);
    color(styles.backgrounds[id] ?? DEFAULT_COLOR, true);
    writeAscii(out, "m");
    const next2 = styles.links[id] ?? "";
    if (next2 !== link) {
      writeAscii(out, "\x1B]8;;");
      writeText(out, next2);
      writeAscii(out, "\x1B\\");
      link = next2;
    }
  }
  function endLink() {
    if (link) {
      writeAscii(out, "\x1B]8;;\x1B\\");
      link = "";
      style = -1;
    }
  }
  function moveTo(x, y) {
    const column = clampCursor(x, frameColumns - 1);
    const line = clampCursor(y, frameRows - 1);
    if (column === cursorX && line === cursorY && placed) {
      return;
    }
    if (inline) {
      if (line < cursorY) {
        writeAscii(out, "\x1B[");
        writeNumber(out, cursorY - line);
        writeAscii(out, "A");
      } else if (line > cursorY) {
        writeAscii(out, "\x1B[");
        writeNumber(out, line - cursorY);
        writeAscii(out, "B");
      }
      writeAscii(out, "\x1B[");
      writeNumber(out, column + 1);
      writeAscii(out, "G");
      cursorX = column;
      cursorY = line;
      placed = true;
      return;
    }
    writeAscii(out, "\x1B[");
    writeNumber(out, line + 1);
    writeAscii(out, ";");
    writeNumber(out, column + 1);
    writeAscii(out, "H");
    cursorX = column;
    cursorY = line;
    placed = true;
  }
  function row(next2, y) {
    const columns = next2.columns;
    const start = y * columns;
    const before2 = previous;
    if (before2 !== null && unchanged(next2, before2, start, start + columns)) {
      return false;
    }
    const chars = next2.chars;
    const cellStyles = next2.styles;
    const widths = next2.widths;
    const clusters = next2.clusters;
    const beforeChars = before2 === null ? chars : before2.chars;
    const beforeStyles = before2 === null ? cellStyles : before2.styles;
    const beforeWidths = before2 === null ? widths : before2.widths;
    const beforeClusters = before2 === null ? clusters : before2.clusters;
    let x = 0;
    while (x < columns) {
      if (before2 !== null) {
        const at = start + x;
        const char = chars[at];
        const kept = beforeChars[at];
        if (cellStyles[at] === beforeStyles[at] && widths[at] === beforeWidths[at] && (char >= CLUSTER && kept >= CLUSTER ? clusters[char - CLUSTER] === beforeClusters[kept - CLUSTER] : char === kept)) {
          x++;
          continue;
        }
      }
      if (widths[start + x] === 0 && x > 0) {
        x--;
      }
      while (x < columns) {
        const at = start + x;
        const width = widths[at] | 0;
        const char = chars[at];
        if (before2 === null && char === 32 && cellStyles[at] === 0) {
          x++;
          continue;
        }
        if (width !== 0) {
          if (x !== cursorX || y !== cursorY || !placed) {
            moveTo(x, y);
          }
          const id = cellStyles[at] >>> 0;
          if (id !== style) {
            setStyle(id);
          }
          if (char >= CLUSTER) {
            const entry2 = clusters[char - CLUSTER];
            if (entry2 !== void 0) {
              writeText(out, entry2);
            } else {
              writeCodePoint(out, 65533);
            }
          } else if (char > 31 && char < 127) {
            if (out.length + 1 > out.bytes.length) {
              room(out, 1);
            }
            out.bytes[out.length++] = char;
          } else {
            writeCodePoint(out, char);
          }
          cursorX += width;
          if (width === 2 || char >= CLUSTER) {
            placed = false;
          }
        }
        x += width > 0 ? width : 1;
        if (before2 === null) {
          continue;
        }
        let ahead = 0;
        while (ahead < GAP && x + ahead < columns) {
          const later = start + x + ahead;
          const now = chars[later];
          const old = beforeChars[later];
          if (cellStyles[later] !== beforeStyles[later] || widths[later] !== beforeWidths[later]) {
            break;
          }
          if (now >= CLUSTER && old >= CLUSTER ? clusters[now - CLUSTER] !== beforeClusters[old - CLUSTER] : now !== old) {
            break;
          }
          ahead++;
        }
        if (ahead === GAP || x + ahead >= columns) {
          x += ahead;
          break;
        }
      }
    }
    return true;
  }
  function plainFrame(next2) {
    out.length = 0;
    trimmed.length = next2.rows;
    let last = -1;
    for (let y = 0; y < next2.rows; y++) {
      const line = rowText(next2, y).trimEnd();
      trimmed[y] = line;
      if (line.length > 0) {
        last = y;
      }
    }
    for (let y = 0; y <= last; y++) {
      writeText(out, trimmed[y] ?? "");
      writeAscii(out, "\n");
    }
    return out.bytes.subarray(0, out.length);
  }
  function render(next2, cursor = null) {
    if (plain) {
      return plainFrame(next2);
    }
    out.length = 0;
    writeAscii(out, "\x1B[?2026h\x1B[?25l");
    frameColumns = next2.columns;
    frameRows = next2.rows;
    const current = styles.generation();
    if (current !== generation) {
      generation = current;
      previous = null;
    }
    if (previous === null || previous.columns !== next2.columns || previous.rows !== next2.rows) {
      previous = null;
      style = -1;
      if (inline) {
        begin(next2.rows);
      } else {
        cursorX = -1;
        placed = false;
        writeAscii(out, "\x1B[0m\x1B[2J");
      }
    }
    let changed = previous === null;
    for (let y = 0; y < next2.rows; y++) {
      if (row(next2, y)) {
        changed = true;
      }
    }
    endLink();
    if (cursor) {
      moveTo(cursor.x, cursor.y);
      writeAscii(out, "\x1B[?25h");
    }
    writeAscii(out, "\x1B[?2026l");
    if (changed) {
      if (previous === null) {
        previous = createCells(next2.columns, next2.rows);
      }
      previous.chars.set(next2.chars);
      previous.styles.set(next2.styles);
      previous.widths.set(next2.widths);
      const clusters = next2.clusters;
      const kept = previous.clusters;
      const count2 = clusters.length;
      for (let index = 0; index < count2; index++) {
        kept[index] = clusters[index];
      }
      kept.length = count2;
    }
    return out.bytes.subarray(0, out.length);
  }
  function begin(rows) {
    moveTo(0, 0);
    writeAscii(out, "\x1B[0m\x1B[J");
    if (rows > 1) {
      for (let line = 1; line < rows; line++) {
        writeAscii(out, "\n");
      }
      writeAscii(out, "\x1B[");
      writeNumber(out, rows - 1);
      writeAscii(out, "A");
    }
    cursorX = 0;
    cursorY = 0;
    placed = true;
  }
  function leave() {
    if (plain) {
      return new Uint8Array(0);
    }
    out.length = 0;
    endLink();
    resetShape();
    let rows = 0;
    if (previous !== null) {
      for (let y = previous.rows - 1; y >= 0 && rows === 0; y--) {
        const at = y * previous.columns;
        for (let x = 0; x < previous.columns; x++) {
          if (previous.chars[at + x] !== 32 || previous.styles[at + x] !== 0) {
            rows = y + 1;
            break;
          }
        }
      }
    }
    if (rows > 0) {
      moveTo(0, rows - 1);
      writeAscii(out, "\x1B[0m\r\n");
    } else {
      moveTo(0, 0);
    }
    writeAscii(out, "\x1B[0m\x1B[J\x1B[?25h");
    previous = null;
    style = -1;
    cursorX = -1;
    cursorY = 0;
    placed = false;
    return out.bytes.subarray(0, out.length);
  }
  function invalidate() {
    previous = null;
  }
  function shapeReset() {
    if (shape === 0) {
      return new Uint8Array(0);
    }
    out.length = 0;
    resetShape();
    return out.bytes.subarray(0, out.length);
  }
  function resize(columns) {
    if (inline && previous !== null && columns > 0 && columns !== previous.columns) {
      let above = 0;
      for (let y = 0; y < cursorY && y < previous.rows; y++) {
        above += Math.max(1, Math.ceil(lengthOf(previous, y) / columns));
      }
      if (cursorY < previous.rows) {
        above += Math.floor(Math.min(Math.max(0, cursorX), lengthOf(previous, cursorY)) / columns);
      }
      cursorY = above;
      cursorX = -1;
      placed = false;
    }
    previous = null;
  }
  return { invalidate, leave, render, resize, shapeBytes, shapeReset };
}
function colorDepthOf(env) {
  if (env.NO_COLOR) {
    return "none";
  }
  const colorterm = env.COLORTERM ?? "";
  if (colorterm === "truecolor" || colorterm === "24bit") {
    return "truecolor";
  }
  if ((env.TERM ?? "").includes("256color")) {
    return "256";
  }
  return "16";
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/draw/canvas.js
var EMPTY = -1;
var UPPER = 9600;
var LOWER = 9604;
var FULL = 9608;
var BRAILLE = 10240;
var DOTS = [1, 8, 2, 16, 4, 32, 64, 128];
var scratch = null;
function cut(direction, distance, into) {
  if (direction === 0) {
    return distance >= 0;
  }
  const at = distance / direction;
  if (direction < 0) {
    if (at > (into[1] ?? 1)) {
      return false;
    }
    into[0] = Math.max(into[0] ?? 0, at);
  } else {
    if (at < (into[0] ?? 0)) {
      return false;
    }
    into[1] = Math.min(into[1] ?? 1, at);
  }
  return true;
}
function createCanvas(mode = "blocks") {
  const across = mode === "blocks" ? 1 : 2;
  const down = mode === "blocks" ? 2 : 4;
  let pixels = new Int32Array(0);
  const canvas2 = {
    mode,
    /** Pixels across. */
    width: 0,
    /** Pixels down. */
    height: 0,
    /** Sizes the canvas to `columns` by `rows` cells, and empties it. */
    resize(columns, rows) {
      const width = Math.max(0, columns | 0) * across;
      const height = Math.max(0, rows | 0) * down;
      if (width * height !== pixels.length) {
        pixels = new Int32Array(width * height);
      }
      canvas2.width = width;
      canvas2.height = height;
      pixels.fill(EMPTY);
    },
    /** Sets every pixel to `color`, or empties them all. */
    clear(color = EMPTY) {
      pixels.fill(color < 0 ? EMPTY : color & 16777215);
    },
    /** A pixel's color, or -1 when it's empty or outside. */
    get(x, y) {
      const column = Math.floor(x);
      const row = Math.floor(y);
      if (column < 0 || row < 0 || column >= canvas2.width || row >= canvas2.height) {
        return EMPTY;
      }
      return pixels[row * canvas2.width + column] ?? EMPTY;
    },
    /** Sets a pixel to `color`, or empties it with -1. */
    set(x, y, color) {
      const column = Math.floor(x);
      const row = Math.floor(y);
      if (column < 0 || row < 0 || column >= canvas2.width || row >= canvas2.height) {
        return;
      }
      pixels[row * canvas2.width + column] = color < 0 ? EMPTY : color & 16777215;
    },
    /**
     * A line from one pixel to another, both ends included. It's cut to the canvas first, so
     * one reaching far outside costs only what it shows.
     */
    line(x0, y0, x1, y1, color) {
      const spanX = x1 - x0;
      const spanY = y1 - y0;
      if (!Number.isFinite(spanX) || !Number.isFinite(spanY)) {
        return;
      }
      const range = scratch ??= new Float64Array(2);
      range[0] = 0;
      range[1] = 1;
      if (!cut(-spanX, x0, range) || !cut(spanX, canvas2.width - 0.5 - x0, range) || !cut(-spanY, y0, range) || !cut(spanY, canvas2.height - 0.5 - y0, range)) {
        return;
      }
      const from = range[0] ?? 0;
      const to = range[1] ?? 1;
      let x = Math.floor(x0 + spanX * from);
      let y = Math.floor(y0 + spanY * from);
      const endX = Math.floor(x0 + spanX * to);
      const endY = Math.floor(y0 + spanY * to);
      const dx = Math.abs(endX - x);
      const dy = -Math.abs(endY - y);
      const stepX = x < endX ? 1 : -1;
      const stepY = y < endY ? 1 : -1;
      let error = dx + dy;
      let left = dx - dy + 1;
      while (left-- > 0) {
        canvas2.set(x, y, color);
        if (x === endX && y === endY) {
          return;
        }
        const twice = error * 2;
        if (twice >= dy) {
          error += dy;
          x += stepX;
        }
        if (twice <= dx) {
          error += dx;
          y += stepY;
        }
      }
    },
    /** A filled rectangle of `width` by `height` pixels. */
    rect(x, y, width, height, color) {
      const left = Math.max(0, Math.floor(x));
      const top = Math.max(0, Math.floor(y));
      const right = Math.min(canvas2.width, Math.floor(x + width));
      const bottom = Math.min(canvas2.height, Math.floor(y + height));
      const value = color < 0 ? EMPTY : color & 16777215;
      for (let row = top; row < bottom; row++) {
        pixels.fill(value, row * canvas2.width + left, row * canvas2.width + Math.max(left, right));
      }
    },
    /** A filled circle around a point. */
    circle(x, y, radius, color) {
      const reach = Math.max(0, radius);
      const top = Math.max(0, Math.floor(y - reach));
      const bottom = Math.min(canvas2.height - 1, Math.floor(y + reach));
      for (let row = top; row <= bottom; row++) {
        const offset = row + 0.5 - y;
        const half = Math.sqrt(Math.max(0, reach * reach - offset * offset));
        canvas2.rect(x - half + 0.5, row, half * 2, 1, color);
      }
    },
    /** @internal */
    pixels: () => pixels
  };
  return canvas2;
}
function drawCanvas(frame, rect, canvas2) {
  const pixels = canvas2.pixels();
  const width = canvas2.width;
  const blocks = canvas2.mode === "blocks";
  const columns = Math.min(rect.columns, blocks ? width : width >> 1);
  const rows = Math.min(rect.rows, blocks ? canvas2.height >> 1 : canvas2.height >> 2);
  const styles = frame.styles;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = rect.x + column;
      const y = rect.y + row;
      if (blocks) {
        const at = row * 2 * width + column;
        const top = pixels[at] ?? EMPTY;
        const bottom = pixels[at + width] ?? EMPTY;
        if (top === EMPTY && bottom === EMPTY) {
          continue;
        }
        if (top === bottom) {
          setCell(frame.cells, x, y, FULL, styles.colors(top, top));
        } else if (bottom === EMPTY) {
          setCell(frame.cells, x, y, UPPER, styles.colors(top, EMPTY));
        } else if (top === EMPTY) {
          setCell(frame.cells, x, y, LOWER, styles.colors(bottom, EMPTY));
        } else {
          setCell(frame.cells, x, y, UPPER, styles.colors(top, bottom));
        }
        continue;
      }
      let dots = 0;
      let color = EMPTY;
      for (let dot = 0; dot < 8; dot++) {
        const value = pixels[(row * 4 + (dot >> 1)) * width + column * 2 + (dot & 1)] ?? EMPTY;
        if (value !== EMPTY) {
          dots |= DOTS[dot] ?? 0;
          if (color === EMPTY) {
            color = value;
          }
        }
      }
      if (dots) {
        setCell(frame.cells, x, y, BRAILLE + dots, styles.colors(color, EMPTY));
      }
    }
  }
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/app/glyphs.js
var defaultGlyphs = {
  checked: "◼",
  unchecked: "◻",
  radioOn: "◉",
  radioOff: "○",
  switchOn: "━━●",
  switchOff: "○──",
  expanded: "▾",
  collapsed: "▸",
  selectOpen: "▴",
  selectClosed: "▾",
  selected: "✓",
  check: "✓",
  sliderFilled: "━",
  sliderEmpty: "─",
  sliderKnob: "●",
  scrollThumb: "┃",
  scrollTrack: " ",
  buttonStart: "[",
  buttonEnd: "]",
  border: "rounded"
};
function mergeGlyphs(glyphs, over) {
  if (!over) {
    return glyphs;
  }
  return {
    checked: over.checked ?? glyphs.checked,
    unchecked: over.unchecked ?? glyphs.unchecked,
    radioOn: over.radioOn ?? glyphs.radioOn,
    radioOff: over.radioOff ?? glyphs.radioOff,
    switchOn: over.switchOn ?? glyphs.switchOn,
    switchOff: over.switchOff ?? glyphs.switchOff,
    expanded: over.expanded ?? glyphs.expanded,
    collapsed: over.collapsed ?? glyphs.collapsed,
    selectOpen: over.selectOpen ?? glyphs.selectOpen,
    selectClosed: over.selectClosed ?? glyphs.selectClosed,
    selected: over.selected ?? glyphs.selected,
    check: over.check ?? glyphs.check,
    sliderFilled: over.sliderFilled ?? glyphs.sliderFilled,
    sliderEmpty: over.sliderEmpty ?? glyphs.sliderEmpty,
    sliderKnob: over.sliderKnob ?? glyphs.sliderKnob,
    scrollThumb: over.scrollThumb ?? glyphs.scrollThumb,
    scrollTrack: over.scrollTrack ?? glyphs.scrollTrack,
    buttonStart: over.buttonStart ?? glyphs.buttonStart,
    buttonEnd: over.buttonEnd ?? glyphs.buttonEnd,
    border: over.border ?? glyphs.border
  };
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/app/spacing.js
var defaultSpacing = { gap: 1, padding: 1, indent: 2, columnGap: 1 };
function cells(value) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
function mergeSpacing(spacing, over) {
  if (!over) {
    return spacing;
  }
  return {
    gap: cells(over.gap ?? spacing.gap),
    padding: cells(over.padding ?? spacing.padding),
    indent: cells(over.indent ?? spacing.indent),
    columnGap: cells(over.columnGap ?? spacing.columnGap)
  };
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/app/theme.js
var defaultTheme = {
  primary: { fg: 6, bold: true },
  success: { fg: 2, bold: true },
  destructive: { fg: 1, bold: true },
  muted: { dim: true },
  // Inverse, so the text takes the terminal's own background: readable on light and dark.
  highlight: { fg: 6, inverse: true },
  selected: { bold: true },
  code: { fg: 3 },
  link: { fg: 4, underline: true },
  heading: { bold: true },
  border: {},
  match: { fg: 0, bg: 3 },
  disabled: { dim: true },
  hover: { underline: true },
  active: { fg: 6, bold: true, underline: true },
  warning: { fg: 3, bold: true },
  info: { fg: 4 },
  selection: { bg: 8 },
  focusBorder: { fg: 6, bold: true },
  surface: "auto"
};
var classicTheme = {
  // The roles both looks share, kept as one object each: only the three below differ.
  primary: defaultTheme.primary,
  success: defaultTheme.success,
  destructive: defaultTheme.destructive,
  muted: defaultTheme.muted,
  highlight: { inverse: true },
  selected: defaultTheme.selected,
  code: defaultTheme.code,
  link: defaultTheme.link,
  heading: defaultTheme.heading,
  border: defaultTheme.border,
  match: defaultTheme.match,
  disabled: defaultTheme.disabled,
  hover: defaultTheme.hover,
  active: { bold: true },
  warning: defaultTheme.warning,
  info: defaultTheme.info,
  selection: defaultTheme.selection,
  focusBorder: defaultTheme.focusBorder
};
var CHANNEL_MOST = [15, 255, 4095, 65535];
function hexByte(value) {
  const hex2 = Math.round(value).toString(16);
  return hex2.length < 2 ? `0${hex2}` : hex2;
}
function hexDigit2(code2) {
  if (code2 >= 48 && code2 <= 57) {
    return code2 - 48;
  }
  if (code2 >= 97 && code2 <= 102) {
    return code2 - 87;
  }
  if (code2 >= 65 && code2 <= 70) {
    return code2 - 55;
  }
  return -1;
}
function channel(reply, from, to) {
  const digits = to - from;
  if (digits < 1 || digits > 4) {
    return -1;
  }
  let value = 0;
  for (let index = from; index < to; index++) {
    const digit = hexDigit2(reply.charCodeAt(index));
    if (digit < 0) {
      return -1;
    }
    value = value * 16 + digit;
  }
  const most = CHANNEL_MOST[digits - 1];
  return Math.round(value / most * 255);
}
function backgroundFrom(reply) {
  if (reply.length < 8 || reply.charCodeAt(0) !== 49 || reply.charCodeAt(1) !== 49 || reply.charCodeAt(2) !== 59 || (reply.charCodeAt(3) | 32) !== 114 || (reply.charCodeAt(4) | 32) !== 103 || (reply.charCodeAt(5) | 32) !== 98) {
    return null;
  }
  let at;
  if ((reply.charCodeAt(6) | 32) === 97) {
    if (reply.charCodeAt(7) !== 58) {
      return null;
    }
    at = 8;
  } else if (reply.charCodeAt(6) === 58) {
    at = 7;
  } else {
    return null;
  }
  const first = reply.indexOf("/", at);
  const second = first < 0 ? -1 : reply.indexOf("/", first + 1);
  if (first < 0 || second < 0) {
    return null;
  }
  let end = second + 1;
  while (end < reply.length && end < second + 5 && hexDigit2(reply.charCodeAt(end)) >= 0) {
    end++;
  }
  const red = channel(reply, at, first);
  const green = channel(reply, first + 1, second);
  const blue = channel(reply, second + 1, end);
  if (red < 0 || green < 0 || blue < 0) {
    return null;
  }
  return `#${hexByte(red)}${hexByte(green)}${hexByte(blue)}`;
}
function surfaceFor(background) {
  const red = Number.parseInt(background.slice(1, 3), 16);
  const green = Number.parseInt(background.slice(3, 5), 16);
  const blue = Number.parseInt(background.slice(5, 7), 16);
  const light = (red * 0.2126 + green * 0.7152 + blue * 0.0722) / 255;
  const toward = light < 0.5 ? 255 : 0;
  const amount = light < 0.5 ? 0.08 : 0.06;
  return {
    bg: `#${hexByte(red + (toward - red) * amount)}${hexByte(green + (toward - green) * amount)}${hexByte(blue + (toward - blue) * amount)}`
  };
}
var drawing = null;
function beginDraw(frame) {
  drawing = frame;
}
function endDraw() {
  drawing = null;
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/app/frame.js
var serials = 0;
function createFrame(cells2, styles, redraw, theme = defaultTheme, glyphs = defaultGlyphs, spacing = defaultSpacing) {
  const frame = {
    cells: cells2,
    styles,
    theme,
    background: null,
    tint: null,
    surfaces: false,
    surfaceUsed: false,
    glyphs,
    spacing,
    rect: { x: 0, y: 0, columns: cells2.columns, rows: cells2.rows },
    cellSize: null,
    pixelSize: null,
    cursor: null,
    time: 0,
    delta: 0,
    fps: 0,
    held: () => false,
    copy: () => {
    },
    animate: () => {
    },
    captureKey: null,
    captureEnd: null,
    captureId: 0,
    pointerRoot: "",
    animating: false,
    pointer: { x: -1, y: -1 },
    graphics: false,
    graphicsOut: [],
    mouse: false,
    wheelRows: 3,
    regions: [],
    owner: "",
    blocked: false,
    keysHandler: null,
    keysHandlerOwner: "",
    focusables: [],
    focused: "",
    serial: serials++,
    generation: 0,
    seen: /* @__PURE__ */ new Set(),
    suffixes: /* @__PURE__ */ new Map(),
    trapDepth: 0,
    trapIds: [],
    layers: [],
    keysFirstAllowed: null,
    agents: [],
    privateParts: [],
    redraw,
    focus: () => false,
    focusComponent: () => false,
    beginFocusTransaction: () => frame.focusTransaction?.begin(),
    endFocusTransaction: (allowed, settle) => frame.focusTransaction?.end(allowed, settle) ?? false
  };
  return frame;
}
function text(frame, x, y, value, style = 0, clip = frame.rect) {
  if (y < clip.y || y >= clip.y + clip.rows) {
    return x;
  }
  const id = typeof style === "number" ? style : frame.styles.style(style);
  return write(frame.cells, x, y, value, id, clip.x + clip.columns, clip.x);
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/motion/motion.js
var STEP = 4;
var MOST = 64;
function createSpring(value = 0, options = {}) {
  const stiffness = options.stiffness ?? 170;
  const damping = options.damping ?? 26;
  const mass = Math.max(1e-4, options.mass ?? 1);
  const precision = options.precision ?? 0.01;
  let last = -1;
  const spring = {
    /** Where it is, as of the last `update`. */
    value,
    /** Where it's going. */
    target: value,
    /** How fast it moves, in units a second. */
    velocity: 0,
    /** Whether it's on its way, rather than at rest at its target. */
    moving: false,
    /** Sends it toward `target`, from where it is, at the speed it has. */
    to(target) {
      if (target === spring.target) {
        return;
      }
      spring.target = target;
      if (!spring.moving) {
        spring.moving = true;
        last = -1;
      }
    },
    /** Puts it at `value` at once, at rest. */
    set(next2) {
      spring.value = next2;
      spring.target = next2;
      spring.velocity = 0;
      spring.moving = false;
    },
    /** Moves it to `frame`'s time, and returns where it is. */
    update(frame) {
      if (!spring.moving) {
        return spring.value;
      }
      let left = last < 0 ? 0 : Math.min(MOST, Math.max(0, frame.time - last));
      last = frame.time;
      while (left > 0) {
        const step2 = Math.min(STEP, left) / 1e3;
        const force = -stiffness * (spring.value - spring.target) - damping * spring.velocity;
        spring.velocity += force / mass * step2;
        spring.value += spring.velocity * step2;
        left -= STEP;
      }
      if (Math.abs(spring.velocity) < precision && Math.abs(spring.value - spring.target) < precision) {
        spring.value = spring.target;
        spring.velocity = 0;
        spring.moving = false;
        return spring.value;
      }
      frame.animate();
      return spring.value;
    }
  };
  return spring;
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/primitive/primitive.js
var controlledChanged = false;
function takeControlledChange() {
  const changed = controlledChanged;
  controlledChanged = false;
  return changed;
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/app/app.js
var HOLD_WITHOUT_RELEASE = 500;
function imageTerm(term) {
  return term === "xterm-kitty" || term === "xterm-ghostty" || term === "xterm-rex";
}
function graphicsOf(env) {
  if (env.TMUX || (env.TERM ?? "").startsWith("screen")) {
    return false;
  }
  return imageTerm(env.TERM ?? "") || env.TERM_PROGRAM === "rex";
}
var DCS_START = [27, 80, 116, 109, 117, 120, 59];
var DCS_END = [27, 92];
function passthroughPieces(piece) {
  const pieces = [];
  let at = 0;
  while (at + 1 < piece.length) {
    if (piece[at] !== 27 || piece[at + 1] !== 95) {
      at++;
      continue;
    }
    let end = at + 2;
    while (end + 1 < piece.length && !(piece[end] === 27 && piece[end + 1] === 92)) {
      end++;
    }
    const stop = Math.min(piece.length, end + 2);
    let escapes = 0;
    for (let index = at; index < stop; index++) {
      if (piece[index] === 27) {
        escapes++;
      }
    }
    const wrapped = new Uint8Array(DCS_START.length + stop - at + escapes + DCS_END.length);
    wrapped.set(DCS_START, 0);
    let to = DCS_START.length;
    for (let index = at; index < stop; index++) {
      if (piece[index] === 27) {
        wrapped[to++] = 27;
      }
      wrapped[to++] = piece[index] ?? 0;
    }
    wrapped.set(DCS_END, to);
    pieces.push(wrapped);
    at = stop;
  }
  return pieces;
}
var ARROWS = {
  "scroll-up": "up",
  "scroll-down": "down",
  "scroll-left": "left",
  "scroll-right": "right"
};
function arrowKey(name) {
  return {
    name,
    text: "",
    base: name,
    event: "press",
    ctrl: false,
    alt: false,
    shift: false,
    alone: true
  };
}
function wheeled(item) {
  return item.mouse !== void 0 && item.mouse.action.startsWith("scroll-");
}
function navigation(item) {
  if (item.mouse) {
    return wheeled(item);
  }
  return item.name === "up" || item.name === "down" || item.name === "left" || item.name === "right" || item.name === "home" || item.name === "end" || item.name === "pageup" || item.name === "pagedown";
}
var UNHANDLED = 0;
var COMPONENT = 1;
var APP = 2;
function inside(rect, x, y) {
  return x >= rect.x && y >= rect.y && x < rect.x + rect.columns && y < rect.y + rect.rows;
}
function positive(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}
function sameBytes(first, second) {
  if (first.length !== second.length) {
    return false;
  }
  for (let index = 0; index < first.length; index++) {
    if (first[index] !== second[index]) {
      return false;
    }
  }
  return true;
}
var ANIMATION_INTERVAL = 1e3 / 60;
var SYNC_START = "\x1B[?2026h";
var FPS_WINDOW = 240;
function createLoop(options, columns, rows, clock) {
  const styles = createStyles();
  let cells2 = createCells(columns, rows);
  let dirty = true;
  let unpainted = false;
  let scheduled = null;
  const frame = createFrame(cells2, styles, () => {
    dirty = true;
    scheduled?.();
  }, options.theme ?? defaultTheme, mergeGlyphs(defaultGlyphs, options.glyphs), mergeSpacing(defaultSpacing, options.spacing));
  frame.animate = () => {
    frame.animating = true;
  };
  frame.focusHooks = {
    getHeard: () => focusHeard,
    reason: () => focusReason,
    setHeard: (part) => {
      focusHeard = part;
    },
    setReason: (reason) => {
      focusReason = reason;
    },
    deliver: deliverFocus,
    compose,
    snapshot: () => ({
      layers: openLayers.slice(),
      saved: new Map(savedFocus)
    }),
    restore: (snapshot) => {
      openLayers.length = 0;
      for (const layer of snapshot.layers) {
        openLayers.push(layer);
      }
      savedFocus.clear();
      snapshot.saved.forEach((saved, id) => savedFocus.set(id, saved));
    }
  };
  frame.focus = focus;
  frame.focusComponent = focusComponent;
  function draw(again = false) {
    const generation = styles.generation();
    const now = clock();
    frame.delta = frame.generation ? Math.max(0, now - frame.time) : 0;
    frame.time = now;
    beginDraw(frame);
    try {
      compose();
    } finally {
      endDraw();
    }
    takeControlledChange();
    if (!again && styles.generation() !== generation) {
      draw(true);
    }
  }
  let focusReason = "auto";
  let focusHeard = null;
  const savedFocus = /* @__PURE__ */ new Map();
  const openLayers = [];
  function topLayer() {
    return frame.layers.length ? frame.layers[frame.layers.length - 1] ?? null : null;
  }
  function modalOpen() {
    for (let index = 0; index < frame.layers.length; index++) {
      if (frame.layers[index]?.modal) {
        return true;
      }
    }
    return false;
  }
  function allowedOwner(owner) {
    return !frame.keysFirstAllowed || owner === "" || frame.keysFirstAllowed(owner);
  }
  function candidates() {
    return modalOpen() ? frame.focusables.filter((item) => item.trapped) : frame.focusables;
  }
  function eligible() {
    return candidates().filter((item) => !item.disabled);
  }
  function tabOrder() {
    const all = eligible();
    const ranked = all.filter((item) => item.tabIndex !== void 0 && (item.tabIndex ?? 0) >= 0);
    ranked.sort((left, right) => (left.tabIndex ?? 0) - (right.tabIndex ?? 0));
    return ranked.concat(all.filter((item) => item.tabIndex === void 0));
  }
  function targetOf2(id) {
    return frame.focusables.find((item) => item.id === id) ?? frame.focusables.find((item) => item.root === id && !item.disabled);
  }
  function layerTarget(id) {
    const exact = frame.focusables.find((item) => item.id === id);
    if (exact) {
      return exact.disabled ? void 0 : exact;
    }
    return frame.focusables.find((item) => item.root === id && !item.disabled);
  }
  function focusOn(target, reason) {
    if (!target || target.disabled) {
      return false;
    }
    if (modalOpen() && !target.trapped) {
      return false;
    }
    if (frame.focused !== target.id) {
      frame.focused = target.id;
      focusReason = reason;
      frame.redraw();
    }
    return true;
  }
  function focus(id, reason = "programmatic") {
    return focusOn(targetOf2(id), reason);
  }
  function focusComponent(id) {
    return focusOn(frame.focusables.find((item) => item.root === id && !item.disabled), "programmatic");
  }
  function deliverFocus(allowed) {
    const next2 = frame.focusables.find((item) => item.id === frame.focused) ?? null;
    if ((next2?.id ?? "") === (focusHeard?.id ?? "")) {
      focusHeard = next2;
      return false;
    }
    if (next2 && allowed && !allowed(next2.root)) {
      return false;
    }
    const reason = next2 ? focusReason : "removed";
    if (focusHeard) {
      focusHeard.onBlur?.({ id: focusHeard.root, part: focusHeard.id, reason });
    }
    if (next2) {
      next2.onFocus?.({ id: next2.root, part: next2.id, reason });
    }
    focusHeard = next2;
    focusReason = "auto";
    return true;
  }
  function compose() {
    dirty = false;
    unpainted = true;
    frame.surfaceUsed = false;
    clear(cells2);
    frame.focusables.length = 0;
    frame.seen.clear();
    frame.suffixes.clear();
    frame.generation++;
    frame.cursor = null;
    frame.trapDepth = 0;
    frame.layers.length = 0;
    frame.trapIds.length = 0;
    frame.agents.length = 0;
    frame.privateParts.length = 0;
    frame.regions.length = 0;
    frame.owner = "";
    frame.blocked = false;
    frame.keysHandler = null;
    frame.keysHandlerOwner = "";
    frame.animating = false;
    const before2 = frame.focused;
    options.view(frame);
    const layers = frame.layers;
    let restored = "";
    let finalTarget = "";
    for (let index = openLayers.length - 1; index >= 0; index--) {
      const closed = openLayers[index];
      if (!closed) {
        continue;
      }
      let open = false;
      for (let next2 = 0; next2 < layers.length; next2++) {
        if (layers[next2]?.id === closed.id) {
          open = true;
          break;
        }
      }
      if (open) {
        continue;
      }
      if (closed.finalFocus) {
        finalTarget = closed.finalFocus;
      }
      if (closed.restoreFocus) {
        const saved = savedFocus.get(closed.id);
        if (saved !== void 0) {
          restored = saved;
        }
      }
      savedFocus.delete(closed.id);
    }
    let opened = null;
    for (let index = 0; index < layers.length; index++) {
      const layer = layers[index];
      if (!layer) {
        continue;
      }
      let known = false;
      for (let previous = 0; previous < openLayers.length; previous++) {
        if (openLayers[previous]?.id === layer.id) {
          known = true;
          break;
        }
      }
      if (known) {
        continue;
      }
      if (layer.restoreFocus && (layer.modal || layer.initialFocus)) {
        savedFocus.set(layer.id, before2);
      }
      if (layer.initialFocus || layer.modal) {
        opened = layer;
      }
    }
    openLayers.length = 0;
    for (let index = 0; index < layers.length; index++) {
      const layer = layers[index];
      if (layer) {
        openLayers.push(layer);
      }
    }
    let refocus = false;
    if (opened) {
      let next2 = opened.initialFocus ? layerTarget(opened.initialFocus) : void 0;
      if (next2 && modalOpen() && !next2.trapped) {
        next2 = void 0;
      }
      if (!next2 && opened.modal) {
        const members = eligible().filter((item) => item.trap === opened.id);
        next2 = members.find((item) => item.autoFocus) ?? members[0];
      }
      if (next2 && frame.focused !== next2.id) {
        frame.focused = next2.id;
        focusReason = "auto";
        refocus = true;
      }
    }
    let back = finalTarget ? layerTarget(finalTarget) : void 0;
    if (back && modalOpen() && !back.trapped) {
      back = void 0;
    }
    if (!back && restored) {
      back = eligible().find((item) => item.id === restored);
    }
    if (back) {
      if (frame.focused !== back.id) {
        frame.focused = back.id;
        focusReason = "restore";
        refocus = true;
      }
    }
    const restoring = restored !== "" || finalTarget !== "";
    const order = eligible();
    if (order.length && !order.some((item) => item.id === frame.focused)) {
      const next2 = restoring ? order[0] : order.find((item) => item.autoFocus) ?? order[0];
      frame.focused = next2.id;
      focusReason = restoring ? "restore" : "auto";
      compose();
      return;
    }
    if (!order.length && frame.focused) {
      frame.focused = "";
      focusReason = "removed";
      refocus = true;
    }
    if (refocus) {
      compose();
      return;
    }
    if (!frame.focusTransaction?.record()) {
      deliverFocus();
    }
  }
  function key2(item) {
    const handled = route(item) !== UNHANDLED;
    if (dirty) {
      draw();
    }
    return handled;
  }
  function keys(items, unhandled) {
    let wheelBefore = false;
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      const moves = navigation(item);
      const wheel = wheeled(item);
      if (dirty && (wheel ? !wheelBefore : !moves)) {
        draw();
      }
      const handled = route(item);
      if (handled === UNHANDLED && unhandled) {
        unhandled(item);
      }
      const controlled = takeControlledChange();
      const shares = moves && handled === COMPONENT && !controlled;
      if (dirty && (!shares || index === items.length - 1)) {
        draw();
      }
      wheelBefore = wheel;
    }
  }
  const held = /* @__PURE__ */ new Map();
  let releases = false;
  frame.held = (name) => {
    const at = held.get(name);
    if (at === void 0) {
      return false;
    }
    return releases || clock() - at < HOLD_WITHOUT_RELEASE;
  };
  function track2(item) {
    if (item.name === "blur") {
      held.clear();
      options.onFocusChange?.(false);
      return true;
    }
    if (item.name === "focus") {
      options.onFocusChange?.(true);
      return true;
    }
    if (item.event === "release") {
      releases = true;
      held.delete(item.base);
      return true;
    }
    if (item.name !== "paste" && item.name !== "reply") {
      held.set(item.base, clock());
    }
    return item.name === "shift" || item.name === "ctrl" || item.name === "alt";
  }
  frame.mouse = options.mouse === true || typeof options.mouse === "object" && options.mouse !== null;
  frame.wheelRows = positive(options.wheelRows, 3);
  const surfaces = options.surfaces !== false && (options.colors ?? colorDepthOf(process.env)) === "truecolor";
  frame.surfaces = surfaces;
  function setBackground(background) {
    if (background === null || background === frame.background) {
      return;
    }
    frame.background = background;
    if (!surfaces) {
      return;
    }
    frame.tint = surfaceFor(background);
    if (frame.surfaceUsed) {
      frame.redraw();
    }
  }
  function unhandledMouse(item) {
    if (modalOpen()) {
      return UNHANDLED;
    }
    if (options.keys?.(item, frame)) {
      frame.redraw();
      return APP;
    }
    return UNHANDLED;
  }
  function point(item, mouse2) {
    frame.pointer.x = mouse2.x;
    frame.pointer.y = mouse2.y;
    const top = topLayer();
    const outsideOwner = top?.onOutsidePressOwner ?? "";
    if (top?.onOutsidePress && mouse2.action === "press") {
      const on = top.contains ? top.contains(mouse2.x, mouse2.y) : inside(top.rect, mouse2.x, mouse2.y);
      if (!on && allowedOwner(outsideOwner) && top.onOutsidePress(item)) {
        frame.redraw();
        return COMPONENT;
      }
    }
    const trapping = modalOpen();
    const regions = frame.regions;
    if (mouse2.action.startsWith("scroll-") && !options.wheelAsArrows) {
      for (let index = regions.length - 1; index >= 0; index--) {
        const region = regions[index];
        if (!region || trapping && !region.trapped || !inside(region.rect, mouse2.x, mouse2.y)) {
          continue;
        }
        if (region.disabled) {
          continue;
        }
        frame.pointerRoot = region.root;
        const took = region.wheel?.(item) === true || region.mouse?.(item) === true;
        frame.pointerRoot = "";
        if (took) {
          frame.redraw();
          return COMPONENT;
        }
      }
      return trapping ? UNHANDLED : unhandledMouse(item);
    }
    for (let index = regions.length - 1; index >= 0; index--) {
      const region = regions[index];
      if (!region || trapping && !region.trapped || !inside(region.rect, mouse2.x, mouse2.y)) {
        continue;
      }
      const click = mouse2.action === "press" && mouse2.button === "left";
      if (click && region.owner && !region.disabled) {
        focus(region.owner, "click");
      }
      let tookMouse = false;
      if (!region.disabled) {
        frame.pointerRoot = region.root;
        tookMouse = region.mouse?.(item) === true;
        frame.pointerRoot = "";
      }
      if (tookMouse) {
        frame.redraw();
        return COMPONENT;
      }
      if (click && !region.disabled && (region.owner || region.press)) {
        frame.pointerRoot = region.root;
        region.press?.(item);
        frame.pointerRoot = "";
        frame.redraw();
        return COMPONENT;
      }
      const arrow = ARROWS[mouse2.action];
      if (arrow && !region.disabled) {
        const owner = region.owner ? targetOf2(region.owner) : void 0;
        if (region.keys?.(arrowKey(arrow))) {
          frame.redraw();
          return COMPONENT;
        }
        if (owner && owner.keys !== region.keys && owner.keys(arrowKey(arrow))) {
          frame.redraw();
          return COMPONENT;
        }
      }
    }
    if (trapping) {
      return UNHANDLED;
    }
    return unhandledMouse(item);
  }
  function route(item) {
    if (item.name === "reply") {
      setBackground(backgroundFrom(item.text));
    }
    if (frame.captureKey !== null) {
      const result = frame.captureKey(item);
      if (result === 3) {
        return unhandledMouse(item);
      }
      if (result !== 0) {
        frame.redraw();
        return result === 2 ? APP : COMPONENT;
      }
    }
    if (track2(item)) {
      return UNHANDLED;
    }
    if (item.mouse) {
      return point(item, item.mouse);
    }
    const top = topLayer();
    const firstOwner = top?.keysFirstOwner ?? "";
    if (top?.keysFirst && allowedOwner(firstOwner) && top.keysFirst(item)) {
      frame.redraw();
      return APP;
    }
    if (frame.keysFirstAllowed) {
      const current = frame.focusables.find((candidate) => candidate.id === frame.focused);
      if (current && !frame.keysFirstAllowed(current.root)) {
        return UNHANDLED;
      }
    }
    if (item.name === "tab" && !item.ctrl && !item.alt || matchesShortcut(item, "shift+tab")) {
      const current = eligible().find((candidate) => candidate.id === frame.focused);
      if (current?.acceptsTab && current.keys(item)) {
        frame.redraw();
        return COMPONENT;
      }
      const order = tabOrder();
      if (order.length && item.name !== "paste") {
        const at = order.findIndex((candidate) => candidate.id === frame.focused);
        if (at < 0) {
          frame.focused = order[item.shift ? order.length - 1 : 0].id;
          focusReason = item.shift ? "shift-tab" : "tab";
        } else {
          const step2 = item.shift ? order.length - 1 : 1;
          frame.focused = order[(at + step2) % order.length].id;
          focusReason = item.shift ? "shift-tab" : "tab";
        }
        frame.redraw();
        return COMPONENT;
      }
    }
    const focused = eligible().find((candidate) => candidate.id === frame.focused);
    if (focused?.keys(item)) {
      frame.redraw();
      return COMPONENT;
    }
    const keysOwner = top?.keysOwner ?? "";
    if (top?.keys && allowedOwner(keysOwner) && top.keys(item)) {
      frame.redraw();
      return APP;
    }
    const escapeOwner = top?.onEscapeOwner ?? "";
    if (item.name === "escape" && top?.onEscape && allowedOwner(escapeOwner) && top.onEscape(item)) {
      frame.redraw();
      return APP;
    }
    if (modalOpen()) {
      return UNHANDLED;
    }
    if (options.keys?.(item, frame)) {
      frame.redraw();
      return APP;
    }
    return UNHANDLED;
  }
  function resize(nextColumns, nextRows) {
    cells2 = createCells(nextColumns, nextRows);
    frame.cells = cells2;
    frame.rect = { x: 0, y: 0, columns: nextColumns, rows: nextRows };
    frame.redraw();
  }
  function press(shortcut) {
    const parts = shortcut.split("+");
    const name = parts[parts.length - 1];
    const space = name === "space";
    const single = space || name.length === 1;
    return key2({
      name: single ? "char" : name,
      text: single ? space ? " " : name : "",
      base: single ? space || name === " " ? "space" : name.toLowerCase() : name,
      event: "press",
      ctrl: parts.includes("ctrl"),
      alt: parts.includes("alt"),
      shift: parts.includes("shift"),
      alone: true
    });
  }
  function type(text2) {
    for (const char of text2) {
      key2({
        name: "char",
        text: char,
        base: char === " " ? "space" : char.toLowerCase(),
        event: "press",
        ctrl: false,
        alt: false,
        shift: false,
        alone: true
      });
    }
  }
  function screen() {
    const lines = [];
    for (let row = 0; row < frame.cells.rows; row++) {
      lines.push(rowText(frame.cells, row).trimEnd());
    }
    return lines;
  }
  return {
    frame,
    styles,
    surfaces,
    setBackground,
    draw,
    key: key2,
    keys,
    press,
    type,
    screen,
    resize,
    get dirty() {
      return dirty;
    },
    /** Takes the frame drawn since the last call, if there is one. */
    takeFrame: () => {
      const fresh = unpainted;
      unpainted = false;
      return fresh;
    },
    onDirty: (callback) => {
      scheduled = callback;
    }
  };
}
function runApp(options) {
  const agent = options.agent;
  const mcp = agent?.serve() ?? false;
  let terminal = null;
  const inline = options.rows !== void 0;
  const height = (screen) => inline ? Math.max(1, Math.min(options.rows ?? 1, screen)) : screen;
  const columns = options.output ? options.output.columns || 80 : process.stdout.columns || 80;
  const rows = height(options.output ? options.output.rows || 24 : process.stdout.rows || 24);
  const started = performance.now();
  const clock = () => performance.now() - started;
  const loop = createLoop(options, columns, rows, clock);
  const capture = options.mouse === void 0 || options.mouse === false ? true : options.mouse;
  let wantedMouse = loop.frame.mouse;
  let asked = false;
  const plain = plainOutput(process.env, options.output ? options.output.isTTY === true : process.stdout.isTTY === true);
  const renderer = createRenderer(loop.styles, {
    colors: options.colors ?? colorDepthOf(process.env),
    inline,
    plain
  });
  let pending = false;
  let shown = null;
  const painted = new Float64Array(FPS_WINDOW);
  let paints = 0;
  const interval = options.fps && options.fps > 0 ? 1e3 / options.fps : 0;
  let ticker = null;
  let animator = null;
  let due = 0;
  let stoppedWith = null;
  let awaiting = false;
  let halted = false;
  let settleDone = null;
  const completion = new Promise((resolve5) => {
    settleDone = resolve5;
  });
  function finish(code2) {
    if (stoppedWith !== null) {
      return;
    }
    stoppedWith = code2;
    settleDone?.(code2);
  }
  function measure(now) {
    let count2 = 0;
    const kept = Math.min(paints, FPS_WINDOW);
    for (let index = 0; index < kept; index++) {
      if (now - (painted[index] ?? 0) < 1e3) {
        count2++;
      }
    }
    return count2;
  }
  function paint2(final = false) {
    pending = false;
    if (!terminal || halted) {
      return;
    }
    if (loop.dirty) {
      loop.frame.fps = measure(clock());
      loop.draw();
    }
    if (loop.frame.mouse !== wantedMouse) {
      wantedMouse = loop.frame.mouse;
      terminal.setMouse(wantedMouse ? capture : false);
    }
    if (!loop.takeFrame()) {
      return;
    }
    if ((!plain || inline) && loop.frame.animating && !interval && !animator) {
      animator = setTimeout(animateFrame, ANIMATION_INTERVAL);
    }
    if (!plain) {
      const graphics = loop.frame.graphicsOut;
      if (graphics.length) {
        terminal.write(SYNC_START);
        for (const piece of graphics) {
          if (passthrough) {
            for (const wrapped of passthroughPieces(piece)) {
              terminal.write(wrapped);
            }
          } else {
            terminal.write(piece);
          }
        }
        graphics.length = 0;
      }
    }
    if (!plain) {
      const shape = renderer.shapeBytes(loop.frame.cursor);
      if (shape.length) {
        terminal.write(shape);
      }
    }
    const bytes = renderer.render(loop.frame.cells, loop.frame.cursor);
    if (plain) {
      if (!inline && !final) {
        return;
      }
      if (shown && sameBytes(shown, bytes)) {
        return;
      }
      shown = bytes.slice();
    }
    terminal.write(bytes);
    if (!asked && !final && !plain && loop.surfaces && loop.frame.surfaceUsed && process.env.TERM !== "linux") {
      asked = true;
      terminal.askBackground();
    }
    painted[paints % FPS_WINDOW] = clock();
    paints++;
  }
  function animateFrame() {
    animator = null;
    if (terminal && !halted) {
      loop.frame.redraw();
    }
  }
  function tick() {
    ticker = null;
    if (!terminal || halted) {
      return;
    }
    loop.frame.redraw();
    const now = clock();
    due = Math.max(due + interval, now);
    ticker = setTimeout(tick, due - now);
  }
  loop.onDirty(() => {
    if (!pending && !halted) {
      pending = true;
      setImmediate(paint2);
    }
  });
  function halt() {
    halted = true;
    if (ticker) {
      clearTimeout(ticker);
      ticker = null;
    }
    if (animator) {
      clearTimeout(animator);
      animator = null;
    }
  }
  function release4() {
    if (ticker) {
      clearTimeout(ticker);
      ticker = null;
    }
    if (animator) {
      clearTimeout(animator);
      animator = null;
    }
    loop.frame.redraw();
    paint2(true);
    terminal?.restore();
    terminal = null;
  }
  function stop() {
    release4();
    finish(0);
  }
  function exit(code2 = 0) {
    release4();
    finish(code2);
    process.exit(code2);
  }
  function interrupt(code2) {
    release4();
    finish(code2);
    if (awaiting) {
      process.exitCode = code2;
    } else {
      process.exit(code2);
    }
  }
  const app = {
    frame: loop.frame,
    stop,
    exit,
    /**
     * A promise that settles when the app stops, with the code it stopped with: 0 for `stop`,
     * `exit`'s code, or 130 for an unhandled Ctrl+C. Calling it takes over Ctrl+C: the terminal
     * is given back and the promise settles, instead of the process exiting at once.
     */
    done: () => {
      awaiting = true;
      return completion;
    },
    redraw: () => loop.frame.redraw(),
    /**
     * Moves the focus to a part by its id, or to a component's id for its first part that takes
     * keys. False when it isn't drawn, takes no keys, or a dialog keeps it out.
     */
    focus: (id) => {
      const moved = loop.frame.focus(id);
      if (moved) {
        paint2();
      }
      return moved;
    },
    /** The id of the part with the focus, or "" when none takes it. */
    focused: () => loop.frame.focused,
    /** Draws now what changed, instead of on the next turn of the event loop. */
    settle: paint2,
    press: (shortcut) => {
      loop.press(shortcut);
      paint2();
    },
    type: (text2) => {
      loop.type(text2);
      paint2();
    },
    screen: () => {
      paint2();
      return loop.screen();
    }
  };
  if (mcp) {
    return app;
  }
  loop.frame.copy = (value) => {
    terminal?.copy(value);
  };
  const passthrough = !plain && options.graphicsPassthrough === true;
  loop.frame.graphics = !plain && (graphicsOf(process.env) || passthrough) && (options.colors ?? colorDepthOf(process.env)) === "truecolor";
  function unhandled(item) {
    if (matchesShortcut(item, "ctrl+c")) {
      interrupt(130);
    } else if (matchesShortcut(item, "ctrl+z")) {
      terminal?.suspend();
    }
  }
  terminal = bindTerminal({
    input: options.input,
    output: options.output,
    inline,
    plain,
    keyEvents: options.heldKeys ?? false,
    keyDelays: options.keyDelays,
    mouse: inline ? false : options.mouse ?? false,
    onSignal: options.onSignal,
    onSignalStart: halt,
    onKey: (item) => {
      if (!loop.key(item)) {
        unhandled(item);
      }
    },
    onKeys: (items) => loop.keys(items, unhandled),
    onResize: (size) => {
      renderer.resize(size.columns);
      loop.resize(size.columns, height(size.rows));
    },
    onPixels: (cell, screen) => {
      loop.frame.cellSize = cell;
      loop.frame.pixelSize = screen;
      loop.frame.redraw();
      paint2();
    },
    onRestore: () => inline ? renderer.leave() : renderer.shapeReset(),
    onResume: () => {
      renderer.invalidate();
      loop.frame.redraw();
      paint2();
    }
  });
  paint2();
  if (interval) {
    due = clock();
    tick();
  }
  agent?.listen(app);
  return app;
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/behaviors/scroll.js
function scrollIntoView(offset, index, rows, total) {
  const most = Math.max(0, total - rows);
  let next2 = offset;
  if (index < next2) {
    next2 = index;
  } else if (index >= next2 + rows) {
    next2 = index - rows + 1;
  }
  return Math.max(0, Math.min(most, next2));
}

// node_modules/.pnpm/tui@0.5.3/node_modules/tui/dist/behaviors/text-editing.js
function after(text2, index) {
  return index >= text2.length ? text2.length : clusterEnd(clusterAt(text2, index));
}
function before(text2, index) {
  let at = 0;
  let previous = 0;
  while (at < index && at < text2.length) {
    previous = at;
    at = clusterEnd(clusterAt(text2, at));
  }
  return previous;
}
function isWordChar(char) {
  return char !== "" && !/\s/.test(char) && !/[.,;:!?'"()[\]{}<>/\\|`~@#$%^&*+=-]/.test(char);
}
function wordAfter(text2, index) {
  let at = index;
  while (at < text2.length && !isWordChar(text2[at] ?? "")) {
    at = after(text2, at);
  }
  while (at < text2.length && isWordChar(text2[at] ?? "")) {
    at = after(text2, at);
  }
  return at;
}
function wordBefore(text2, index) {
  let at = 0;
  let start = 0;
  let ended = 0;
  let word2 = false;
  while (at < index && at < text2.length) {
    const next2 = isWordChar(text2[at] ?? "");
    if (next2 && !word2) {
      start = at;
    } else if (!next2 && word2) {
      ended = start;
    }
    word2 = next2;
    at = clusterEnd(clusterAt(text2, at));
  }
  return word2 ? start : ended;
}
function editText(state, key2) {
  const { value } = state;
  const cursor = Math.max(0, Math.min(value.length, state.cursor));
  const replace = (start, end, text2, reason) => {
    const edited = value.slice(0, start) + text2 + value.slice(end);
    return {
      value: edited,
      cursor: clusterBoundary(edited, start + text2.length),
      reason
    };
  };
  const move = (to) => ({ value, cursor: to, reason: "cursor" });
  const ctrl = (letter) => key2.ctrl && !key2.alt && key2.name === "char" && key2.text === letter;
  const alt = (letter) => key2.alt && !key2.ctrl && key2.name === "char" && key2.text === letter;
  if (key2.name === "paste") {
    return replace(cursor, cursor, key2.text.replace(/\r\n|\r|\n|\t/g, " "), "input-change");
  }
  if (key2.name === "char" && !key2.ctrl && !key2.alt) {
    return replace(cursor, cursor, key2.text, "input-change");
  }
  if (key2.name === "left") {
    return move(key2.alt || key2.ctrl ? wordBefore(value, cursor) : before(value, cursor));
  }
  if (key2.name === "right") {
    return move(key2.alt || key2.ctrl ? wordAfter(value, cursor) : after(value, cursor));
  }
  if (key2.name === "home" || ctrl("a")) {
    return move(0);
  }
  if (key2.name === "end" || ctrl("e")) {
    return move(value.length);
  }
  if (alt("b")) {
    return move(wordBefore(value, cursor));
  }
  if (alt("f")) {
    return move(wordAfter(value, cursor));
  }
  if (key2.name === "backspace") {
    const start = key2.alt || key2.ctrl ? wordBefore(value, cursor) : before(value, cursor);
    return start === cursor ? null : replace(start, cursor, "", "input-change");
  }
  if (ctrl("w")) {
    const start = wordBefore(value, cursor);
    return start === cursor ? null : replace(start, cursor, "", "input-change");
  }
  if (key2.name === "delete" || ctrl("d")) {
    const end = after(value, cursor);
    return end === cursor ? null : replace(cursor, end, "", "input-change");
  }
  if (alt("d")) {
    const end = wordAfter(value, cursor);
    return end === cursor ? null : replace(cursor, end, "", "input-change");
  }
  if (ctrl("u")) {
    return cursor === 0 ? null : replace(0, cursor, "", "input-change");
  }
  if (ctrl("k")) {
    return cursor === value.length ? null : replace(cursor, value.length, "", "input-change");
  }
  return null;
}
function createTextEditing() {
  return { edit: editText };
}

// src/app/args.ts
var USAGE = `Usage: sesessionist --client ID --host-session ID [--return-block ID] --definitions JSON
                        [--server ENDPOINT] [--startup [--notify-socket PATH]]
       sesessionist startup

SE/SESSION/IST, a session launcher for Rex. The Rex action
sesessionist opens it in a floating pane; it is not meant to be run by hand.

Options:
  --server ENDPOINT     the local Rex server, unix:PATH (default: $REX_SERVER)
  --client ID           the Rex client that every request is made as (rex -C ID)
  --host-session ID     the session the launcher pane belongs to
  --return-block ID     the block to focus again when the launcher is dismissed
  --definitions JSON    the presets and projects, as the Lua action validated them
  --startup             opened by the Startup command
  --notify-socket PATH  where to report a switch to another session (with --startup)
  -h, --help            show this help and exit
  --version             show the version, the build and the plugin's directory, and exit
`;
var INCOMPLETE = "Open the launcher from the Rex app to supply its client, definitions and session.";
var UNKNOWN = "Unknown launcher entry. Close this pane and reopen the launcher.";
var VALUED = ["--server", "--client", "--host-session", "--return-block", "--definitions", "--notify-socket"];
var refused = (message2) => ({ kind: "refused", message: message2 });
function parseArgs(argv) {
  if (argv[0] === "startup") return { kind: "startup", argv: argv.slice(1) };
  if (argv[0] === "job") {
    const [, job, payloadPath, ...rest] = argv;
    if (!job || !payloadPath || rest.length > 0) return refused(UNKNOWN);
    return { kind: "job", job, payloadPath };
  }
  const values = /* @__PURE__ */ new Map();
  let startup = false;
  for (let at = 0; at < argv.length; at++) {
    const option = argv[at];
    if (option === "--help" || option === "-h") return { kind: "help" };
    if (option === "--version") return { kind: "version" };
    if (option === "--startup") {
      startup = true;
      continue;
    }
    if (!VALUED.includes(option)) return refused(UNKNOWN);
    const value = argv[++at];
    if (value === void 0 || values.has(option)) return refused(UNKNOWN);
    values.set(option, value);
  }
  const server = values.get("--server");
  const client = values.get("--client");
  const hostSession = values.get("--host-session");
  const definitions = values.get("--definitions");
  const returnBlock = values.get("--return-block");
  const notifySocket = values.get("--notify-socket");
  if (!client || !definitions || !hostSession || !/^session:./s.test(hostSession)) return refused(INCOMPLETE);
  if (returnBlock !== void 0 && !/^block:./s.test(returnBlock)) return refused(UNKNOWN);
  if (notifySocket !== void 0 && (!startup || notifySocket === "")) return refused(UNKNOWN);
  return {
    kind: "launcher",
    args: {
      client,
      hostSession,
      definitions,
      ...server !== void 0 && { server },
      ...returnBlock !== void 0 && { returnBlock },
      ...startup && { startup: notifySocket === void 0 ? {} : { notifySocket } }
    }
  };
}

// src/app/context.ts
import { homedir as homedir2 } from "node:os";

// src/definitions.ts
function fail(where, why) {
  throw new Error(`${where}: ${why}`);
}
function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function object(value, where, allowed) {
  if (!isPlainObject(value)) fail(where, "expected an object");
  for (const key2 of Object.keys(value)) {
    if (!allowed.includes(key2)) fail(where, `unsupported field ${key2}`);
  }
  return value;
}
function isEmptyList(value) {
  return Array.isArray(value) && value.length === 0;
}
function string(value, where) {
  if (typeof value !== "string" || value === "") fail(where, "expected a nonempty string");
  if (value.includes("\0")) fail(where, "contains NUL");
  if (!value.isWellFormed()) fail(where, "invalid Unicode");
  return value;
}
function optionalString(value, where) {
  return value === void 0 ? void 0 : string(value, where);
}
function layout(value, where) {
  if (isEmptyList(value)) return {};
  if (!isPlainObject(value) || value.split === void 0) {
    const label = optionalString(object(value, where, ["label"]).label, `${where}.label`);
    return label === void 0 ? {} : { label };
  }
  const fields = object(value, where, ["split", "ratio", "first", "second"]);
  const split2 = fields.split;
  if (split2 !== "rows" && split2 !== "columns") fail(where, "split must be rows or columns");
  const ratio = fields.ratio;
  if (ratio !== void 0 && !(typeof ratio === "number" && ratio > 0 && ratio < 1)) {
    fail(where, "ratio must be strictly between 0 and 1");
  }
  const node = {
    split: split2,
    first: layout(fields.first, `${where}.first`),
    second: layout(fields.second, `${where}.second`)
  };
  if (ratio !== void 0) node.ratio = ratio;
  return node;
}
function preset(value, where) {
  const fields = object(value, where, ["label", "base_dir", "tabs"]);
  const result = { tabs: [] };
  const label = optionalString(fields.label, `${where}.label`);
  if (label !== void 0) result.label = label;
  const baseDir = optionalString(fields.base_dir, `${where}.base_dir`);
  if (baseDir !== void 0) result.base_dir = baseDir;
  if (!Array.isArray(fields.tabs)) fail(`${where}.tabs`, "expected a list");
  if (fields.tabs.length === 0) fail(where, "expected a nonempty tab list");
  fields.tabs.forEach((item, index) => {
    const path = `${where}.tabs[${index + 1}]`;
    const tab = object(item, path, ["label", "layout"]);
    const entry2 = { layout: layout(tab.layout, `${path}.layout`) };
    const tabLabel = optionalString(tab.label, `${path}.label`);
    if (tabLabel !== void 0) entry2.label = tabLabel;
    result.tabs.push(entry2);
  });
  return result;
}
function project(value, where) {
  const fields = object(value, where, ["preset", "name", "root"]);
  return {
    preset: string(fields.preset, `${where}.preset`),
    name: string(fields.name, `${where}.name`),
    root: string(fields.root, `${where}.root`)
  };
}
function keyed(value, where, noun, item) {
  const result = /* @__PURE__ */ Object.create(null);
  if (isEmptyList(value)) return result;
  if (!isPlainObject(value)) fail(where, "expected an object");
  for (const [id, entry2] of Object.entries(value)) {
    string(id, `${noun} ID`);
    result[id] = item(entry2, `${where}.${id}`);
  }
  return result;
}
function projectOrder(value, projects) {
  if (!Array.isArray(value)) fail("project_order", "expected a list");
  const order = [];
  const seen = /* @__PURE__ */ new Set();
  value.forEach((item, index) => {
    const where = `project_order[${index + 1}]`;
    const id = string(item, where);
    if (!Object.hasOwn(projects, id)) fail(where, `unknown project ID ${id}`);
    if (seen.has(id)) fail(where, `duplicate project ID ${id}`);
    seen.add(id);
    order.push(id);
  });
  for (const id of Object.keys(projects)) {
    if (!seen.has(id)) fail("project_order", `missing project ID ${id}`);
  }
  return order;
}
function validateDefinitions(value) {
  const fields = object(value, "definitions", ["version", "presets", "projects", "project_order"]);
  if (fields.version !== 1) fail("version", "expected version 1");
  const presets = keyed(fields.presets, "presets", "preset", preset);
  const projects = keyed(fields.projects, "projects", "project", project);
  const result = { version: 1, presets, projects };
  if (fields.project_order !== void 0) result.project_order = projectOrder(fields.project_order, projects);
  return result;
}
function parseDefinitionsJson(text2) {
  let value;
  try {
    value = JSON.parse(text2);
  } catch (error) {
    fail("definitions", `not valid JSON (${error instanceof Error ? error.message : String(error)})`);
  }
  return validateDefinitions(value);
}

// src/launch/lock.ts
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

// src/rex/client.ts
import { spawn } from "node:child_process";
import { constants } from "node:os";
import { getSystemErrorMap } from "node:util";
var UNEXPECTED_LIST = "Rex returned an unexpected session list.";
function checkServer(server) {
  if (server?.startsWith("unix:")) return { ok: true, server };
  return { ok: false, message: `REX_SERVER must name the local unix server (got: '${server ?? ""}').` };
}
function rexArgv(env, args) {
  if (!env.client) throw new Error("No Rex client ID.");
  return [env.bin, "--autostart=false", "--server", env.server, "-C", env.client, ...args];
}
function rexServerArgv(env, args) {
  return [env.bin, "--autostart=false", "--server", env.server, ...args];
}
function runRex(env, args, opts = {}) {
  return runArgv(rexArgv(env, args), opts);
}
function runArgv(argv, opts = {}) {
  const [file = "", ...args] = argv;
  return new Promise((resolve5) => {
    const stdout = [];
    const stderr = [];
    let timedOut = false;
    let timer;
    const notRun = (error) => {
      clearTimeout(timer);
      const spawnError2 = systemReason(error);
      resolve5({ code: 127, stdout: "", stderr: `Couldn't run ${file}: ${spawnError2}`, spawnError: spawnError2 });
    };
    let child;
    try {
      child = spawn(file, args, { stdio: ["ignore", "pipe", "pipe"], shell: false });
    } catch (error) {
      notRun(error);
      return;
    }
    child.once("error", (error) => {
      if (child.pid === void 0) notRun(error);
    });
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.once("close", (code2, signal) => {
      clearTimeout(timer);
      if (child.pid === void 0) return;
      const out = decode(stdout);
      const err = decode(stderr);
      const result = {
        code: code2 ?? -(signal ? constants.signals[signal] : 1),
        stdout: out.text,
        stderr: err.text
      };
      if (timedOut) result.timedOut = true;
      if (!out.valid || !err.valid) result.undecodable = true;
      resolve5(result);
    });
    if (opts.timeoutMs !== void 0) {
      timer = setTimeout(() => {
        timedOut = true;
        child.kill("SIGKILL");
        child.stdout.destroy();
        child.stderr.destroy();
      }, opts.timeoutMs);
    }
  });
}
function decode(chunks) {
  const bytes = Buffer.concat(chunks);
  try {
    return { text: new TextDecoder("utf-8", { ignoreBOM: true, fatal: true }).decode(bytes), valid: true };
  } catch {
    return { text: new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes), valid: false };
  }
}
function systemReason(error) {
  const errno = error?.errno;
  const known = typeof errno === "number" ? getSystemErrorMap().get(errno) : void 0;
  return known?.[1] ?? (error instanceof Error ? error.message : String(error));
}
function hasControls(text2) {
  return /[\u0000-\u001f\u007f-\u009f]/.test(text2);
}
function usableId(value) {
  return typeof value === "string" && value.trim() !== "" && value.isWellFormed() && !hasControls(value);
}
function parseSessionList(stdout, opts = {}) {
  const text2 = stdout.startsWith("\uFEFF") ? stdout.slice(1) : stdout;
  let reply;
  try {
    reply = JSON.parse(text2);
  } catch {
    throw new Error(UNEXPECTED_LIST);
  }
  const sessions = isObject(reply) ? reply.sessions : void 0;
  if (!Array.isArray(sessions) || hasLoneHighSurrogate(text2)) throw new Error(UNEXPECTED_LIST);
  return sessions.map((session) => {
    if (!isObject(session)) throw new Error(UNEXPECTED_LIST);
    const { session_id: id, label } = session;
    if (typeof id !== "string" || id === "" || hasControls(id)) throw new Error(UNEXPECTED_LIST);
    if (opts.requireLabels && (typeof label !== "string" || !usableId(id))) throw new Error(UNEXPECTED_LIST);
    return { session_id: id.toWellFormed(), label: labelText(label).toWellFormed() };
  });
}
function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function labelText(label) {
  if (typeof label === "string") return label;
  return label === void 0 || label === null || label === false ? "" : JSON.stringify(label);
}
function hasLoneHighSurrogate(json) {
  if (!json.isWellFormed()) return true;
  for (const escape of json.matchAll(/\\(?:u([0-9a-fA-F]{4})|[^u])/g)) {
    if (escape[1] === void 0 || !/^d[89ab]/i.test(escape[1])) continue;
    if (!/^\\ud[c-f]/i.test(json.slice(escape.index + 6, escape.index + 10))) return true;
  }
  return false;
}
var listArgs = ["api", "call", "session.list"];
async function listSessions(env, opts = {}) {
  const result = await runRex(env, [...listArgs], opts);
  if (result.spawnError !== void 0) return { ok: false, message: missingRexMessage(env, result.spawnError) };
  if (result.code !== 0) {
    const status = result.timedOut ? "no reply in time" : `rex exit ${result.code}`;
    return { ok: false, message: withDiagnostic(`Couldn't list running sessions (${status}).`, result.stderr) };
  }
  if (opts.requireLabels && result.undecodable) return { ok: false, message: UNEXPECTED_LIST };
  try {
    return { ok: true, sessions: parseSessionList(result.stdout, opts) };
  } catch {
    return { ok: false, message: UNEXPECTED_LIST };
  }
}
function missingRexMessage(env, spawnError2) {
  if (env.bin.includes("/")) return `Couldn't run ${env.bin}: ${spawnError2}`;
  return `Required tool not found: ${env.bin}
PATH=${process.env.PATH ?? ""}`;
}
function withDiagnostic(message2, stderr) {
  const diagnostic = stderr.trim();
  return diagnostic ? `${message2}

${diagnostic}` : message2;
}

// src/launch/lock.ts
var BUSY = "Another launch is creating a session. Try again shortly.";
var DIRECTORY = `rex-sesessionist-${process.getuid()}`;
function privateDirectory(env = process.env) {
  return join(env.TMPDIR?.startsWith("/") ? env.TMPDIR : "/tmp", DIRECTORY);
}
function lockDirectory() {
  return join("/tmp", DIRECTORY);
}
function privateDirectoryId(dir) {
  const info = lstatSync(resolve(dir), { bigint: true, throwIfNoEntry: false });
  if (!info?.isDirectory() || info.uid !== BigInt(process.getuid()) || (info.mode & 0o077n) !== 0n) return void 0;
  return `${info.dev}:${info.ino}`;
}
function preparePrivateDirectory(dir, use) {
  try {
    mkdirSync(dir, { mode: 448 });
  } catch (error) {
    if (error.code !== "EEXIST") {
      return `Couldn't create the ${use} directory ${dir}: ${systemReason(error)}`;
    }
  }
  return privateDirectoryId(dir) === void 0 ? unsafeDirectory(dir, use) : void 0;
}
var unsafeDirectory = (dir, use) => `Unsafe ${use} directory ${dir} (needs a private directory owned by you).`;
function lockKey(server) {
  const path = realPath(socketPath(server));
  const directory = dirname(path);
  let folder;
  try {
    folder = statSync(directory, { bigint: true });
  } catch {
    return path;
  }
  return `${folder.dev}:${folder.ino}/${storedName(path) ?? basename(path)}`;
}
function socketPath(server) {
  const url = server.replace(/[\t\r\n]/g, "");
  const encoded = url.replace(/^unix:(\/\/)?/, "").replace(/[?#].*$/s, "");
  const bytes = encoded.replace(/(?:%[0-9a-fA-F]{2})+/g, (run) => Buffer.from(run.replaceAll("%", ""), "hex").toString("utf8"));
  if (bytes.includes("\0")) throw new Error("The socket path contains a NUL byte.");
  return bytes;
}
function realPath(path) {
  const pending = (path.startsWith("/") ? path : `${process.cwd()}/${path}`).split("/").reverse();
  let links = 0;
  let done = "/";
  while (pending.length > 0) {
    const part = pending.pop();
    if (!part || part === ".") continue;
    if (part === "..") {
      done = dirname(done);
      continue;
    }
    const next2 = join(done, part);
    let target;
    try {
      target = links < 40 ? readlinkSync(next2) : void 0;
    } catch {
      target = void 0;
    }
    if (target === void 0) {
      done = next2;
      continue;
    }
    links++;
    if (target.startsWith("/")) done = "/";
    pending.push(...target.split("/").reverse());
  }
  return done;
}
function storedName(path) {
  try {
    const socket = statSync(path, { bigint: true });
    const directory = dirname(path);
    return readdirSync(directory).sort().find((name) => {
      const entry2 = lstatSync(join(directory, name), { bigint: true, throwIfNoEntry: false });
      return entry2?.ino === socket.ino && entry2.dev === socket.dev;
    });
  } catch {
    return void 0;
  }
}
async function withCreationLock(server, fn, opts = {}) {
  const { dir = lockDirectory(), signal, timeoutMs = 5e3, retryMs = 100 } = opts;
  const checked = checkServer(server);
  if (!checked.ok) return { ok: false, message: checked.message };
  let key2;
  try {
    key2 = lockKey(server);
  } catch {
    return { ok: false, message: `REX_SERVER must name the local unix server (got: '${server}').` };
  }
  const stopped = "Stopped waiting for the launch lock.";
  if (signal?.aborted) return { ok: false, message: stopped, aborted: true };
  const unsafe = preparePrivateDirectory(dir, "launch lock");
  if (unsafe !== void 0) return { ok: false, message: unsafe };
  const lock = join(dir, `create-${createHash("sha256").update(key2).digest("hex").slice(0, 16)}.lock`);
  const owner = `owner-${randomUUID()}`;
  const prepared = `${lock}.${owner}`;
  try {
    mkdirSync(prepared, { mode: 448 });
    writeFileSync(join(prepared, owner), JSON.stringify({ pid: process.pid, started: ownStart() }), { mode: 384 });
    const deadline = performance.now() + timeoutMs;
    let expired = false;
    while (!publish(prepared, lock)) {
      const { freed, problem } = removeDeadOwners(lock);
      if (expired) {
        rmSync(prepared, { recursive: true, force: true });
        return { ok: false, message: problem ?? BUSY };
      }
      expired = performance.now() >= deadline;
      if (!freed && !expired) await sleep(retryMs, void 0, { signal });
    }
  } catch (error) {
    rmSync(prepared, { recursive: true, force: true });
    if (signal?.aborted) return { ok: false, message: stopped, aborted: true };
    return { ok: false, message: `Couldn't open the launch lock: ${systemReason(error)}` };
  }
  try {
    return { ok: true, value: await fn() };
  } finally {
    release2(lock, owner);
  }
}
function publish(prepared, lock) {
  try {
    renameSync(prepared, lock);
    return true;
  } catch (error) {
    const code2 = error.code;
    if (code2 === "ENOTEMPTY" || code2 === "EEXIST") return false;
    throw error;
  }
}
function release2(lock, owner) {
  try {
    unlinkSync(join(lock, owner));
    rmdirSync(lock);
  } catch {
  }
}
function removeDeadOwners(lock) {
  let freed = false;
  for (const name of entries(lock)) {
    const file = join(lock, name);
    let text2;
    try {
      text2 = readFileSync(file, "utf8");
    } catch (error) {
      if (!lstatSync(file, { throwIfNoEntry: false })) return { freed: true };
      return { freed: false, problem: `Couldn't read the launch lock ${file}: ${systemReason(error)}` };
    }
    if (isAlive(parseOwner(text2))) return { freed: false };
    rmSync(file, { force: true });
    freed = true;
  }
  return { freed };
}
function entries(lock) {
  try {
    return readdirSync(lock);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}
function parseOwner(text2) {
  try {
    const { pid, started } = JSON.parse(text2);
    return Number.isInteger(pid) && pid > 0 ? { pid, started } : void 0;
  } catch {
    return void 0;
  }
}
function isAlive(owner) {
  if (!owner) return false;
  try {
    process.kill(owner.pid, 0);
  } catch {
    return false;
  }
  const started = owner.started === null ? null : processStart(owner.pid);
  return started === null || started === owner.started;
}
var ownStarted;
function ownStart() {
  return ownStarted ??= processStart(process.pid);
}
function processStart(pid) {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "latin1");
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19] ?? null;
  } catch {
    const ps = spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], {
      encoding: "utf8",
      env: { PATH: "/bin:/usr/bin", LC_ALL: "C", TZ: "UTC" },
      stdio: ["ignore", "pipe", "ignore"]
    });
    const started = ps.status === 0 ? ps.stdout.trim() : "";
    return started === "" ? null : started;
  }
}

// src/state/document.ts
import { randomBytes } from "node:crypto";
import fs2 from "node:fs";
import { homedir } from "node:os";
import { basename as basename2, dirname as dirname2, isAbsolute, join as join3, resolve as resolve2 } from "node:path";

// src/state/held.ts
import fs from "node:fs";
import { join as join2 } from "node:path";
var { O_RDONLY, O_DIRECTORY, O_NOFOLLOW } = fs.constants;
var HeldDirectory = class _HeldDirectory {
  /** Its physical path when it was opened. */
  path;
  /** Whether a path leads to the directory itself, wherever it's moved. */
  pinned;
  #fd;
  #info;
  #self;
  /** Hold what's at `path`: a directory, not a link to one. `through` is another way there. */
  constructor(path, through = path) {
    this.path = path;
    this.#fd = fs.openSync(through, O_RDONLY | O_DIRECTORY | O_NOFOLLOW);
    this.#info = fs.fstatSync(this.#fd, { bigint: true });
    this.#self = process.platform === "darwin" ? `/.vol/${this.#info.dev}/${this.#info.ino}` : `/proc/self/fd/${this.#fd}`;
    this.pinned = this.isAt(this.#self);
  }
  /** Is it this directory that was seen, by its device and inode? */
  is(dev, ino) {
    return dev === this.#info.dev && ino === this.#info.ino;
  }
  /** Does `path` lead to this directory now? */
  isAt(path) {
    try {
      const info = fs.statSync(path, { bigint: true });
      return this.is(info.dev, info.ino);
    } catch {
      return false;
    }
  }
  /** Why nothing in it can be changed, if it isn't pinned. */
  get unpinned() {
    return `This system has no path to the open directory ${this.path} itself (/.vol on macOS, /proc on Linux), so a save might end up in another one.`;
  }
  /** The path to change its entry `name` by. Throws unless it's pinned: its name may be another directory's by now. */
  at(name) {
    if (!this.pinned) throw new Error(this.unpinned);
    return `${this.#self}/${name}`;
  }
  /** The path to read its entry `name` by. If it isn't pinned, that's by its name, which is only checked just before. */
  look(name) {
    if (this.pinned) return this.at(name);
    if (!this.isAt(this.path)) throw new Error(`${this.path} was replaced.`);
    return join2(this.path, name);
  }
  /** Make the directory `name` in it, unless something is there. Returns whether it did. */
  make(name) {
    try {
      fs.mkdirSync(this.at(name));
      return true;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      return false;
    }
  }
  /** Hold the directory `name` in it. */
  inside(name) {
    return new _HeldDirectory(join2(this.path, name), this.at(name));
  }
  /** `text`, such as a system error, with the directory's name instead of the path that at() gives. */
  named(text2) {
    return text2.replaceAll(`${this.#self}/`, () => `${this.path}/`);
  }
  close() {
    fs.closeSync(this.#fd);
  }
};

// src/state/document.ts
var CAPACITY = 15;
function defaultStatePath(env) {
  const xdg = env.XDG_STATE_HOME;
  const base = xdg !== void 0 && isAbsolute(xdg) ? xdg : join3(env.HOME || homedir(), ".local/state");
  return join3(base, "rex/sesessionist/mru.json");
}
function scan2(text2) {
  const scalars = [];
  const open = [];
  let previous = "";
  let i = 0;
  while (i < text2.length) {
    const start = i;
    const char = text2[i++];
    if (char === '"') {
      while (text2[i] !== '"') i += text2[i] === "\\" ? 2 : 1;
      i++;
      const keys = open.at(-1);
      if (!keys || previous === ":") continue;
      const key2 = JSON.parse(text2.slice(start, i));
      if (keys.has(key2)) throw new Error(`duplicate key ${JSON.stringify(key2)}`);
      keys.add(key2);
    } else if ("{}[],:".includes(char)) {
      if (char === "{") open.push(/* @__PURE__ */ new Set());
      else if (char === "[") open.push(null);
      else if (char === "}" || char === "]") open.pop();
      previous = char;
    } else if (!" 	\r\n".includes(char)) {
      while (i < text2.length && !",]} 	\r\n".includes(text2[i])) i++;
      scalars.push(text2.slice(start, i));
    }
  }
  return scalars;
}
function hasExactKeys(value, keys) {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).length === keys.length && keys.every((key2) => Object.hasOwn(value, key2));
}
function isText(value) {
  return typeof value === "string" && value !== "" && !value.includes("\0") && value.isWellFormed();
}
function isAbsolutePath(value) {
  return isText(value) && value.startsWith("/");
}
var CONTROLS = /[\u0000-\u001f\u007f-\u009f]/;
var SPACE2 = "[ \\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";
var ONLY_SPACE = new RegExp(`^${SPACE2}*$`);
var SPACE_AT_END = new RegExp(`^${SPACE2}|${SPACE2}$`);
function isSessionId(value) {
  return isText(value) && !CONTROLS.test(value) && !ONLY_SPACE.test(value);
}
function isBaseName(value) {
  return isText(value) && !CONTROLS.test(value) && !SPACE_AT_END.test(value) && [...value].length <= 128;
}
function isOrigin(value) {
  if (hasExactKeys(value, ["kind", "project_id"])) return value.kind === "project" && isText(value.project_id);
  return hasExactKeys(value, ["kind", "preset_id", "source_dir", "base_name"]) && value.kind === "adhoc" && isText(value.preset_id) && isAbsolutePath(value.source_dir) && isBaseName(value.base_name);
}
function isAssociation(value) {
  return hasExactKeys(value, ["root", "preset_id", "origin"]) && isAbsolutePath(value.root) && isText(value.preset_id) && isOrigin(value.origin);
}
function originsEqual(a, b) {
  if (a.kind === "project") return b.kind === "project" && a.project_id === b.project_id;
  return b.kind === "adhoc" && a.preset_id === b.preset_id && a.source_dir === b.source_dir && a.base_name === b.base_name;
}
function copySessions(sessions) {
  const copy = /* @__PURE__ */ Object.create(null);
  for (const [id, association] of Object.entries(sessions)) copy[id] = association;
  return copy;
}
function emptyDocument() {
  return { version: 1, entries: [], sessions: copySessions({}) };
}
function validateDocument(value) {
  if (!hasExactKeys(value, ["version", "entries", "sessions"])) {
    throw new Error("expected an object with exactly version, entries and sessions");
  }
  const { version, entries: entries2, sessions } = value;
  if (version !== 1) throw new Error("version: expected the integer 1");
  if (!Array.isArray(entries2)) throw new Error("entries: expected a list");
  if (entries2.length > CAPACITY) throw new Error(`entries: more than ${CAPACITY} launch origins`);
  const origins = [];
  for (const [index, entry2] of entries2.entries()) {
    if (!isOrigin(entry2)) throw new Error(`entries[${index}]: not a valid launch origin`);
    if (origins.some((origin) => originsEqual(origin, entry2))) throw new Error(`entries[${index}]: duplicate launch origin`);
    origins.push(entry2);
  }
  if (typeof sessions !== "object" || sessions === null || Array.isArray(sessions)) {
    throw new Error("sessions: expected an object");
  }
  for (const [id, association] of Object.entries(sessions)) {
    if (!isSessionId(id)) throw new Error(`sessions: unusable session ID ${JSON.stringify(id)}`);
    if (!isAssociation(association)) throw new Error(`sessions[${JSON.stringify(id)}]: not a valid association`);
  }
  return { version: 1, entries: origins, sessions: copySessions(sessions) };
}
function decode2(raw) {
  const text2 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
  const value = JSON.parse(text2);
  const scalars = scan2(text2);
  const doc = validateDocument(value);
  if (scalars[0] !== "1") throw new Error("version: expected the integer 1");
  return doc;
}
var message = (error) => error instanceof Error ? error.message : String(error);
var code = (error) => error.code;
function lstat(path) {
  try {
    return fs2.lstatSync(path, { bigint: true });
  } catch (error) {
    if (code(error) === "ENOENT") return null;
    throw error;
  }
}
function exists(path) {
  try {
    return lstat(path) !== null;
  } catch {
    return false;
  }
}
function readBytes(path, { follow = false } = {}) {
  const { O_RDONLY: O_RDONLY2, O_NONBLOCK, O_NOFOLLOW: O_NOFOLLOW2 } = fs2.constants;
  let fd;
  try {
    fd = fs2.openSync(path, O_RDONLY2 | O_NONBLOCK | (follow ? 0 : O_NOFOLLOW2));
  } catch (error) {
    if (code(error) === "ENOENT") return null;
    throw error;
  }
  try {
    if (!fs2.fstatSync(fd).isFile()) throw new Error(`Not a readable regular file: ${path}`);
    return fs2.readFileSync(fd);
  } finally {
    fs2.closeSync(fd);
  }
}
function physicalPath(path) {
  try {
    return fs2.realpathSync.native(path);
  } catch (error) {
    if (code(error) !== "ENOENT") throw error;
  }
  const parent = dirname2(path);
  if (parent === path) return path;
  const physical = join3(physicalPath(parent), basename2(path));
  return lstat(physical)?.isSymbolicLink() ? physicalPath(resolve2(dirname2(physical), fs2.readlinkSync(physical))) : physical;
}
function locate(path) {
  const missing = [];
  let existing = dirname2(path);
  let seen = lstat(existing);
  for (; seen === null; seen = lstat(existing)) {
    missing.unshift(basename2(existing));
    existing = dirname2(existing);
  }
  const linked = seen.isSymbolicLink();
  const link = linked && missing.length === 0 ? existing : lstat(path)?.isSymbolicLink() ? path : void 0;
  if (link !== void 0) throw new Error(`${link} is a symbolic link. Launch history is only kept in a real directory and file.`);
  const nearest = physicalPath(existing);
  if (linked) seen = lstat(nearest);
  return { directory: join3(nearest, ...missing), nearest, seen, missing };
}
function hold(path, made, first) {
  const place = first?.place ?? locate(path);
  if (first !== void 0) first.place = place;
  const { nearest, seen, missing } = place;
  if (missing.length > 0 && made === void 0) return void 0;
  let held;
  try {
    if (seen === null) throw new Error(`A symbolic link leads to ${nearest}, which doesn't exist.`);
    held = new HeldDirectory(nearest);
    if (!held.is(seen.dev, seen.ino)) throw new Error(`${nearest} was replaced while it was being opened.`);
    for (const name of missing) {
      if (held.make(name)) made?.push(join3(held.path, name));
      const inner = held.inside(name);
      held.close();
      held = inner;
    }
    if (!held.isAt(locate(path).directory)) throw new Error(`${dirname2(path)} was replaced while it was being opened.`);
    return held;
  } catch (error) {
    held?.close();
    locate(path);
    throw held === void 0 ? error : new Error(held.named(message(error)));
  }
}
var unreadable = (path, error) => ({ read: { status: "unreadable", doc: emptyDocument(), path, error: message(error) } });
function load(path, directory) {
  let raw;
  try {
    raw = directory ? readBytes(directory.look(basename2(path))) : null;
  } catch (error) {
    return unreadable(path, error);
  }
  if (raw === null) return { read: { status: "absent", doc: emptyDocument(), path } };
  try {
    return { read: { status: "valid", doc: decode2(raw), path } };
  } catch (error) {
    return { read: { status: "damaged", doc: emptyDocument(), path, error: message(error) }, damaged: raw };
  }
}
function readState(path) {
  let directory;
  try {
    directory = hold(path);
    const { read } = load(path, directory);
    return read.error === void 0 || !directory ? read : { ...read, error: directory.named(read.error) };
  } catch (error) {
    return unreadable(path, error).read;
  } finally {
    directory?.close();
  }
}
function applyOp(doc, op) {
  const sessions = copySessions(doc.sessions);
  if (op.op === "clear") return { version: 1, entries: [], sessions };
  const others = doc.entries.filter((entry2) => !originsEqual(entry2, op.origin));
  if (op.op === "remove") return { version: 1, entries: others, sessions };
  if (op.op === "launch") {
    sessions[op.session_id] = { origin: { ...op.origin }, preset_id: op.preset_id, root: op.root };
  }
  return { version: 1, entries: [{ ...op.origin }, ...others].slice(0, CAPACITY), sessions };
}
function refusal(op) {
  switch (op.op) {
    case "launch":
    case "switch": {
      const usable = isSessionId(op.session_id) && (op.op === "switch" ? isOrigin(op.origin) : isAssociation({ root: op.root, preset_id: op.preset_id, origin: op.origin }));
      return usable ? void 0 : `The history update details were incomplete or invalid (session '${op.session_id}', origin '${JSON.stringify(op.origin)}').`;
    }
    case "remove":
      return isOrigin(op.origin) ? void 0 : "Couldn't update launch history.";
    case "clear":
      return void 0;
    default:
      return "Invalid history update.";
  }
}
var suffix = () => randomBytes(6).toString("hex");
var tempFor = (name) => `${name}.tmp-${suffix()}`;
function removeQuietly(path) {
  try {
    fs2.unlinkSync(path);
  } catch {
  }
}
function writeNew(path, data, mode) {
  const fd = fs2.openSync(path, "wx", mode);
  try {
    try {
      fs2.writeFileSync(fd, data);
      fs2.fsyncSync(fd);
    } finally {
      fs2.closeSync(fd);
    }
  } catch (error) {
    removeQuietly(path);
    throw error;
  }
}
function createFile(directory, name, data) {
  const temp = directory.at(tempFor(name));
  writeNew(temp, data, 438);
  try {
    fs2.linkSync(temp, directory.at(name));
  } finally {
    removeQuietly(temp);
  }
}
function replaceFile(directory, name, data) {
  const file = directory.at(name);
  const fd = fs2.openSync(file, fs2.constants.O_RDWR | fs2.constants.O_NOFOLLOW);
  let mode;
  try {
    mode = fs2.fstatSync(fd).mode & 511;
  } finally {
    fs2.closeSync(fd);
  }
  const temp = directory.at(tempFor(name));
  writeNew(temp, data, 384);
  try {
    fs2.chmodSync(temp, mode);
    fs2.renameSync(temp, file);
  } catch (error) {
    removeQuietly(temp);
    throw error;
  }
}
function saveOp(path, op) {
  const refused2 = refusal(op);
  if (refused2 !== void 0) return { ok: false, error: `${refused2}
${path}` };
  const name = basename2(path);
  let directory;
  const notices = [];
  let wasDamaged = false;
  let damageLines = 0;
  const end = (result) => ({
    ...result,
    ...notices.length > 0 && { notice: notices.join("\n") },
    ...wasDamaged && { damaged: true },
    ...notices.length > damageLines && { otherNotice: true }
  });
  const failed = (what, reason) => {
    const text2 = message(reason);
    return end({ ok: false, error: `${what}
${path}
${directory?.named(text2) ?? text2}` });
  };
  const firstLook = {};
  try {
    let current;
    try {
      directory = hold(path, void 0, firstLook);
      current = load(path, directory);
    } catch (error) {
      current = unreadable(path, error);
    }
    const { read, damaged } = current;
    if (read.status === "unreadable") {
      return failed("Couldn't read or verify the existing session state, so it was left untouched.", new Error(read.error));
    }
    const made = [];
    const left = () => made.length > 0 ? `
Made for this save, and left without any files: ${made.join(", ")}` : "";
    try {
      directory ??= hold(path, made, firstLook);
    } catch (error) {
      return failed("Couldn't create the session state directory.", message(error) + left());
    }
    if (!directory.pinned) {
      return failed("Couldn't save the session state safely, so it was left untouched.", directory.unpinned + left());
    }
    const doc = applyOp(read.doc, op);
    const data = Buffer.from(JSON.stringify(doc, null, 2) + "\n", "utf8");
    if (damaged !== void 0) {
      wasDamaged = true;
      notices.push("Previous session state was damaged or incompatible.");
      try {
        const backup = `.damaged.${suffix()}`;
        writeNew(directory.at(name + backup), damaged, 384);
        notices.push(`Backup: ${path}${backup}`);
      } catch (error) {
        damageLines = notices.length;
        return failed("Couldn't back up damaged or incompatible session state, so it was left untouched.", error);
      }
      damageLines = notices.length;
    }
    const isNew2 = read.status === "absent";
    try {
      (isNew2 ? createFile : replaceFile)(directory, name, data);
    } catch (error) {
      if (!isNew2) return failed("Couldn't write the session state, so it was left untouched.", error);
      const rival = exists(directory.at(name)) ? " Another launcher may have just created it." : "";
      return failed(`Couldn't create the session state file.${rival}`, error);
    }
    if (!directory.isAt(dirname2(path))) {
      notices.push(`${dirname2(path)} was moved or replaced during the save. This change is in the directory that was there before.`);
    }
    return end({ ok: true, doc });
  } finally {
    directory?.close();
  }
}

// src/app/context.ts
function toolPath(env) {
  return env.SESESSIONIST_PATH || `${env.PATH || "/usr/bin:/bin"}:/opt/homebrew/bin:/usr/local/bin`;
}
function createContext(args, env, argv0) {
  const checked = checkServer(args.server ?? env.REX_SERVER);
  if (!checked.ok) return { ok: false, lines: [checked.message] };
  let definitions;
  try {
    definitions = parseDefinitionsJson(args.definitions);
  } catch (error) {
    return { ok: false, lines: ["Couldn't read the opening definitions.", error.message] };
  }
  env.REX_SERVER = checked.server;
  return {
    ok: true,
    context: {
      env,
      home: env.HOME || homedir2(),
      rex: { server: checked.server, client: args.client, bin: "rex" },
      definitions,
      state: { path: defaultStatePath(env) },
      // It must outlive the launcher: a job may still be writing its result there.
      jobs: { dir: privateDirectory(env), argv0 },
      hostSession: args.hostSession,
      ...args.returnBlock !== void 0 && { returnBlock: args.returnBlock },
      ...env.REX_BLOCK !== void 0 && env.REX_BLOCK !== "" && { launcherBlock: env.REX_BLOCK },
      ...args.startup !== void 0 && { startup: args.startup }
    }
  };
}

// src/app/controller.ts
import { basename as basename15 } from "node:path";

// src/catalog/rows.ts
import { isAbsolute as isAbsolute2 } from "node:path";

// src/launch/fields.ts
var NAME_LIMIT = 128;
var CONTROLS2 = /[\u0000-\u001f\u007f-\u009f]/;
var SPACE3 = "[ \\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]+";
var OUTER_SPACE = new RegExp(`^${SPACE3}|${SPACE3}$`, "g");
function defaultBaseName(path) {
  return path.slice(path.lastIndexOf("/") + 1);
}
function validateName(name, what = "Session base name") {
  if (CONTROLS2.test(name)) return { ok: false, reason: `${what} contains controls.` };
  const value = name.replace(OUTER_SPACE, "");
  if (!value || [...value].length > NAME_LIMIT) {
    return { ok: false, reason: `${what} must be 1 to ${NAME_LIMIT} characters after trimming.` };
  }
  return { ok: true, value };
}
function finalSessionName(base, worktreeLeaf) {
  return `${base} · ${worktreeLeaf}`;
}
function foldCase(text2) {
  let folded2 = "";
  for (const char of text2) {
    if (char === "ı") folded2 += char;
    else folded2 += char.toLowerCase().toUpperCase().toLowerCase();
  }
  return folded2;
}
var STRIPPED = "[\\t-\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]+";
var OUTER_STRIPPED = new RegExp(`^${STRIPPED}|${STRIPPED}$`, "g");
var nameKey = (name) => foldCase(name.replace(OUTER_STRIPPED, ""));

// src/catalog/text.ts
function sanitize(text2) {
  return text2.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ");
}
function compareCodePoints(a, b) {
  const left = Array.from(a);
  const right = Array.from(b);
  const shared = Math.min(left.length, right.length);
  for (let i = 0; i < shared; i++) {
    const difference = left[i].codePointAt(0) - right[i].codePointAt(0);
    if (difference !== 0) return difference;
  }
  return left.length - right.length;
}
function withoutCase(text2) {
  let same = "";
  for (const char of text2) {
    const folded2 = foldCase(char);
    same += [...folded2].length === 1 ? folded2 : char.toLowerCase();
  }
  return same;
}
function lowerCase(text2) {
  let lower = "";
  for (const char of text2) lower += char.toLowerCase();
  return lower;
}
var STROKED = {
  đ: "d",
  Đ: "D",
  ħ: "h",
  Ħ: "H",
  ı: "i",
  ł: "l",
  Ł: "L",
  ø: "o",
  Ø: "O",
  ß: "s",
  ŧ: "t",
  Ŧ: "T"
};
function withoutAccents(text2) {
  if (/^[\x00-\x7f]*$/.test(text2)) return text2;
  let plain = "";
  for (const char of text2) {
    const base = STROKED[char] ?? char.normalize("NFD").charAt(0);
    plain += /[A-Za-z]/.test(base) ? base : char;
  }
  return plain;
}
var endsInWord = (text2) => /[\p{L}\p{N}]$/u.test(text2);

// src/catalog/rows.ts
var GLYPHS = {
  running: "●",
  project: "",
  preset: "",
  adhoc: ""
};
var UNAVAILABLE = "○";
function catalogRows(input) {
  const { definitions, state, fs: fs5 } = input;
  const associations = /* @__PURE__ */ new Map();
  for (const { session_id } of input.sessions) {
    if (session_id !== input.hostSessionId && Object.hasOwn(state.sessions, session_id)) {
      associations.set(session_id, state.sessions[session_id]);
    }
  }
  const runningRoots = new Set([...associations.values()].map(({ root }) => root));
  const collides = (row, source) => runningRoots.has(source) && !(row.unavailable === void 0 && (fs5.isWorktreeSource?.(source) ?? false));
  const home = runningRows(input, associations);
  const projects = /* @__PURE__ */ new Map();
  const projectRoots = /* @__PURE__ */ new Set();
  for (const id of projectOrder2(definitions)) {
    const { row, root } = projectRow(id, input);
    projects.set(id, row);
    projectRoots.add(root);
    if (!collides(row, root)) home.push(row);
  }
  home.push(...presetRows(input));
  const history = [];
  for (const entry2 of state.entries) {
    if (entry2.kind === "project") {
      history.push(projectHistoryRow(entry2, projects.get(entry2.project_id), input));
      continue;
    }
    const row = adhocRow(entry2, input);
    let hidden;
    if (collides(row, entry2.source_dir)) hidden = "source matches a running session root";
    else if (projectRoots.has(entry2.source_dir)) hidden = "source matches a project root";
    else home.push(row);
    history.push({ ...row, origin: entry2, ...hidden !== void 0 && { hidden } });
  }
  return { home, history };
}
function runningRows({ sessions, hostSessionId, recent, frecency }, associations) {
  const places = new Map(recent.map((id, place2) => [id, place2]));
  const place = (id) => places.get(id) ?? recent.length;
  return sessions.filter(({ session_id }) => session_id !== hostSessionId).map(({ session_id, label }) => ({ session_id, name: sanitize(label) || "—" })).sort((a, b) => place(a.session_id) - place(b.session_id) || compareCodePoints(foldCase(a.name), foldCase(b.name))).map(({ session_id, name }) => {
    const row = {
      key: `running:${session_id}`,
      category: "running",
      glyph: GLYPHS.running,
      name,
      id: sanitize(session_id),
      selection: { kind: "running", session_id },
      frecency: frecency.session(session_id)
    };
    const known = associations.get(session_id);
    if (known) {
      const { root, preset_id, origin } = known;
      row.path = sanitize(root);
      row.folder = root;
      row.presetId = preset_id;
      row.origin = origin;
      if (origin.kind === "adhoc" && origin.source_dir !== root) row.worktree = { source: origin.source_dir, root };
    }
    return row;
  });
}
function projectOrder2({ projects, project_order }) {
  return project_order ?? sortedBy(Object.keys(projects), (id) => id);
}
function sortedBy(ids, label) {
  return ids.sort((a, b) => compareCodePoints(foldCase(label(a)), foldCase(label(b))) || compareCodePoints(a, b));
}
function projectRow(id, { definitions, home, fs: fs5, frecency }) {
  const project2 = definitions.projects[id];
  const preset2 = findPreset(definitions, project2.preset);
  const found = fs5.projectRoot(project2, preset2);
  const root = found.ok ? found.path : attemptedRoot(project2, preset2, home);
  const row = launchRow({
    key: `project:${id}`,
    category: "project",
    name: id,
    id,
    source: root,
    presetId: project2.preset,
    session: project2.name,
    selection: { kind: "project", project_id: id },
    frecency: frecency.origin({ kind: "project", project_id: id }),
    reason: preset2 ? found.ok ? void 0 : found.reason : `Missing layout: ${project2.preset}`
  });
  return { row, root };
}
function attemptedRoot({ root }, preset2, home) {
  if (isAbsolute2(root) || !preset2) return root;
  const base = preset2.base_dir ?? home;
  return base.endsWith("/") ? base + root : `${base}/${root}`;
}
function presetRows({ definitions, fs: fs5, frecency }) {
  const { presets } = definitions;
  return sortedBy(Object.keys(presets), (id) => presets[id].label ?? id).map((id) => {
    const preset2 = presets[id];
    const row = {
      key: `preset:${id}`,
      category: "preset",
      glyph: GLYPHS.preset,
      name: sanitize(preset2.label ?? id),
      action: "Create a new session",
      presetId: id,
      id: sanitize(id),
      selection: { kind: "preset", preset_id: id },
      frecency: frecency.layout(id)
    };
    if (preset2.base_dir !== void 0) {
      row.path = sanitize(preset2.base_dir);
      if (!fs5.presetBaseUsable(preset2)) row.mark = true;
    }
    return row;
  });
}
function adhocRow(origin, { definitions, fs: fs5, frecency }) {
  const { preset_id, source_dir, base_name } = origin;
  return launchRow({
    key: `adhoc:${JSON.stringify([preset_id, source_dir, base_name])}`,
    category: "adhoc",
    name: base_name,
    source: source_dir,
    presetId: preset_id,
    selection: { kind: "adhoc", origin },
    frecency: frecency.origin(origin),
    reason: findPreset(definitions, preset_id) ? changedSource(source_dir, fs5) : `Missing layout: ${preset_id}`
  });
}
function changedSource(source, fs5) {
  const found = fs5.sourceUsable(source);
  if (!found.ok) return found.reason;
  return found.path === source ? void 0 : `Selected directory changed: ${source}`;
}
function projectHistoryRow(origin, current, { frecency }) {
  const id = origin.project_id;
  const row = current ?? launchRow({
    key: `project:${id}`,
    category: "project",
    name: id,
    id,
    selection: { kind: "project", project_id: id },
    frecency: frecency.origin(origin),
    reason: "Project no longer defined"
  });
  return {
    ...row,
    selection: row.selection.kind === "unavailable" ? row.selection : { kind: "history-project", origin },
    origin,
    hidden: "project history is not repeated"
  };
}
function launchRow(fields) {
  const name = sanitize(fields.name);
  const row = {
    key: fields.key,
    category: fields.category,
    glyph: GLYPHS[fields.category],
    name,
    selection: fields.selection,
    frecency: fields.frecency
  };
  if (fields.source !== void 0) row.path = sanitize(fields.source);
  if (fields.presetId !== void 0) row.presetId = fields.presetId;
  if (fields.session !== void 0) row.session = sanitize(fields.session);
  if (fields.id !== void 0) row.id = sanitize(fields.id);
  if (fields.reason !== void 0) {
    const reason = sanitize(fields.reason);
    row.glyph = UNAVAILABLE;
    row.mark = true;
    row.unavailable = reason;
    row.selection = { kind: "unavailable", name, reason };
  } else if (fields.source !== void 0) {
    row.folder = fields.source;
    row.worktree = { source: fields.source };
  }
  return row;
}
function findPreset({ presets }, id) {
  return Object.hasOwn(presets, id) ? presets[id] : void 0;
}

// src/folders/disk.ts
import {
  closeSync as closeSync2,
  constants as constants3,
  fstatSync as fstatSync2,
  lstatSync as lstatSync3,
  openSync as openSync2,
  opendirSync,
  promises as fs3,
  readSync,
  realpathSync,
  statSync as statSync3
} from "node:fs";
import { join as join4 } from "node:path";

// src/launch/paths.ts
import { spawn as spawn2 } from "node:child_process";
import {
  accessSync,
  closeSync,
  constants as constants2,
  fstatSync,
  lstatSync as lstatSync2,
  mkdirSync as mkdirSync2,
  openSync,
  readlinkSync as readlinkSync2,
  statSync as statSync2
} from "node:fs";
import { constants as osConstants } from "node:os";
import { stripVTControlCharacters } from "node:util";
function displayPath(path) {
  const unprintable = /(?! )[\p{C}\p{Z}]/u;
  if (!unprintable.test(path)) return path;
  let shown = "";
  for (const char of path) {
    const code2 = char.codePointAt(0);
    if (char === "\n") shown += "\\n";
    else if (char === "\r") shown += "\\r";
    else if (char === "	") shown += "\\t";
    else if (char === "\\" || char === "'") shown += `\\${char}`;
    else if (!unprintable.test(char)) shown += char;
    else if (code2 <= 255) shown += `\\x${code2.toString(16).padStart(2, "0")}`;
    else if (code2 <= 65535) shown += `\\u${code2.toString(16).padStart(4, "0")}`;
    else shown += `\\U${code2.toString(16).padStart(8, "0")}`;
  }
  return `'${shown}'`;
}
function describeError(error, path) {
  const message2 = error instanceof Error ? error.message : String(error);
  const reason = /^[A-Z][A-Z0-9_]*: (.+?)(?:, \w+.*)?$/s.exec(message2)?.[1] ?? message2;
  return `${reason[0]?.toUpperCase() ?? ""}${reason.slice(1)}: ${displayPath(path)}`;
}
function refusal2(error) {
  return { ok: false, reason: error instanceof Error ? error.message : String(error) };
}
function expandHome(path, home) {
  for (const prefix of ["~", "${HOME}"]) {
    if (path === prefix || path.startsWith(`${prefix}/`)) {
      if (!home.startsWith("/")) throw new Error("HOME is not an absolute path");
      return home + path.slice(prefix.length);
    }
  }
  return path;
}
function joinPath(parent, name) {
  return parent.endsWith("/") ? parent + name : `${parent}/${name}`;
}
function absolutePath(input, base, home) {
  if (!input) throw new Error("Enter a directory.");
  const path = expandHome(input, home);
  if (path.startsWith("/")) return path;
  const from = base || home;
  if (!from.startsWith("/")) throw new Error("Relative paths need an absolute layout base directory or HOME.");
  return joinPath(from, path);
}
function isDirectory(path) {
  try {
    return statSync2(path).isDirectory();
  } catch {
    return false;
  }
}
function realPath2(path) {
  const pending = path.split("/").reverse();
  let current = "/";
  let links = 0;
  while (pending.length) {
    const name = pending.pop();
    if (!name || name === ".") continue;
    if (name === "..") {
      current = parentOf(current);
      continue;
    }
    const next2 = joinPath(current, name);
    let target;
    try {
      if (lstatSync2(next2).isSymbolicLink() && ++links <= 1e3) target = readlinkSync2(next2);
    } catch {
    }
    if (target === void 0) {
      current = next2;
      continue;
    }
    if (target.startsWith("/")) current = "/";
    pending.push(...target.split("/").reverse());
  }
  return current;
}
function parentOf(canonical2) {
  return canonical2.slice(0, Math.max(1, canonical2.lastIndexOf("/")));
}
function existingDirectory(path) {
  if (!isDirectory(path)) throw new Error(`Directory not found: ${displayPath(path)}`);
  try {
    accessSync(path, constants2.R_OK | constants2.X_OK);
  } catch {
    throw new Error(`Directory not accessible: ${displayPath(path)}`);
  }
  return realPath2(path);
}
function resolveSource(input, base, home) {
  try {
    return { ok: true, path: existingDirectory(absolutePath(input, base, home)) };
  } catch (error) {
    return refusal2(error);
  }
}
function projectRoot(project2, preset2, home) {
  let path = project2.root;
  try {
    if (!path.startsWith("/")) {
      if (!preset2) throw new Error(`Missing layout: ${project2.preset}`);
      path = absolutePath(path, preset2.base_dir, home);
    }
    return { ok: true, path: existingDirectory(path) };
  } catch (error) {
    return { ...refusal2(error), path };
  }
}
function unchangedDirectory(source) {
  try {
    if (existingDirectory(source) !== source) {
      throw new Error(`Selected directory changed: ${displayPath(source)}`);
    }
    return { ok: true, path: source };
  } catch (error) {
    return refusal2(error);
  }
}
function createDestination(literal) {
  const { directory, name } = splitPath(withoutTrailingSlashes(literal));
  const parent = directory.endsWith("/") ? directory : `${directory}/`;
  let info;
  try {
    info = statSync2(parent);
  } catch (error) {
    throw new Error(describeError(error, parent));
  }
  return { path: joinPath(realPath2(parent), name), dev: info.dev, ino: info.ino };
}
function withoutTrailingSlashes(path) {
  return path.replace(/\/+$/, "");
}
function splitPath(path) {
  const cut2 = path.lastIndexOf("/") + 1;
  return { directory: withoutTrailingSlashes(path.slice(0, cut2)) || "/", name: path.slice(cut2) };
}
function createDirectory({ path, parent, literal }) {
  let current;
  try {
    current = createDestination(literal);
  } catch (error) {
    return refusal2(error);
  }
  if (current.path !== path || current.dev !== parent?.dev || current.ino !== parent.ino) {
    return {
      ok: false,
      reason: `Parent directory changed; review the path before creating: ${displayPath(path)}`
    };
  }
  try {
    mkdirSync2(current.path);
  } catch (error) {
    return { ok: false, reason: describeError(error, current.path) };
  }
  try {
    const made = lstatSync2(current.path);
    return { ok: true, path: current.path, identity: { dev: made.dev, ino: made.ino, birthtimeMs: made.birthtimeMs } };
  } catch (error) {
    const reason = `Directory created: ${displayPath(current.path)}
Cannot verify it: ${describeError(error, current.path)}`;
    return { ok: false, reason };
  }
}
function matches(info, { dev, ino, birthtimeMs }) {
  return info.dev === dev && info.ino === ino && (birthtimeMs === void 0 || info.birthtimeMs === birthtimeMs);
}
function checkCreated(path, isSame2) {
  const shown = displayPath(path);
  let same;
  try {
    same = isSame2();
  } catch (error) {
    const code2 = error.code;
    if (code2 === "ENOENT" || code2 === "ENOTDIR") {
      return { ok: false, reason: `Created directory is no longer at this path: ${shown}` };
    }
    return { ok: false, reason: `Cannot verify the created directory: ${shown}
${describeError(error, path)}` };
  }
  if (same) return { ok: true };
  return {
    ok: false,
    reason: `Created directory was replaced: ${shown}
No session creation was requested this time.`
  };
}
function pinCreatedDirectory(path, identity) {
  let fd;
  const opened = checkCreated(path, () => {
    if (!matches(lstatSync2(path), identity)) return false;
    fd = openSync(path, constants2.O_RDONLY | constants2.O_DIRECTORY | constants2.O_NOFOLLOW);
    return matches(fstatSync(fd), identity);
  });
  const close = () => {
    if (fd !== void 0) closeSync(fd);
    fd = void 0;
  };
  if (!opened.ok) {
    close();
    return opened;
  }
  const verify = () => checkCreated(path, () => {
    const [pinned, found] = [fstatSync(fd, { bigint: true }), lstatSync2(path, { bigint: true })];
    return pinned.dev === found.dev && pinned.ino === found.ino;
  });
  return { ok: true, pin: { verify, close } };
}
var MOST_OUTPUT = 64 * 1024 * 1024;
var ZOXIDE_MISSING = "zoxide not found on PATH.";
function queryZoxide(opts = {}) {
  return new Promise((resolve5) => {
    const child = spawn2("zoxide", ["query", "--list"], {
      env: opts.env ?? process.env,
      signal: opts.signal,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const stop = () => void child.kill();
    process.once("exit", stop);
    let [stdout, stderr] = ["", ""];
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      stdout += chunk;
      if (stdout.length > MOST_OUTPUT) stop();
    });
    child.stderr.setEncoding("utf8").on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      process.off("exit", stop);
      resolve5({ spawnError: error.message });
    });
    child.on("close", (code2, signal) => {
      process.off("exit", stop);
      resolve5({ code: code2 ?? 128 + osConstants.signals[signal], stdout, stderr });
    });
  });
}
function parseZoxide(result) {
  if ("spawnError" in result) {
    if (/\b(?:ENOENT|EACCES)\b|not found/i.test(result.spawnError)) return { ok: false, message: ZOXIDE_MISSING };
    return { ok: false, message: withReason("Couldn't run zoxide.", result.spawnError) };
  }
  if (result.code !== 0) {
    return { ok: false, message: withReason(`zoxide query failed (exit ${result.code}).`, result.stderr) };
  }
  const dirs = result.stdout.split("\n").filter((line) => line.startsWith("/"));
  return dirs.length ? { ok: true, dirs } : { ok: false, message: "zoxide returned no directories." };
}
function withReason(message2, output) {
  const line = [...output.split("\n", 1)[0] ?? ""].slice(0, 240).join("");
  const reason = stripVTControlCharacters(line).replace(/[\p{Cc}\p{Bidi_Control}]/gu, " ").trim();
  return reason ? `${message2}
${reason}` : message2;
}

// src/folders/fuzzy.ts
function parseTerms(query2) {
  return query2.split(" ").filter((term) => term !== "").map(parseTerm);
}
function parseTerm(term) {
  const lower = lowerCase(term);
  return { chars: Array.from(lower), ignoreAccents: withoutAccents(lower) === lower };
}
function comparable(term, text2) {
  const lower = lowerCase(text2);
  return term.ignoreAccents ? withoutAccents(lower) : lower;
}
function matches2(term, text2) {
  let next2 = 0;
  for (const char of comparable(term, text2)) {
    if (char === term.chars[next2]) next2++;
    if (next2 === term.chars.length) return true;
  }
  return false;
}
function matchPositions(text2, query2) {
  const positions = /* @__PURE__ */ new Set();
  for (const term of parseTerms(query2)) {
    if (!matches2(term, text2)) return void 0;
    for (const offset of bestMatch(term, text2)) positions.add(offset);
  }
  return positions;
}
var CHAR = 16;
var GAP2 = 2;
var WORD_START = 8;
var ADJACENT = 4;
function bestMatch(term, text2) {
  const chars = [];
  let offset = 0;
  let previous = " ";
  for (const original of text2) {
    const bonus = startBonus(previous, original);
    for (const char of comparable(term, original)) chars.push({ char, offset, bonus });
    offset += original.length;
    previous = original;
  }
  let matches3 = [];
  term.chars.forEach((wanted, nth) => {
    const longer = [];
    let passed = 0;
    let distant;
    chars.forEach(({ char, bonus }, at) => {
      if (char !== wanted) return;
      if (nth === 0) return void longer.push({ at, score: CHAR + 2 * bonus, run: bonus });
      for (; passed < matches3.length && matches3[passed].at < at - 1; passed++) {
        const match2 = matches3[passed];
        if (distant === void 0 || match2.score + match2.at > distant.score + distant.at) distant = match2;
      }
      const next2 = matches3[passed];
      const adjacent = next2?.at === at - 1 ? next2 : void 0;
      const far = distant && Math.max(0, distant.score - GAP2 - (at - distant.at - 1)) + CHAR + bonus;
      const near = adjacent && adjacent.score + CHAR + Math.max(bonus, adjacent.run, ADJACENT);
      if (near !== void 0 && near >= (far ?? 0)) {
        longer.push({ at, score: near, run: bonus >= WORD_START ? Math.max(bonus, adjacent.run) : adjacent.run, before: adjacent });
      } else if (far !== void 0) {
        longer.push({ at, score: far, run: bonus, before: distant });
      }
    });
    matches3 = longer;
  });
  const offsets = [];
  let match = matches3.reduce((best, other) => best && best.score >= other.score ? best : other, void 0);
  for (; match !== void 0; match = match.before) offsets.push(chars[match.at].offset);
  return offsets;
}
function startBonus(previous, char) {
  if (!endsInWord(char)) return WORD_START;
  if (/\s/.test(previous)) return WORD_START + 2;
  if ("/,:;|".includes(previous)) return WORD_START + 1;
  if (!endsInWord(previous)) return WORD_START;
  const hump = new RegExp("\\p{Ll}", "u").test(previous) && new RegExp("\\p{Lu}", "u").test(char) || !new RegExp("\\p{N}", "u").test(previous) && new RegExp("\\p{N}", "u").test(char);
  return hump ? WORD_START - 1 : 0;
}

// src/folders/names.ts
var UNPRINTABLE = /(?! )[\p{C}\p{Z}]/gu;
var ASCII = /^[ -~]*$/;
function safe(text2) {
  if (ASCII.test(text2)) return text2;
  return printable(text2.normalize("NFC"));
}
var printable = (text2) => text2.replace(UNPRINTABLE, (char) => "�".repeat(char.length));
var nameOf = (text2) => folded(safe(text2));
function folded(shown) {
  if (ASCII.test(shown)) {
    const lower2 = shown.toLowerCase();
    return { shown, lower: lower2, plain: lower2 };
  }
  let [lower, plain] = ["", ""];
  for (const char of shown) {
    let same = FOLDED.get(char);
    if (!same) {
      const low = fitted(lowerCase(char), char.length);
      same = { lower: low, plain: fitted(withoutAccents(low), char.length) };
      FOLDED.set(char, same);
    }
    lower += same.lower;
    plain += same.plain;
  }
  return { shown, lower, plain };
}
var ORDER = " _-,;:!?.'\"()[]{}@*/\\&#%`^+<=>|~$0123456789abcdefghijklmnopqrstuvwxyz";
var RANKS = Array.from({ length: 128 }, (_, code2) => ORDER.indexOf(String.fromCharCode(code2)));
var rankOf = (unit) => unit < RANKS.length ? RANKS[unit] : unit;
var isDigit = (unit) => unit >= 48 && unit <= 57;
function compareNames(a, b) {
  let [i, j] = [0, 0];
  while (i < a.length && j < b.length) {
    if (isDigit(a.charCodeAt(i)) && isDigit(b.charCodeAt(j))) {
      const [endA, endB] = [endOfDigits(a, i), endOfDigits(b, j)];
      const [x, y] = [a.slice(i, endA).replace(/^0+/, ""), b.slice(j, endB).replace(/^0+/, "")];
      if (x !== y) return x.length - y.length || (x < y ? -1 : 1);
      i = endA;
      j = endB;
      continue;
    }
    const by = rankOf(a.charCodeAt(i++)) - rankOf(b.charCodeAt(j++));
    if (by !== 0) return by;
  }
  return a.length - i - (b.length - j);
}
function endOfDigits(text2, from) {
  let end = from;
  while (end < text2.length && isDigit(text2.charCodeAt(end))) end++;
  return end;
}
var FOLDED = /* @__PURE__ */ new Map();
var fitted = (text2, length) => text2.slice(0, length).padEnd(length);
function partOf(typed) {
  const { lower, plain } = folded(typed.normalize("NFC").trim());
  return { text: lower, in: lower === plain ? "plain" : "lower", words: lower.split(" ").filter(Boolean) };
}
var WHOLE = 0;
var START = 1;
var WORD = 2;
var MIDDLE = 3;
var LETTERS = 4;
var LOOSE = 5;
var POINTS = [60, 40, 26, 12, 4, 0];
var fit = (name, part) => literalFit(name, part) ?? (inOrder(name, part) ? { close: startsAlike(name, part) ? LETTERS : LOOSE } : void 0);
function literalFit(name, part) {
  const text2 = name[part.in];
  const first = text2.indexOf(part.text);
  if (first < 0) return void 0;
  if (part.text === "" || part.text.length === text2.length) return { close: WHOLE, at: 0 };
  if (first === 0) return { close: START, at: 0 };
  for (let at = first; at > 0; at = text2.indexOf(part.text, at + 1)) {
    if (!/[\p{L}\p{M}\p{N}]$/u.test(text2.slice(0, at))) return { close: WORD, at };
  }
  return { close: MIDDLE, at: first, ...!startsAlike(name, part) && { vague: true } };
}
function inOrder(name, part) {
  const text2 = name[part.in];
  return part.words.every((word2) => {
    let from = 0;
    for (const char of word2) {
      const at = text2.indexOf(char, from);
      if (at < 0) return false;
      from = at + char.length;
    }
    return true;
  });
}
var startsAlike = (name, part) => name[part.in].startsWith(String.fromCodePoint(part.text.codePointAt(0)));
function matchedIn({ shown }, part, { at }) {
  if (at === void 0) return [...matchPositions(shown, part.text) ?? /* @__PURE__ */ new Set()];
  return Array.from({ length: part.text.length }, (_, unit) => at + unit);
}

// src/folders/disk.ts
var GUARDED = ["Desktop", "Documents", "Downloads", "Library", "Movies", "Music", "Pictures"];
var SKIPPED = /* @__PURE__ */ new Set(["node_modules", "dist", "build", "target", "vendor", "Library", "__pycache__", "__MACOSX", "coverage"]);
var MOST_ENTRIES = 5e3;
var EMPTY2 = { folders: [], files: [], unsorted: [], more: false };
function createDisk(home) {
  const listings = /* @__PURE__ */ new Map();
  const opened = /* @__PURE__ */ new Set();
  const guards = [.../* @__PURE__ */ new Set([home, realPath2(home)])].flatMap((at) => GUARDED.map((name) => ({ name, within: `${join4(at, name)}/`.toLowerCase() })));
  function guardsOf(path) {
    const guarding = (at) => guards.filter(({ within }) => `${at}/`.toLowerCase().startsWith(within)).map(({ name }) => name);
    const named = guarding(path);
    return named.some((name) => !opened.has(name)) ? named : [...named, ...guarding(realPath2(path))];
  }
  const closed = (path) => guardsOf(path).some((name) => !opened.has(name));
  function list2(path, most) {
    const info = statOf(path);
    if (!info) return EMPTY2;
    const version = `${info.dev}:${info.ino}:${info.mtimeMs}`;
    const known = listings.get(path);
    if (known?.version === version && !(known.listing.more && most === Infinity)) return known.listing;
    if (closed(path)) return EMPTY2;
    const listing = readFolder(path, most);
    if (listing) listings.set(path, { listing, version });
    return listing ?? EMPTY2;
  }
  return {
    closed,
    /** How many guarded folders have been opened. What was found before the last one may have to be looked at again. */
    get opened() {
      return opened.size;
    },
    /** The user is in this folder, so it may be read, and so may the rest of the guarded folder it's in. */
    open(path) {
      for (let pass = 0; pass < 2; pass++) for (const name of guardsOf(path)) opened.add(name);
    },
    /** What's in a folder: empty if it can't be read, or mustn't be yet. */
    list: (path) => list2(path, Infinity),
    /** The same, but not all of it if it's a lot: for a folder that's only in view. */
    glimpse: (path) => list2(path, MOST_ENTRIES),
    /**
     * The folders in one to look for more in. Links aren't among them, so there are no loops. Nothing waits for the disk.
     */
    async subfolders(path, most, signal) {
      const names = [];
      if (closed(path)) return names;
      try {
        for await (const entry2 of await fs3.opendir(path, { bufferSize: 1024 })) {
          if (entry2.isDirectory() && !entry2.name.startsWith(".") && !SKIPPED.has(entry2.name)) names.push(entry2.name);
          if (names.length === most || signal?.aborted) break;
        }
      } catch {
      }
      return names.sort().map((name) => join4(path, name));
    },
    /** Where a folder really is, or undefined if it isn't one. One that mustn't be read yet is taken as it is. */
    async locate(path) {
      try {
        if (closed(path)) return path;
        const real = await fs3.realpath(path);
        return (await fs3.stat(real)).isDirectory() ? real : void 0;
      } catch {
        return void 0;
      }
    },
    /** The start of a file, or undefined if it isn't one that can be read. */
    read(path, bytes) {
      if (closed(path)) return void 0;
      let fd;
      try {
        if (!statSync3(path).isFile()) return void 0;
        fd = openSync2(path, constants3.O_RDONLY | constants3.O_NONBLOCK | constants3.O_NOCTTY);
        if (!fstatSync2(fd).isFile()) return void 0;
        const buffer = Buffer.alloc(bytes);
        return buffer.toString("utf8", 0, readSync(fd, buffer, 0, bytes, 0));
      } catch {
        return void 0;
      } finally {
        if (fd !== void 0) closeSync2(fd);
      }
    }
  };
}
function readFolder(path, most) {
  const folders = [];
  const files = [];
  let more = false;
  try {
    const [within, reallyWithin] = [slashed(path), slashed(canonical(path))];
    const directory = opendirSync(path, { bufferSize: 1024 });
    try {
      for (let count2 = 0; ; count2++) {
        const entry2 = directory.readSync();
        if (entry2 === null) break;
        if (count2 === most) {
          more = true;
          break;
        }
        const { name } = entry2;
        const at = within + name;
        const link = entry2.isSymbolicLink();
        const isFolder = link ? statOf(at)?.isDirectory() : entry2.isDirectory();
        if (isFolder) {
          folders.push({ path: at, real: link ? canonical(at) : reallyWithin + name, name: nameOf(name), hidden: name.startsWith(".") });
        } else if (isFolder !== void 0 && name !== ".DS_Store") files.push(safe(name));
      }
    } finally {
      directory.closeSync();
    }
  } catch {
    return void 0;
  }
  let sorted = false;
  const sort = () => {
    if (sorted) return;
    sorted = true;
    folders.sort((a, b) => Number(a.hidden) - Number(b.hidden) || compareNames(a.name.plain, b.name.plain));
    const plain = new Map(files.map((file) => [file, nameOf(file).plain]));
    files.sort((a, b) => Number(a.startsWith(".")) - Number(b.startsWith(".")) || compareNames(plain.get(a), plain.get(b)));
  };
  return {
    unsorted: folders,
    more,
    get folders() {
      sort();
      return folders;
    },
    get files() {
      sort();
      return files;
    }
  };
}
var slashed = (path) => path.endsWith("/") ? path : `${path}/`;
function canonical(path) {
  try {
    return realpathSync.native(path);
  } catch {
    return realPath2(path);
  }
}
var isThere = (path) => statOf(path) !== void 0;
function isTaken(path) {
  try {
    return lstatSync3(path, { throwIfNoEntry: false }) !== void 0;
  } catch {
    return false;
  }
}
function isDirectory2(path) {
  return statOf(path)?.isDirectory() ?? false;
}
function statOf(link) {
  try {
    return statSync3(link);
  } catch {
    return void 0;
  }
}

// src/folders/glance.ts
import { isAbsolute as isAbsolute3, join as join5 } from "node:path";
import { stripVTControlCharacters as stripVTControlCharacters2 } from "node:util";
var KINDS = [
  ["Cargo.toml", "Rust", "", 45],
  ["go.mod", "Go", "", 210],
  ["Package.swift", "Swift", "", 35],
  ["pyproject.toml", "Python", "", 95],
  ["requirements.txt", "Python", "", 95],
  ["tsconfig.json", "TypeScript", "", 250],
  ["package.json", "Node", "", 145],
  ["build.gradle", "Gradle", "", 160],
  ["build.gradle.kts", "Kotlin", "", 310],
  ["init.lua", "Lua", "", 270],
  ["Gemfile", "Ruby", "", 20],
  ["Dockerfile", "Docker", "", 230],
  ["index.html", "HTML", "", 40]
];
var README_CHARACTERS = 3e3;
var README_LINES = 8;
function createGlances(disk) {
  const repositories = /* @__PURE__ */ new Map();
  const glances = /* @__PURE__ */ new Map();
  let opened = 0;
  function forgetGuarded() {
    if (opened === disk.opened) return;
    opened = disk.opened;
    repositories.clear();
    glances.clear();
  }
  function git2(path) {
    forgetGuarded();
    if (!repositories.has(path)) repositories.set(path, readGit(disk, path));
    return repositories.get(path);
  }
  return {
    git: git2,
    glance(path) {
      if (disk.closed(path)) return { folders: [], files: [], guarded: true };
      forgetGuarded();
      const listing = disk.glimpse(path);
      const before2 = glances.get(path);
      if (before2?.listing === listing) return before2.glance;
      const state = git2(path);
      const checkout2 = state?.kind === "container" ? listing.folders.find((folder) => isThere(join5(folder.path, ".git"))) : void 0;
      const files = new Set((checkout2 ? disk.glimpse(checkout2.path) : listing).files);
      const [, name, glyph, hue] = KINDS.find(([file]) => files.has(file)) ?? [];
      const glance = {
        folders: listing.folders.map((folder) => folder.name.shown),
        files: listing.files,
        ...listing.more && { more: true },
        ...name !== void 0 && { kind: { name, glyph, hue } },
        ...state !== void 0 && { git: state }
      };
      glances.set(path, { listing, glance });
      return glance;
    },
    readme(path) {
      const name = disk.glimpse(path).files.find((file) => /^readme(\.md)?$/i.test(file));
      const text2 = name === void 0 ? void 0 : disk.read(join5(path, name), README_CHARACTERS * 4);
      if (text2 === void 0 || text2.includes("\0")) return [];
      return stripVTControlCharacters2(Array.from(text2).slice(0, README_CHARACTERS).join("")).replace(new RegExp("\\p{Bidi_Control}", "gu"), "").split(/\r?\n/).map((line) => sanitize(line.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/<[^>]*>|\[([^\]]*)\]\([^)]*\)|[`*_]/g, "$1")).trim()).filter((line) => line !== "" && !/^[-=|:\s]+$/.test(line) && !line.startsWith("[")).slice(0, README_LINES);
    }
  };
}
function readGit(disk, path) {
  const dotGit = join5(path, ".git");
  if (disk.closed(path) || disk.closed(dotGit)) return void 0;
  if (isDirectory2(dotGit)) return checkout(disk, "repository", dotGit);
  const link = /^gitdir: *([^\r\n]+)/.exec(disk.read(dotGit, 8192) ?? "")?.[1];
  if (link === void 0) return void 0;
  const gitDir = isAbsolute3(link) ? link : join5(path, link);
  if (disk.closed(gitDir)) return void 0;
  if (disk.read(join5(gitDir, "commondir"), 1) !== void 0) return checkout(disk, "worktree", gitDir);
  const repository = checkout(disk, "repository", gitDir);
  if (!repository || !["config", "config.worktree"].some((file) => saysBare(disk.read(join5(gitDir, file), 65536) ?? ""))) return repository;
  const { length } = disk.glimpse(join5(gitDir, "worktrees")).folders;
  return { kind: "container", label: `${length} worktree${length === 1 ? "" : "s"}` };
}
function saysBare(config) {
  let bare = false;
  let section = "";
  for (const line of config.split(/\r?\n/)) {
    const [, name, setting] = /^\s*(?:\[\s*([^\]]*?)\s*\])?(.*)$/s.exec(line);
    if (name !== void 0) section = name.toLowerCase();
    const [is, value = "true"] = /^\s*bare\s*(?:=\s*"?([^\s"#;]*)"?\s*)?(?:[#;].*)?$/i.exec(setting) ?? [];
    if (section === "core" && is !== void 0) bare = /^(true|yes|on|1)$/i.test(value);
  }
  return bare;
}
function checkout(disk, kind, gitDir) {
  const head = disk.read(join5(gitDir, "HEAD"), 4096)?.trim() ?? "";
  const [, ref] = /^ref: *(?:refs\/heads\/|refs\/)?(.+)$/.exec(head) ?? [];
  if (ref !== void 0) return { kind, label: ref === ".invalid" ? "" : safe(ref) };
  return /^[0-9a-f]{40,64}$/.test(head) ? { kind, label: head.slice(0, 7) } : void 0;
}

// src/folders/known.ts
import { setImmediate as nextTurn } from "node:timers/promises";

// src/catalog/filter.ts
function matchFilter(query2, name, path, { icon = true } = {}) {
  const parts = partsOf(query2);
  const bare = icon ? withoutIcon(name) : name;
  const searched = searchedText(bare, path);
  const way = findWay(parts, searched, toMark(searched));
  if (way === void 0) return void 0;
  const atWords = findWay(parts, searched, ({ starts }) => starts ? 0 : void 0) !== void 0;
  const match = { whole: isWhole(parts, bare), atWords, inName: /* @__PURE__ */ new Set(), inPath: /* @__PURE__ */ new Set() };
  for (const at of lettersIn(way)) {
    const offset = searched.offsetOf(at);
    if (at >= searched.name) match.inName.add(offset + name.length - bare.length);
    else if (offset < path.length) match.inPath.add(offset);
  }
  return match;
}
var ARROW = "[\\u2190-\\u21ff\\u2303\\u2304\\u2794\\u2798-\\u27af\\u27b1-\\u27be\\u2b00-\\u2b11\\u2b30-\\u2b4f\\u2b5a-\\u2bb9\\u2bec-\\u2bef\\u{1f800}-\\u{1f8ff}]";
var SYMBOL = "[\\p{Co}\\p{So}\\p{Cf}\\ufe0e\\ufe0f\\u{1f3fb}-\\u{1f3ff}]";
var EMOJI = ".[\\ufe0f\\u20e3]\\u20e3?";
var ICON_AT_START = new RegExp(`^ *(?:(?:(?!${ARROW})${SYMBOL}|${EMOJI})\\s*)*`, "u");
var withoutIcon = (name) => name.replace(ICON_AT_START, "");
var ASCII2 = /^[\x00-\x7f]*$/;
function lettersOf(text2) {
  if (ASCII2.test(text2)) {
    const exact2 = text2.toLowerCase().split("");
    return { exact: exact2, plain: exact2 };
  }
  const exact = [];
  const plain = [];
  const offsets = [];
  let offset = 0;
  for (const [letter] of text2.matchAll(new RegExp("\\p{Script=Latin}\\p{M}*|.", "gsu"))) {
    const same = withoutCase(letter.normalize("NFC"));
    exact.push(same);
    plain.push(withoutAccents(same).replace(new RegExp("^([a-z])\\p{M}+", "u"), "$1"));
    offsets.push(offset);
    offset += letter.length;
  }
  return { exact, plain, offsets };
}
function searchedText(name, path) {
  const last = lettersOf(name);
  const offsetOf = (at) => last.offsets?.[at] ?? at;
  if (path === void 0) return { exact: last.exact, plain: last.plain, offsetOf, folder: 0, name: 0, repeated: false, isFolder: false };
  const { exact, plain, offsets } = lettersOf(path.replace(/\/*$/, "/"));
  const folder = lastName(exact);
  const own = exact.length - 1 - folder;
  return {
    exact: [...exact, ...last.exact],
    plain: [...plain, ...last.plain],
    offsetOf: (at) => at < exact.length ? offsets?.[at] ?? at : offsetOf(at - exact.length),
    folder,
    name: exact.length,
    isFolder: false,
    repeated: last.exact.length === own && last.exact.every((letter, nth) => exact[folder + nth] === letter)
  };
}
function searchedFolder(path) {
  const { exact, plain, offsets } = lettersOf(`${path}/`);
  const name = lastName(exact);
  return { exact, plain, offsetOf: (at) => offsets?.[at] ?? at, folder: name, name, repeated: false, isFolder: true };
}
function lastName(path) {
  let at = path.length - 1;
  while (at > 0 && path[at - 1] !== "/") at--;
  return at;
}
function partsOf(query2) {
  const parts = [];
  for (const [, slash, folder, after2, text2] of spaced(query2).matchAll(/(\/)(\.?[^ /.]*)|([. ]|^)([^ /.]*)/g)) {
    const { exact, plain } = lettersOf(folder ?? text2);
    const accented = exact.some((letter, at) => letter !== plain[at]);
    parts.push({ after: slash ?? after2, letters: accented ? exact : plain, accented });
  }
  return parts;
}
var trimSpaces = (text2) => text2.replace(/^ +| +$/g, "");
var spaced = (text2) => trimSpaces(text2).replace(/ +/g, " ");
function nextPlace(letters, text2, from) {
  for (let at = from; at + letters.length <= text2.length; at++) {
    let same = 0;
    while (same < letters.length && text2[at + same] === letters[same]) same++;
    if (same === letters.length) return at;
  }
  return -1;
}
function isWhole(parts, name) {
  const { exact, plain } = lettersOf(spaced(name));
  let at = 0;
  for (const part of parts) {
    if (part.after !== "" && exact[at++] !== part.after) return false;
    if (nextPlace(part.letters, part.accented ? exact : plain, at) !== at) return false;
    at += part.letters.length;
  }
  return at === exact.length;
}
var toMark = ({ name }) => ({ part, at, starts }) => {
  const inName = at < name ? 0 : part.letters.length + (part.after === "." ? 1 : 0);
  return inName * 1e6 + (starts ? 1 : 0);
};
function lettersIn(way) {
  const letters = [];
  for (let part = way; part !== void 0; part = part.next) {
    for (let at = part.from; at < part.end; at++) letters.push(at);
  }
  return letters;
}
function findWay(parts, searched, worthOf) {
  const { exact, plain, folder, name, repeated, isFolder } = searched;
  const lastFrom = !isFolder && parts.some(({ after: after2 }) => after2 === "/") ? 0 : folder;
  let ways = [];
  for (let nth = parts.length - 1; nth >= 0; nth--) {
    const part = parts[nth];
    const { after: after2, letters } = part;
    const text2 = part.accented ? exact : plain;
    const divided = after2 === "/" || after2 === ".";
    const following = parts[nth + 1]?.after;
    const isLast = isFolder && following === "/" && nth === parts.length - 2 && parts[nth + 1].letters.length === 0;
    const longer = [];
    const first = following === void 0 ? lastFrom : 0;
    for (let at = nextPlace(letters, text2, first); at >= 0; at = nextPlace(letters, text2, at + 1)) {
      if (divided && exact[at - 1] !== after2 && !(after2 === "/" && nth === 0 && at === 0)) continue;
      const end = at + letters.length;
      let until = Infinity;
      if (following === "." || isLast) {
        const slash = exact.indexOf("/", end);
        if (slash >= 0) until = isLast ? slash + 1 : slash;
      }
      if (following === " " && repeated && at >= folder && at < name) until = name;
      const next2 = following === void 0 ? void 0 : bestOf(ways, end, until);
      if (following !== void 0 && next2 === void 0) continue;
      const goesOn = following === "." ? next2?.from === end : following === " " && exact[end] === " " && next2?.from === end + 1;
      const way = {
        nth,
        part,
        at,
        end,
        from: divided && at > 0 ? at - 1 : at,
        next: next2,
        run: goesOn ? next2.run : end,
        starts: letters.length === 0 || at === 0 || !endsInWord(plain[at - 1])
      };
      const worth = worthOf(way);
      if (worth !== void 0) longer.push({ ...way, worth: worth + (next2?.worth ?? 0) });
    }
    if (longer.length === 0) return void 0;
    ways = longer;
  }
  return bestOf(ways);
}
function bestOf(ways, from = 0, until = Infinity) {
  let best;
  for (const way of ways) {
    if (way.from >= from && way.from < until && (best === void 0 || way.worth > best.worth)) best = way;
  }
  return best;
}

// src/folders/known.ts
var MOST_FOLDERS = 12e3;
var BELOW_BASE = 4;
var BELOW_USED = 2;
var BELOW_HOME = 1;
var AT_ONCE = 16;
var PROGRESS_MS = 100;
var TURN_MS = 6;
var ZOXIDE_MS = 2e3;
function createKnown({ definitions, env, home, bases, disk, written }) {
  const entries2 = [];
  const seen = /* @__PURE__ */ new Set();
  const ranks = /* @__PURE__ */ new Map();
  const state = { done: false };
  const realHome = canonical(home);
  let growing = false;
  function add2(real) {
    if (seen.has(real) || entries2.length >= MOST_FOLDERS) return;
    seen.add(real);
    const path = written.path(real);
    const whole = nameOf(written.show(path));
    let offset = 0;
    const names = whole.shown.split("/").map((shown) => {
      const at = offset;
      offset += shown.length + 1;
      const cut2 = (text2) => text2.slice(at, at + shown.length);
      return { name: { shown, lower: cut2(whole.lower), plain: cut2(whole.plain) }, offset: at };
    });
    entries2.push({ path, whole, names, searched: searchedFolder(whole.shown) });
  }
  async function used(signal) {
    const limit = AbortSignal.timeout(ZOXIDE_MS);
    const found = parseZoxide(await queryZoxide({ env, signal: signal ? AbortSignal.any([signal, limit]) : limit }));
    if (found.ok || signal?.aborted) return found.ok ? found.dirs : [];
    state.problem = found.message;
    const { presets, projects, project_order: order = Object.keys(projects).sort() } = definitions;
    return order.flatMap((id) => {
      const root = projectRoot(projects[id], presets[projects[id].preset], home);
      return root.ok ? [root.path] : [];
    });
  }
  async function look(onProgress, signal) {
    growing = true;
    const queue = [];
    const start = (path, below) => queue.push({ path, below: path === realHome ? BELOW_HOME : below });
    for (const path of await used(signal)) {
      const real = await disk.locate(path);
      if (signal?.aborted) return;
      if (real === void 0 || ranks.has(real)) continue;
      ranks.set(real, ranks.size);
      add2(real);
      start(real, BELOW_USED);
    }
    if (signal?.aborted) return;
    onProgress();
    const places = queue.splice(0);
    for (const path of bases) {
      const real = await disk.locate(path);
      if (signal?.aborted) return;
      if (real === void 0) continue;
      add2(real);
      start(real, BELOW_BASE);
    }
    queue.push(...places);
    if (await walk(queue, onProgress, signal)) return;
    state.done = true;
    growing = false;
    onProgress();
  }
  async function walk(queue, onProgress, signal) {
    const inside3 = /* @__PURE__ */ new Map();
    let reported = performance.now();
    let turn = performance.now();
    for (let next2 = 0; next2 < queue.length && entries2.length < MOST_FOLDERS; ) {
      const some = queue.slice(next2, next2 + AT_ONCE);
      next2 += some.length;
      const listed = await Promise.all(some.map(async ({ path }) => inside3.get(path)?.folders ?? await disk.subfolders(path, MOST_FOLDERS, signal)));
      if (signal?.aborted) return true;
      for (const [nth, { path, below }] of some.entries()) {
        if ((inside3.get(path)?.below ?? 0) >= below) continue;
        const folders = listed[nth];
        inside3.set(path, { below, folders });
        for (const folder of folders) {
          add2(folder);
          if (below > 1) queue.push({ path: folder, below: below - 1 });
          if (performance.now() - turn < TURN_MS) continue;
          await nextTurn();
          if (signal?.aborted) return true;
          turn = performance.now();
        }
      }
      if (performance.now() - reported < PROGRESS_MS) continue;
      onProgress();
      if (signal?.aborted) return true;
      reported = performance.now();
    }
    return false;
  }
  return {
    entries: entries2,
    get used() {
      return ranks.size;
    },
    get growing() {
      return growing;
    },
    rank: (real) => ranks.get(real),
    state,
    look
  };
}

// src/folders/search.ts
import { basename as basename3, dirname as dirname3, join as join6 } from "node:path";

// src/folders/strict.ts
function strictly(typed, inPath) {
  const parts = partsOf(typed.replace(/\/{2,}/g, "/"));
  const counts = ({ part, nth }) => part.after === "." ? nth === 0 : part.letters.length > 0;
  const fits = ({ starts }) => starts || !inPath;
  return {
    fit(folder) {
      const way = findWay(parts, folder, (at) => !fits(at) ? void 0 : counts(at) ? POINTS[closeness(at, folder)] : 0);
      if (way === void 0) return void 0;
      let close = WHOLE;
      let run = 0;
      for (let at = way; at !== void 0; at = at.next) {
        if (!counts(at) || at.at < run) continue;
        close = Math.max(close, closeness(at, folder));
        run = at.run;
      }
      return { close, points: way.worth };
    },
    matched(folder) {
      const worthOf = toMark(folder);
      const way = findWay(parts, folder, (at) => fits(at) ? worthOf(at) : void 0);
      return way ? lettersIn(way).filter((at) => at < folder.exact.length - 1).map(folder.offsetOf) : [];
    }
  };
}
function closeness({ part, at, from, starts, run }, { exact }) {
  const first = part.after === "." ? from : at;
  if (first === 0 || exact[first - 1] === "/") return exact[run] === "/" ? WHOLE : START;
  return starts ? WORD : MIDDLE;
}

// src/folders/written.ts
var isWithin = (path, folder) => path === folder || path.startsWith(folder.endsWith("/") ? folder : `${folder}/`);
var tidy = (path) => /\/\.\.?(\/|$)/.test(path) ? canonical(path) : path.replace(/(.)\/+$/, "$1");
var basesOf = ({ home, definitions }) => [...new Set(Object.values(definitions.presets).map(({ base_dir }) => tidy(base_dir ?? home)))].sort();
var shortPaths = (context) => createWritten(context.home, basesOf(context)).show;
function createWritten(home, bases) {
  const aliases = [home, ...bases.filter(isDirectory2)].map((path) => ({ real: canonical(path), path })).filter(({ real }) => real !== "/").sort((a, b) => b.real.length - a.real.length || a.path.length - b.path.length);
  const written = (path) => {
    const alias = aliases.find(({ real }) => isWithin(path, real));
    return alias ? alias.path + path.slice(alias.real.length) : path;
  };
  return {
    path: written,
    show(path) {
      const at = written(path);
      return safe(home !== "/" && isWithin(at, home) ? `~${at.slice(home.length)}` : at);
    }
  };
}

// src/folders/search.ts
var NONE = 9;
var MOST_PER_LEVEL = 40;
var MOST_INSIDE = 60;
var MOST_ELSEWHERE = 40;
var MOST_ELSEWHERE_FIRST = 12;
function createSearch({ home, disk, known, written }) {
  const byScore = (a, b) => b.score - a.score || (a.shown < b.shown ? -1 : 1);
  const isListed = (folder, typed, hidden) => hidden || !folder.hidden || typed.startsWith(".");
  function inside3(at, { text: text2, fit: fit2 }, { hidden, clearly }) {
    const listing = disk.list(at.path);
    return (text2 === "" ? listing.folders : listing.unsorted).flatMap((folder) => {
      const { path, real, name } = folder;
      const fits = isListed(folder, text2, hidden) ? fit2(name) : void 0;
      if (!fits || fits.close === LOOSE || clearly && fits.vague) return [];
      const often = known.rank(real);
      const score = fits.points + (often === void 0 ? 0 : Math.max(0, 20 - often * 0.3)) - (name.shown.length - text2.length) * 0.3;
      return [{
        path,
        shown: `${at.shown}${name.shown}/`,
        close: Math.max(at.close, fits.close),
        score: at.score + score,
        marks: [...at.marks, { offset: at.shown.length, matched: fits.matched }]
      }];
    });
  }
  const startOf = (text2, folder) => /^~(\/|$)/.test(text2) ? home : text2.startsWith("/") ? "/" : folder;
  function levelByLevel(asked) {
    const { folder, text: text2, strict = false } = asked;
    const from = startOf(text2, folder);
    const shown = from === folder ? "" : from === "/" ? "/" : "~/";
    const marks = strict && shown === "~/" ? [{ offset: 0, matched: () => [0] }] : [];
    let level2 = [{ path: from, shown, close: WHOLE, score: 0, marks }];
    let slash = /^~?\//.test(text2);
    for (const typed of text2.replace(/^~?(\/|$)/, "").split("/")) {
      const wanted = wantedName(typed.trim(), { strict, slash, inPath: true });
      slash = true;
      if (wanted.text === "" || wanted.text === ".") continue;
      level2 = wanted.text === ".." ? level2.map(parentOf2) : level2.flatMap((at) => inside3(at, wanted, asked)).sort(byScore).slice(0, MOST_PER_LEVEL);
    }
    if (text2.endsWith("/")) {
      const all = [];
      const anything = wantedName("", { strict, slash, inPath: true });
      for (const at of level2) {
        if (all.length < MOST_INSIDE) all.push(at, ...inside3(at, anything, asked));
      }
      level2 = all.slice(0, MOST_INSIDE);
    }
    return level2.map((at) => ({ ...at, shown: at.shown.replace(/(.)\/$/, "$1") }));
  }
  function parentOf2(at) {
    const path = dirname3(at.path);
    return { ...at, path, shown: written.show(path).replace(/\/?$/, "/"), marks: [] };
  }
  function named({ folder, text: text2, hidden, strict = false }) {
    const wanted = wantedName(text2, { strict, slash: false, inPath: false });
    return disk.list(folder).folders.flatMap((child) => {
      const { path, name } = child;
      const fits = isListed(child, text2, hidden) ? wanted.fit(name) : void 0;
      if (!fits) return [];
      return [{ path, shown: name.shown, close: fits.close, score: fits.points, marks: [{ offset: 0, matched: fits.matched }] }];
    }).sort((a, b) => a.close - b.close || b.score - a.score);
  }
  function elsewhere({ folder, text: text2, strict, clearly }) {
    const under = written.path(folder);
    const typed = text2.split(/[/\s]+/);
    if (typed[0] === "" || typed[0] === "~") typed.shift();
    const parts = typed.map(partOf);
    if (parts.every(({ text: text3 }) => text3 === "") || parts.some(({ text: text3 }) => text3 === ".." || text3 === ".")) return [];
    const own = parts.length - 1;
    const found = [];
    const rank = ({ path, whole }, at) => (at < known.used ? Math.max(0, 40 - at * 0.5) : 0) + (path !== under && isWithin(path, under) ? 12 : 0) - whole.shown.length * 0.4;
    if (strict) {
      const { fit: fit2, matched: matched4 } = strictly(text2, text2.includes("/"));
      known.entries.forEach((entry2, at) => {
        const { path, whole: { shown }, searched } = entry2;
        const fits = fit2(searched);
        if (!fits) return;
        const marks = [{ offset: 0, matched: () => matched4(searched) }];
        found.push({ path, shown, close: fits.close, score: rank(entry2, at) + fits.points, marks });
      });
      return found.sort(byScore);
    }
    known.entries.forEach((entry2, at) => {
      const { path, whole, names } = entry2;
      if (!parts.every((part) => whole[part.in].includes(part.text))) return;
      const candidate = { path, shown: whole.shown, close: WHOLE, score: rank(entry2, at), marks: [] };
      let level2 = names.length - 1;
      for (let nth = own; nth >= 0; nth--) {
        const part = parts[nth];
        const fixed = nth === own || nth === own - 1 && parts[own].text === "";
        let fits;
        for (; level2 >= 0 && !fits; level2--) {
          const { name, offset } = names[level2];
          fits = literalFit(name, part);
          if (clearly && fits?.vague) fits = void 0;
          if (!fits && fixed) return;
          if (!fits || part.text === "") continue;
          candidate.close = Math.max(candidate.close, fits.close);
          candidate.score += POINTS[fits.close];
          const at2 = fits;
          candidate.marks.push({ offset, matched: () => matchedIn(name, part, at2) });
        }
        if (!fits) return;
      }
      found.push(candidate);
    });
    if (found.length === 0 && text2.length > 2) {
      const part = partOf(text2);
      known.entries.forEach((entry2, at) => {
        const { path, whole } = entry2;
        if (!inOrder(whole, part)) return;
        const marks = [{ offset: 0, matched: () => matchedIn(whole, part, { close: LETTERS }) }];
        found.push({ path, shown: whole.shown, close: LETTERS, score: rank(entry2, at), marks });
      });
    }
    return found.sort(byScore);
  }
  function parentFor(asked, found, similar) {
    const { folder, text: text2 } = asked;
    if (!text2.includes("/")) return folder;
    const head = text2.slice(0, text2.lastIndexOf("/"));
    if (/^~?\/*$/.test(head)) return startOf(text2, folder);
    const parent = { ...asked, text: head, clearly: true };
    const isClear = ({ close }) => close <= WORD;
    const near = levelByLevel(parent);
    const far = near.some(isClear) ? [] : elsewhere(parent).filter(isClear);
    const fitting = far.length > 0 ? far : near.some(isClear) ? near.filter(isClear) : near;
    const equal = new Set(fitting.filter(({ close }) => close === fitting[0].close).map(({ path }) => path));
    if (equal.size < 2 || text2.endsWith("/")) return fitting[0]?.path;
    const bestIn = ({ here, away }) => (far.length > 0 ? away : here).map(({ path }) => dirname3(path)).find((path) => equal.has(path));
    return bestIn(found) ?? bestIn(similar()) ?? fitting[0].path;
  }
  function creationOf(text2, parent, likely) {
    const cut2 = text2.lastIndexOf("/");
    const name = text2.slice(cut2 + 1).trim();
    if (["~", ".", ".."].includes(name)) return void 0;
    if (parent === void 0) return { state: "nowhere", typed: text2.slice(0, cut2), name };
    if (name === "") return { state: "unnamed", folder: parent, name };
    const wanted = partOf(name).text;
    const there = disk.list(parent).unsorted.find((folder) => folder.name.lower === wanted);
    if (there) return { state: "exists", folder: parent, name: there.name.shown };
    const path = join6(parent, name);
    if (!disk.closed(parent) && isTaken(path)) return { state: "exists", folder: parent, name };
    return { state: "new", folder: parent, name, likely, row: rowFor(path) };
  }
  function both(asked, isPath) {
    const { folder } = asked;
    const here = isPath ? levelByLevel(asked).filter(({ path }) => path !== folder) : named(asked);
    const own = new Set([folder, ...here.map(({ path }) => path)].map(written.path));
    return { here, away: elsewhere(asked).filter(({ path }) => !own.has(path)) };
  }
  const finish = ({ path, shown, marks }, similar, from) => ({
    path,
    shown,
    ...from !== void 0 && { from },
    ...similar && { similar },
    // Worked out when a row is drawn: there can be thousands that aren't.
    matched: () => new Set(marks.flatMap(({ offset, matched: matched4 }) => matched4().map((at) => offset + at)).filter((at) => at >= 0))
  });
  return {
    search({ folder: at, text: typed, hidden = false }) {
      const spot = { folder: tidy(at), text: typed.trim() };
      const { folder, text: text2 } = spot;
      const asked = { ...spot, hidden };
      disk.open(folder);
      if (text2 === "") {
        const folders = disk.list(folder).folders.filter((child) => isListed(child, text2, hidden)).map(({ path, name }) => ({ path, shown: name.shown, matched: () => /* @__PURE__ */ new Set(), from: folder }));
        return { spot, folders, total: folders.length };
      }
      const isPath = text2.includes("/") || text2 === "~" || text2 === "..";
      const from = startOf(text2, folder);
      const strict = both({ ...asked, strict: true }, isPath);
      const isStrict = strict.here.length + strict.away.length > 0;
      const loose = () => both(asked, isPath);
      const found = isStrict ? strict : loose();
      const { here, away } = found;
      const bestHere = here.reduce((best, { close }) => Math.min(best, close), NONE);
      const bestAway = away[0]?.close ?? NONE;
      const awayFirst = bestHere >= MIDDLE && bestAway < bestHere;
      const likely = !isStrict && (isPath ? here.length === 0 && bestAway >= WORD : bestHere >= LETTERS && bestAway >= LETTERS);
      const creation = creationOf(text2, parentFor(asked, found, isStrict ? loose : () => found), likely);
      const total = here.length + away.length;
      if (!isStrict && total > 0 && known.growing) {
        return { spot, folders: [], total: 0, held: true, ...creation !== void 0 && { creation } };
      }
      const similar = !isStrict && !known.growing;
      const nearby = here.map((at2) => finish(at2, similar, from));
      const distant = away.slice(0, awayFirst && here.length > 0 ? MOST_ELSEWHERE_FIRST : MOST_ELSEWHERE).map((at2) => finish(at2, similar));
      return {
        spot,
        folders: awayFirst ? [...distant, ...nearby] : [...nearby, ...distant],
        total,
        ...similar && { similar },
        ...creation !== void 0 && { creation }
      };
    },
    follow({ folder: at, text: text2 }) {
      const folder = tidy(at);
      const cut2 = text2.lastIndexOf("/");
      const [head, rest] = [text2.slice(0, cut2), text2.slice(cut2 + 1)];
      if (cut2 < 0) return { folder, text: text2 };
      if (/^~?\//.test(text2)) {
        const to = text2.startsWith("~") ? join6(home, head.slice(1)) : join6("/", head);
        return isDirectory2(to) ? { folder: to, text: rest } : { folder, text: text2 };
      }
      if (rest !== "") return { folder, text: text2 };
      if (head === "..") return { folder: dirname3(folder), text: "" };
      const { text: name } = partOf(head);
      disk.open(folder);
      const { folders } = disk.list(folder);
      const named2 = folders.find(({ path }) => basename3(path) === head) ?? folders.find((child) => child.name.lower === name);
      return named2 ? { folder: named2.path, text: "" } : { folder, text: text2 };
    }
  };
}
function wantedName(typed, { strict, slash, inPath }) {
  const part = partOf(typed);
  const { text: text2 } = part;
  const marked = strict && slash ? [-1] : [];
  if (text2 === "") return { text: text2, fit: () => ({ close: WHOLE, points: POINTS[WHOLE], matched: () => marked }) };
  if (!strict) {
    return { text: text2, fit(name) {
      const fits = fit(name, part);
      return fits && { ...fits, points: POINTS[fits.close], matched: () => matchedIn(name, part, fits) };
    } };
  }
  const wanted = strictly(slash ? `/${typed}` : typed, inPath);
  return { text: text2, fit({ shown }) {
    const folder = searchedFolder(shown);
    const fits = wanted.fit(folder);
    return fits && { ...fits, matched: () => [...marked, ...wanted.matched(folder)] };
  } };
}
function rowFor(literal) {
  try {
    const { path, dev, ino } = createDestination(literal);
    return { path, parent: { dev, ino }, literal };
  } catch {
    return { path: literal, literal };
  }
}
function expand({ spot, folders, creation, held }, chosen) {
  if (spot.text === "") return void 0;
  const likely = creation?.state === "new" && creation.likely;
  if (held && !chosen) return void 0;
  const meant = chosen ?? (likely ? folders.find(({ from }) => from !== void 0) : folders[0]);
  if (meant && "path" in meant) return { folder: meant.path, text: "" };
  if (!spot.text.includes("/") || !creation || creation.state === "nowhere") return void 0;
  return { folder: creation.folder, text: creation.name };
}

// src/folders/finder.ts
var MOST_OFTEN = 9;
var VAGUE = /^(main|master|develop|wt-.*|v\d+|src)$/;
function createFinder({ definitions, env, home }) {
  const bases = basesOf({ definitions, home });
  const disk = createDisk(home);
  const written = createWritten(home, bases);
  const known = createKnown({ definitions, env, home, bases, disk, written });
  const { search, follow } = createSearch({ home, disk, known, written });
  function nameOfPlace(path) {
    const names = written.show(path).split("/");
    return names.slice(VAGUE.test(names.at(-1)) ? -2 : -1).join("/") || "/";
  }
  return {
    search,
    follow,
    look: known.look,
    show: written.show,
    written: written.path,
    ...createGlances(disk),
    index: () => ({ folders: known.entries.length, ...known.state }),
    places() {
      const fixed = bases.filter((path) => path !== home);
      const often = known.entries.slice(0, known.used).map(({ path }) => path).filter((path) => path !== home && !fixed.includes(path)).slice(0, MOST_OFTEN);
      return [
        { path: home, name: "Home", often: false },
        ...fixed.map((path) => ({ path, name: written.show(path).replace(/^~\//, ""), often: false })),
        ...often.map((path) => ({ path, name: nameOfPlace(path), often: true }))
      ];
    }
  };
}

// src/git/run.ts
import { spawn as spawn3 } from "node:child_process";
import { constants as constants4 } from "node:os";
var Refusal = class extends Error {
  name = "Refusal";
};
var REDIRECTS = [
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_COMMON_DIR",
  "GIT_INDEX_FILE",
  "GIT_OBJECT_DIRECTORY",
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_IMPLICIT_WORK_TREE",
  "GIT_GRAFT_FILE",
  "GIT_NO_REPLACE_OBJECTS",
  "GIT_REPLACE_REF_BASE",
  "GIT_PREFIX",
  "GIT_SHALLOW_FILE",
  "GIT_NAMESPACE",
  "GIT_CEILING_DIRECTORIES",
  "GIT_DISCOVERY_ACROSS_FILESYSTEM",
  "GIT_CONFIG"
];
var CONFIG_ENV = {
  empty: "SESESSIONIST_GIT_EMPTY",
  true: "SESESSIONIST_GIT_TRUE",
  false: "SESESSIONIST_GIT_FALSE"
};
function gitEnvironment(base, opts = {}) {
  const env = { ...base };
  for (const name of REDIRECTS) delete env[name];
  Object.assign(env, {
    GIT_OPTIONAL_LOCKS: "0",
    // No askpass fallback: ssh and Git can't ask for a passphrase, a password or an unknown host.
    GIT_TERMINAL_PROMPT: "0",
    GIT_ASKPASS: "/usr/bin/false",
    SSH_ASKPASS: "/usr/bin/false",
    SSH_ASKPASS_REQUIRE: "never",
    GCM_INTERACTIVE: "never",
    [CONFIG_ENV.empty]: "",
    [CONFIG_ENV.true]: "true",
    [CONFIG_ENV.false]: "false"
  });
  if (!opts.allowTransport) {
    Object.assign(env, {
      // A promised object can trigger a fetch even while reading a local ref. Deny the
      // transports too, for Git versions without GIT_NO_LAZY_FETCH.
      GIT_NO_LAZY_FETCH: "1",
      GIT_ALLOW_PROTOCOL: ""
    });
  }
  return env;
}
var MISSING_GIT = "Git wasn't found on PATH; it's needed to check Git repositories.";
var DRAIN_MS = 1e3;
var DRAIN_LIMIT_MS = 3e3;
var TERM_MS = 1e3;
var CLOSE_MS = 250;
var live = /* @__PURE__ */ new Map();
function signalGroup(child, signal) {
  if (child.pid === void 0) return;
  try {
    process.kill(-child.pid, signal);
  } catch {
  }
}
function afterGroup(child, done) {
  const deadline = performance.now() + TERM_MS;
  const check2 = () => {
    try {
      process.kill(-child.pid, 0);
    } catch {
      return done();
    }
    if (performance.now() < deadline) return void setTimeout(check2, 10);
    signalGroup(child, "SIGKILL");
    done();
  };
  check2();
}
function track(child, atExit) {
  if (live.size === 0) process.on("exit", endLive);
  live.set(child, atExit);
}
function untrack(child) {
  live.delete(child);
  if (live.size === 0) process.off("exit", endLive);
}
function endLive() {
  for (const [child, signal] of live) signalGroup(child, signal);
}
var CHECK_CWD = `[ "$(/usr/bin/stat ${process.platform === "darwin" ? "-f %d:%i" : "-c %d:%i"} .)" = "$1" ] ||
  { echo 'The working directory was replaced.' >&2; exit 1; }
shift
exec git "$@"`;
function notStarted(extra) {
  return { code: -1, stdout: "", stderr: "", stdoutBytes: Buffer.alloc(0), ...extra };
}
function spawnError(error, cwd) {
  if (error.code === "ENOENT" && cwd === "/") return MISSING_GIT;
  return `Couldn't run Git: ${error.message}`;
}
function git(args, opts = {}) {
  const { cwd = "/", cwdIdentity, timeoutMs, allowTransport = false, env = process.env, signal } = opts;
  if (signal?.aborted) return Promise.resolve(notStarted({ aborted: true }));
  const gitArgs = allowTransport ? ["-c", "credential.interactive=false", ...args] : args;
  const [command, argv] = cwdIdentity === void 0 ? ["git", gitArgs] : ["/bin/sh", ["-c", CHECK_CWD, "sh", cwdIdentity, ...gitArgs]];
  return new Promise((resolve5) => {
    const start = () => spawn3(command, argv, {
      cwd,
      env: gitEnvironment(env, { allowTransport }),
      detached: true,
      // a new session: no controlling terminal, and a group to kill
      stdio: ["ignore", "pipe", "pipe"]
    });
    let child;
    try {
      child = start();
    } catch (error) {
      resolve5(notStarted({ spawnError: spawnError(error, cwd) }));
      return;
    }
    const out = [];
    const err = [];
    let stopped;
    let exit;
    let drain;
    let last;
    let settled = false;
    const settle = (result) => {
      if (settled) return;
      settled = true;
      for (const pending of [timer, drain, last]) clearTimeout(pending);
      signal?.removeEventListener("abort", onAbort);
      untrack(child);
      child.stdout.destroy();
      child.stderr.destroy();
      resolve5(result);
    };
    const finish = ({ cutOff = false } = {}) => {
      if (!exit) return;
      const stdoutBytes = Buffer.concat(out);
      settle({
        code: exit.code,
        stdout: stdoutBytes.toString("utf8"),
        stderr: Buffer.concat(err).toString("utf8"),
        stdoutBytes,
        // Git may have finished by itself just before it was stopped.
        ...stopped && (exit.code !== 0 || cutOff) ? { [stopped]: true } : {}
      });
    };
    const awaitDrain = () => {
      clearTimeout(drain);
      drain = setTimeout(() => {
        drain = void 0;
        setImmediate(() => {
          if (!drain) finish();
        });
      }, DRAIN_MS);
    };
    const stop = (why) => {
      if (stopped) return;
      stopped = why;
      clearTimeout(last);
      if (!exit) {
        signalGroup(child, "SIGTERM");
        last = setTimeout(() => signalGroup(child, "SIGKILL"), TERM_MS);
        return;
      }
      endLeftovers();
    };
    const endLeftovers = () => {
      signalGroup(child, "SIGKILL");
      last = setTimeout(() => finish({ cutOff: true }), CLOSE_MS);
    };
    const onAbort = () => stop("aborted");
    const collect = (chunks) => (chunk) => {
      chunks.push(chunk);
      if (exit) awaitDrain();
    };
    const timer = timeoutMs === void 0 ? void 0 : setTimeout(() => stop("timedOut"), timeoutMs);
    signal?.addEventListener("abort", onAbort);
    track(child, "SIGKILL");
    child.stdout.on("data", collect(out));
    child.stderr.on("data", collect(err));
    child.on("error", (error) => {
      if (child.pid === void 0) settle(notStarted({ spawnError: spawnError(error, cwd) }));
    });
    child.on("exit", (code2, sig) => {
      exit = { code: code2 ?? 128 + (sig ? constants4.signals[sig] : 0), signal: sig };
      clearTimeout(last);
      if (stopped) {
        if (exit.code === 0) endLeftovers();
        else afterGroup(child, finish);
        return;
      }
      awaitDrain();
      last = setTimeout(() => setImmediate(finish), DRAIN_LIMIT_MS);
    });
    child.on("close", () => finish());
  });
}
function gitDialog(args) {
  const child = spawn3("git", args, {
    cwd: "/",
    env: gitEnvironment(process.env),
    detached: true,
    stdio: ["pipe", "pipe", "ignore"]
  });
  let output = "";
  let closed = false;
  let wake = () => {
  };
  track(child, "SIGTERM");
  const gone = new Promise((resolve5) => {
    child.on("exit", () => resolve5());
    child.on("error", () => {
      if (child.pid === void 0) resolve5();
    });
  });
  const close = () => {
    closed = true;
    wake();
  };
  child.on("error", close);
  child.on("close", close);
  child.stdin.on("error", () => {
  });
  child.stdout.setEncoding("utf8").on("data", (chunk) => {
    output += chunk;
    wake();
  });
  let ended;
  const end = async (now) => {
    child.stdin.end();
    let force;
    let forced = false;
    const terminate = () => {
      forced = true;
      signalGroup(child, "SIGTERM");
      force = setTimeout(() => signalGroup(child, "SIGKILL"), TERM_MS);
    };
    if (now) terminate();
    else force = setTimeout(terminate, TERM_MS);
    await gone;
    clearTimeout(force);
    if (forced && child.pid !== void 0) await new Promise((resolve5) => afterGroup(child, resolve5));
    untrack(child);
    child.stdout.destroy();
  };
  return {
    send: (text2) => void child.stdin.write(text2),
    async answers(reply, timeoutMs, signal) {
      let given = false;
      const giveUp = () => {
        given = true;
        wake();
      };
      const timer = setTimeout(giveUp, timeoutMs);
      signal?.addEventListener("abort", giveUp);
      try {
        while (output.length < reply.length && !closed && !given && !signal?.aborted) {
          await new Promise((resolve5) => {
            wake = resolve5;
          });
        }
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", giveUp);
      }
      if (!output.startsWith(reply)) return false;
      output = output.slice(reply.length);
      return true;
    },
    end: (now = false) => ended ??= end(now)
  };
}
function display(text2) {
  return text2.replace(/[\x00-\x1f\x7f-\x9f]/g, " ").toWellFormed();
}
function gitDetail(stderr) {
  return stderr.trim().split(/\r\n|\n|\r/).map(display).join("\n");
}
async function gitChecked(args, opts = {}) {
  const result = await git(args, opts);
  if (result.aborted) throw opts.signal?.reason;
  if (result.spawnError !== void 0) throw new Refusal(result.spawnError);
  const detail = gitDetail(result.stderr);
  if (result.timedOut) {
    throw new Refusal(`Git timed out after ${(opts.timeoutMs ?? 0) / 1e3} seconds.` + (detail ? "\n" + detail : ""));
  }
  if (result.code !== 0) throw new Refusal(detail || `Git exited with status ${result.code}.`);
  return result;
}

// src/state/frecency.ts
var HOUR = 60 * 60;
var HALF_LIFE = 7 * 24 * HOUR;
var originKey = (origin) => JSON.stringify(origin.kind === "project" ? [origin.project_id] : [origin.preset_id, origin.source_dir, origin.base_name]);
var launchKey = ({ origin, root }) => JSON.stringify([root, originKey(origin)]);
function add(sums, key2, time) {
  const before2 = sums.get(key2);
  sums.set(key2, { last: time, sum: before2 === void 0 ? 1 : 1 + before2.sum * 2 ** ((before2.last - time) / HALF_LIFE) });
}
function addHourly(sums, key2, time) {
  const before2 = sums.get(key2);
  if (before2 !== void 0 && time - before2.last < HOUR) return false;
  add(sums, key2, time);
  return true;
}
var PRECISION = 2 ** -20;
function frecencyOf(sums, key2) {
  const found = sums.get(key2);
  return found === void 0 ? 0 : found.last + Math.round(HALF_LIFE * Math.log2(found.sum) / PRECISION) * PRECISION;
}
function sumUses(uses, launches) {
  const launchOf = (sessionId) => Object.hasOwn(launches, sessionId) ? launches[sessionId] : void 0;
  const sessions = /* @__PURE__ */ new Map();
  const launched = /* @__PURE__ */ new Map();
  const layouts = /* @__PURE__ */ new Map();
  const origins = /* @__PURE__ */ new Map();
  for (const { time, sessionId, launch: launch2 = launchOf(sessionId), presetId } of uses.slice().sort((a, b) => a.time - b.time)) {
    if (presetId !== void 0) {
      addHourly(layouts, presetId, time);
      continue;
    }
    addHourly(sessions, sessionId, time);
    if (launch2 !== void 0 && addHourly(launched, launchKey(launch2), time)) add(origins, originKey(launch2.origin), time);
  }
  return {
    session(sessionId) {
      const launch2 = launchOf(sessionId);
      return launch2 === void 0 ? frecencyOf(sessions, sessionId) : frecencyOf(launched, launchKey(launch2));
    },
    origin: (origin) => frecencyOf(origins, originKey(origin)),
    layout: (presetId) => frecencyOf(layouts, presetId)
  };
}

// src/state/uses.ts
import { randomBytes as randomBytes2 } from "node:crypto";
import fs4 from "node:fs";
import { dirname as dirname4, join as join7 } from "node:path";
var CAPACITY2 = 100;
var USES_KEPT = 90 * 24 * 60 * 60;
var beside = (statePath, name) => join7(dirname4(statePath), name);
var readLines = (file) => readBytes(file, { follow: true })?.toString("utf8").split("\n").filter((line) => line !== "");
function load2(statePath) {
  const lines = readLines(beside(statePath, "uses"));
  return lines && { order: lines.filter((line) => !line.includes("	")), uses: lines.filter((line) => line.includes("	")) };
}
function save(statePath, { order, uses }, { isNew: isNew2 = false } = {}) {
  const file = beside(statePath, "uses");
  const temp = `${file}.tmp-${randomBytes2(6).toString("hex")}`;
  const lines = [...[...new Set(order)].slice(0, CAPACITY2), ...uses];
  fs4.mkdirSync(dirname4(file), { recursive: true });
  try {
    fs4.writeFileSync(temp, lines.map((line) => `${line}
`).join(""), { flag: "wx" });
    if (isNew2) return putNew(temp, file);
    fs4.renameSync(temp, file);
    return true;
  } finally {
    removeQuietly(temp);
  }
}
function putNew(temp, file) {
  try {
    fs4.linkSync(temp, file);
  } catch {
    if (exists(file)) return false;
    fs4.renameSync(temp, file);
  }
  return true;
}
function timeOf(line) {
  const time = /^(\d+)\t/.exec(line)?.[1];
  return time === void 0 ? void 0 : Number(time);
}
function parseUse(line) {
  const time = timeOf(line);
  const [, sessionId, json] = line.split("	");
  if (time === void 0 || !sessionId) return void 0;
  if (json === void 0) return { time, sessionId };
  let value;
  try {
    value = JSON.parse(json);
  } catch {
    return void 0;
  }
  if (typeof value?.preset_id === "string") return { time, sessionId, presetId: value.preset_id };
  if (isOrigin(value?.origin) && typeof value.root === "string") return { time, sessionId, launch: { origin: value.origin, root: value.root } };
  return void 0;
}
var launchUse = (time, sessionId, { origin, root }) => `${time}	${sessionId}	${JSON.stringify({ origin, root })}`;
function readUses(statePath) {
  try {
    const { order, uses } = load2(statePath) ?? { order: [], uses: [] };
    return { order, uses: uses.map(parseUse).filter((use) => use !== void 0) };
  } catch {
    return { order: [], uses: [] };
  }
}
function createdAt(sessionId) {
  const id = /^session:([0-9a-f]{8})-([0-9a-f]{4})-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.exec(sessionId);
  return id ? Math.floor(parseInt(`${id[1]}${id[2]}`, 16) / 1e3) : void 0;
}
function earlierUses(statePath) {
  const sessions = Object.entries(readState(statePath).doc.sessions);
  if (sessions.length === 0) return [];
  const changed = Math.floor(fs4.statSync(statePath).mtimeMs / 1e3);
  return sessions.map(([id, launch2]) => ({ id, launch: launch2, time: createdAt(id) ?? changed })).reverse().sort((a, b) => b.time - a.time).map(({ id, launch: launch2, time }) => launchUse(time, id, launch2));
}
function earlierOrder(statePath) {
  try {
    return readLines(beside(statePath, "recent-sessions")) ?? [];
  } catch {
    return [];
  }
}
function makeRecord(statePath, withArrivals) {
  const earlier = { order: earlierOrder(statePath), uses: earlierUses(statePath) };
  if (!save(statePath, withArrivals(earlier) ?? earlier, { isNew: true })) return load2(statePath);
  fs4.rmSync(beside(statePath, "recent-sessions"), { force: true });
  return void 0;
}
function recordArrivals(statePath, now, current, target) {
  const withArrivals = ({ order, uses }) => {
    const arrivals = target ? [target] : [];
    if (order[0] !== current) arrivals.push({ sessionId: current, launch: readState(statePath).doc.sessions[current] });
    if (arrivals.length === 0) return void 0;
    const time = Math.floor(now);
    const added = arrivals.flatMap(({ sessionId, launch: launch2, presetId }) => [
      ...presetId === void 0 ? [] : [`${time}	${sessionId}	${JSON.stringify({ preset_id: presetId })}`],
      launch2 ? launchUse(time, sessionId, launch2) : `${time}	${sessionId}`
    ]);
    return {
      order: [...arrivals.map(({ sessionId }) => sessionId), ...order],
      uses: [...added, ...uses.filter((line) => (timeOf(line) ?? -Infinity) >= time - USES_KEPT)]
    };
  };
  try {
    const record = load2(statePath) ?? makeRecord(statePath, withArrivals);
    const changed = record && withArrivals(record);
    if (changed !== void 0) save(statePath, changed);
  } catch {
  }
}

// src/catalog/rank.ts
var GROUPS = ["running", "project", "preset", "adhoc"];
function rankRows(rows, query2, { grouped }) {
  if (trimSpaces(query2) === "") return rows.slice();
  const found = [];
  rows.forEach((row, index) => {
    const match = matchFilter(query2, row.name, row.path);
    if (match === void 0) return;
    const running = row.category === "running";
    const group = grouped ? GROUPS.indexOf(row.category) : 0;
    found.push({ row, rank: [match.whole ? 0 : 1, running ? 0 : 1, -(row.frecency ?? 0), match.atWords ? 0 : 1, group, index] });
  });
  return found.sort((a, b) => compareRanks(a.rank, b.rank)).map(({ row }) => row);
}
function compareRanks(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

// src/ui/draw.ts
function mix(from, to, amount) {
  const channel2 = (shift) => {
    const start = from >> shift & 255;
    return Math.round(start + ((to >> shift & 255) - start) * amount) << shift;
  };
  return channel2(16) | channel2(8) | channel2(0);
}
function oklch(lightness, chroma, hue) {
  const a = chroma * Math.cos(hue * Math.PI / 180);
  const b = chroma * Math.sin(hue * Math.PI / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channel2 = (linear2) => {
    const value = linear2 <= 31308e-7 ? 12.92 * linear2 : 1.055 * linear2 ** (1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, value)) * 255);
  };
  return channel2(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) << 16 | channel2(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) << 8 | channel2(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
}
var hex = (color) => `#${color.toString(16).padStart(6, "0")}`;
var [HONEY, BARK] = [16761856, 9790976];
var [WING, VEIN, SHEEN] = [15659246, 9870502, 2194431];
function lookOf(background) {
  const ground = background === null ? 1513500 : Number.parseInt(background.slice(1), 16);
  const light = ((ground >> 16 & 255) * 0.3 + (ground >> 8 & 255) * 0.59 + (ground & 255) * 0.11) / 255;
  const dark = light < 0.5;
  const ink = dark ? WING : 1513757;
  const grey = (amount) => mix(ground, ink, amount);
  const honey = dark ? HONEY : BARK;
  const wrong = dark ? 15882571 : 11740702;
  const pick = mix(ground, VEIN, dark ? 0.2 : 0.22);
  const name = dark ? mix(VEIN, WING, 0.45) : 4870234;
  const onPick = mix(pick, ink, 0.8);
  const categories = (lightness) => {
    const soft = (degrees) => oklch(lightness, 0.03, degrees);
    return { running: soft(130), project: soft(200), preset: soft(300), adhoc: soft(350) };
  };
  return {
    ground,
    grey,
    shadow: 0,
    hot: honey,
    onHot: dark ? ground : 16777215,
    match: honey,
    live: honey,
    pick,
    picked: { text: ink, soft: onPick, dim: onPick, faint: onPick, ...categories(dark ? 0.74 : 0.51) },
    fresh: mix(ground, honey, dark ? 0.15 : 0.12),
    freshPick: mix(ground, honey, dark ? 0.3 : 0.26),
    wrong,
    refused: mix(ground, wrong, dark ? 0.72 : 0.85),
    wrongGround: dark ? mix(ground, 7212040, 0.26) : mix(ground, wrong, 0.07),
    hue: (degrees) => mix(oklch(dark ? 0.72 : 0.53, 0.07, degrees), grey(0.5), 0.3),
    strong: ink,
    text: grey(0.9),
    soft: grey(0.72),
    dim: grey(dark ? 0.56 : 0.64),
    faint: grey(dark ? 0.44 : 0.54),
    rule: grey(0.15),
    title: dark ? mix(ground, honey, 0.58) : honey,
    place: name,
    layout: name,
    branch: dark ? mix(VEIN, SHEEN, 0.16) : 4806255,
    ...categories(dark ? 0.67 : 0.54)
  };
}
var inkWidth = (ink) => ink.reduce((width, span) => width + widthOf(span.text), 0);
function wrapLine(line, width) {
  const clean = line.map((span) => ({ ...span, text: span.text.replace(/[^\S\u00a0]/g, " ") }));
  const rows = [];
  let at = 0;
  const whole = clean.map((span) => span.text).join("");
  for (const row of whole === "" ? [""] : wrap(whole, width)) {
    while (at < whole.length && !whole.startsWith(row, at)) at++;
    rows.push(slice(clean, at, at + row.length).map((span) => ({ ...span, text: span.text.replaceAll(" ", " ") })));
    at += row.length;
  }
  return rows;
}
function slice(line, from, to) {
  const cut2 = [];
  let start = 0;
  for (const span of line) {
    const part = span.text.slice(Math.max(0, from - start), Math.max(0, to - start));
    if (part !== "") cut2.push({ ...span, text: part });
    start += span.text.length;
  }
  return cut2;
}
function markMatches(line, offsets = /* @__PURE__ */ new Set()) {
  if (offsets.size === 0) return line;
  const marked = [];
  let start = 0;
  for (const span of line) {
    for (let at = 0; at < span.text.length; ) {
      const end = clusterEnd(clusterAt(span.text, at));
      let matched4 = false;
      for (let unit = at; unit < end; unit++) matched4 ||= offsets.has(start + unit);
      const text2 = span.text.slice(at, end);
      const last = marked.at(-1);
      if (at > 0 && last.matched === (matched4 || void 0)) last.text += text2;
      else marked.push({ ...span, text: text2, ...matched4 && { matched: matched4 } });
      at = end;
    }
    start += span.text.length;
  }
  return marked;
}
function layPath(line, width = Infinity) {
  const first = line.findIndex((span) => span.path);
  if (first < 0) return line;
  let end = first;
  while (line[end]?.path) end++;
  const spans = line.slice(first, end);
  const path = spans.map((span) => span.text).join("");
  const room2 = width - inkWidth(line) + widthOf(path);
  let from = 0;
  while (widthOf(path.slice(from)) + (from > 0 ? 1 : 0) > room2) {
    const next2 = path.indexOf("/", from + 1);
    if (next2 < 0) break;
    from = next2;
  }
  const leaf = Math.max(from, Math.min(path.length - 1, path.lastIndexOf("/", path.length - 2) + 1));
  return [
    ...line.slice(0, first),
    ...from > 0 ? [{ ...spans[0], text: "…", faded: true }] : [],
    ...slice(spans, from, leaf).map(({ bold, ...span }) => ({ ...span, faded: true })),
    ...slice(spans, leaf, path.length),
    ...line.slice(end)
  ];
}
function scrollField(text2, cursor, columns, hidden) {
  const column = widthOf(text2.slice(0, cursor));
  const wanted = scrollIntoView(hidden, column, columns, widthOf(text2) + 1);
  let from = 0;
  let passed = 0;
  while (passed < wanted) {
    const cluster = clusterAt(text2, from);
    passed += clusterWidth(cluster);
    from = clusterEnd(cluster);
  }
  return passed > column ? { from: cursor, hidden: column } : { from, hidden: passed };
}
var canvas = createCanvas("blocks");
var overlap = (a, b) => {
  const [x, y] = [Math.max(a.x, b.x), Math.max(a.y, b.y)];
  return {
    x,
    y,
    columns: Math.max(0, Math.min(a.x + a.columns, b.x + b.columns) - x),
    rows: Math.max(0, Math.min(a.y + a.rows, b.y + b.rows) - y)
  };
};
function createPen(frame, hits) {
  return penIn(frame, hits, lookOf(frame.background), frame.rect, frame.rect.columns);
}
function penIn(frame, hits, look, bounds, edge) {
  const colour = ({ tone = "text", hue, matched: matched4, faded }, bg, picked) => {
    if (matched4) return look.match;
    const shown = hue !== void 0 ? look.hue(hue) : (picked ? look.picked[tone] : void 0) ?? look[tone];
    return faded ? mix(shown, bg, 0.4) : shown;
  };
  const pen = {
    look,
    fill(rect, bg) {
      const area = overlap(rect, bounds);
      if (area.columns > 0 && area.rows > 0) fill(frame.cells, area, frame.styles.style({ bg: hex(bg) }));
    },
    put(x, y, ink, { width = Infinity, bg = look.ground, picked = false, cut: cut2 = false } = {}) {
      const room2 = Math.min(width, edge - x);
      if (room2 <= 0 || y < bounds.y || y >= bounds.y + bounds.rows) return x;
      const line = layPath(ink, room2);
      const fits = cut2 || inkWidth(line) <= room2;
      const end = x + (fits ? room2 : room2 - 1);
      const clip = (to) => overlap({ x, y, columns: to - x, rows: 1 }, bounds);
      const [shown, whole] = [clip(end), clip(x + room2)];
      let style = {};
      for (const span of line) {
        if (x >= end) break;
        const start = x;
        style = { fg: hex(colour(span, bg, picked)), bg: hex(bg), bold: span.bold ?? false, underline: span.matched ?? false };
        x = text(frame, x, y, span.text, style, shown);
        if (span.press) pen.hit({ x: start, y, columns: x - start, rows: 1 }, span.press);
      }
      return fits ? x : text(frame, Math.min(x, end), y, "…", style, whole);
    },
    hit(rect, press, twice) {
      const area = overlap(rect, bounds);
      if (area.columns > 0 && area.rows > 0) hits.push({ rect: area, press, twice });
    },
    boxes(rect, bg, boxes, color) {
      canvas.resize(rect.columns, rect.rows);
      canvas.clear(bg);
      for (const { x, y, width, height } of boxes) canvas.rect(x, y, width, height, color);
      drawCanvas(frame, rect, canvas);
    },
    fade(rect, to, amount) {
      const { cells: cells2, styles } = frame;
      const faded = /* @__PURE__ */ new Map();
      for (let y = Math.max(0, rect.y); y < Math.min(cells2.rows, rect.y + rect.rows); y++) {
        for (let x = Math.max(0, rect.x); x < Math.min(cells2.columns, rect.x + rect.columns); x++) {
          const at = y * cells2.columns + x;
          const id = cells2.styles[at];
          let style = faded.get(id);
          if (style === void 0) {
            const attributes = styles.attributes[id];
            style = styles.style({
              fg: hex(mix(styles.foregrounds[id] & RGB2, to, amount)),
              bg: hex(mix(styles.backgrounds[id] & RGB2, to, amount)),
              bold: (attributes & BOLD2) !== 0,
              underline: (attributes & UNDERLINE2) !== 0
            });
            faded.set(id, style);
          }
          cells2.styles[at] = style;
        }
      }
    },
    within: (rect) => penIn(frame, hits, look, overlap(rect, bounds), Infinity)
  };
  return pen;
}
var [BOLD2, UNDERLINE2, RGB2] = [1, 8, 16777215];
var ICONS = { folder: "", layout: "", branch: "", plus: "" };
var ICON_COLUMNS = 3;
var ICON_GAP = " ".repeat(ICON_COLUMNS - 1);
var NOTE_LEAST = 8;
var NAME_LEAST = 20;
function drawRow(pen, rect, row, picked) {
  const { look } = pen;
  const { icon, kind, name, note = [], noteWhole = false, mark: mark2, refused: refused2 = false, fresh = false } = row;
  const bg = picked ? refused2 ? look.wrongGround : fresh ? look.freshPick : look.pick : fresh ? look.fresh : look.ground;
  pen.fill(rect, bg);
  if (picked) pen.put(rect.x, rect.y, [{ text: "▌", tone: refused2 ? "wrong" : "hot" }], { bg });
  const inked = (ink) => refused2 ? ink.map((span) => ({ ...span, tone: picked ? "wrong" : "refused" })) : ink;
  const [x, columns] = [rect.x + 1, rect.columns - 2];
  const kinds = kind && columns - ICON_COLUMNS - widthOf(kind.text) >= NAME_LEAST;
  const left = [
    ...icon ? [...inked([icon]), { text: ICON_GAP }] : [],
    ...kinds ? inked([{ ...kind, bold: false, faded: refused2 || void 0 }]) : [],
    ...inked(name)
  ];
  const markWidth = mark2 ? widthOf(mark2.text) + 1 : 0;
  const room2 = columns - inkWidth(left) - 2 - markWidth;
  const noteWidth = inkWidth(note) <= room2 ? inkWidth(note) : room2 >= NOTE_LEAST && !noteWhole ? room2 : 0;
  pen.put(x, rect.y, left.map((span) => ({ ...span, bold: span.bold ?? picked })), { width: columns - markWidth, bg, picked });
  if (noteWidth > 0) pen.put(x + columns - markWidth - noteWidth, rect.y, inked(note), { width: noteWidth, bg, picked });
  if (mark2) pen.put(x + columns - markWidth + 1, rect.y, [mark2], { bg, picked });
}
function drawGround(pen, rect, lines, why = []) {
  if (!why.some(({ tone }) => tone === "wrong")) return pen.look.ground;
  pen.fill({ x: rect.x - 1, y: rect.y, columns: rect.columns + 2, rows: Math.min(rect.rows, lines) }, pen.look.wrongGround);
  return pen.look.wrongGround;
}
function paneBoxes(node, area) {
  if (!("split" in node)) return [area];
  const share = (whole) => Math.max(1, Math.round((whole - 1) * (node.ratio ?? 0.5)));
  if (node.split === "columns") {
    const width = share(area.width);
    return [
      ...paneBoxes(node.first, { ...area, width }),
      ...paneBoxes(node.second, { ...area, x: area.x + width + 1, width: Math.max(1, area.width - 1 - width) })
    ];
  }
  const height = share(area.height);
  return [
    ...paneBoxes(node.first, { ...area, height }),
    ...paneBoxes(node.second, { ...area, y: area.y + height + 1, height: Math.max(1, area.height - 1 - height) })
  ];
}
var paneCount = (node) => "split" in node ? paneCount(node.first) + paneCount(node.second) : 1;
var plural = (count2, one) => `${count2} ${one}${count2 === 1 ? "" : "s"}`;
var layoutSize = (tabs) => `${plural(tabs.length, "tab")}, ${plural(tabs.reduce((panes, { layout: layout2 }) => panes + paneCount(layout2), 0), "pane")}`;
var tabName = ({ label }, index) => label ? `${index + 1} ${label}` : String(index + 1);
var PICTURE_COLUMNS = 84;
var PANES_LEAST = 4;
var SMALL = { columns: 24, rows: 5, most: 3 };
var panesRows = (columns) => Math.round(Math.min(columns, PICTURE_COLUMNS) * 0.27);
var pictureRows = ({ tabs }, columns) => 1 + panesRows(columns) + (tabs.length > 1 ? 1 + SMALL.rows : 0);
function drawPicture(pen, rect, { tabs, live: live2, title = "", typed = false, prompt }) {
  const { look } = pen;
  const columns = Math.min(rect.columns, PICTURE_COLUMNS);
  const others = tabs.slice(1, 1 + SMALL.most);
  const smaller = others.length > 0 && rect.rows - 1 - (SMALL.rows + 1) >= PANES_LEAST ? SMALL.rows + 1 : 0;
  const rows = Math.min(panesRows(columns), rect.rows - 1 - smaller);
  if (rows < PANES_LEAST || columns < 16) return;
  const edge = look.grey(0.085);
  const pane = look.grey(0.055);
  const panes = (at, layout2) => {
    const boxes = paneBoxes(layout2, { x: 1, y: 1, width: at.columns - 2, height: at.rows * 2 - 2 });
    pen.boxes(at, edge, boxes, pane);
    return boxes;
  };
  pen.fill({ ...rect, columns, rows: 1 }, edge);
  const end = rect.x + columns - 1;
  let x = rect.x + 1;
  tabs.forEach((tab, index) => {
    const first2 = index === 0;
    const name = { text: ` ${tabName(tab, index)} `, tone: first2 ? "text" : "dim", bold: first2 };
    x = pen.put(x, rect.y, [name], { bg: look.grey(first2 ? 0.24 : 0.13), width: end - x }) + 1;
  });
  const room2 = end - x - 1;
  if (title && room2 > 8) {
    const width2 = Math.min(room2, widthOf(title));
    pen.put(end - width2, rect.y, [{ text: title, tone: typed ? "strong" : "dim", bold: typed }], { bg: edge, width: width2 });
  }
  const [first] = tabs;
  const big = { x: rect.x, y: rect.y + 1, columns, rows };
  panes(big, first.layout).forEach((box, index) => {
    const top = Math.ceil(box.y / 2);
    const lines = index > 0 ? [[{ text: "❯", tone: "faint" }]] : [prompt, [{ text: "❯ ", tone: live2 ? "live" : "soft" }, { text: "█", tone: "dim" }]];
    const end2 = Math.min(big.rows - 1, Math.floor((box.y + box.height) / 2));
    lines.slice(0, Math.max(0, end2 - top)).forEach((line, row) => {
      pen.put(big.x + box.x + 1, big.y + top + row, line, { width: box.width - 2, bg: pane });
    });
  });
  if (smaller === 0) return;
  const width = Math.min(SMALL.columns, Math.floor((columns - 2 * (others.length - 1)) / Math.max(2, others.length)));
  others.forEach((tab, index) => {
    const at = { x: rect.x + index * (width + 2), y: big.y + rows + 1, columns: width, rows: SMALL.rows };
    const [first2] = panes(at, tab.layout);
    pen.put(at.x + 2, at.y + 1, [{ text: tabName(tab, index + 1), tone: "dim" }], { bg: pane, width: first2.width - 2 });
  });
}

// src/ui/frame.ts
var MODIFIERS = { alt: "⌥", ctrl: "⌃", shift: "⇧" };
function keyLabel(shortcut) {
  const parts = shortcut.split("+");
  const key2 = parts.pop();
  const name = key2 === "escape" ? "esc" : key2.length === 1 && parts.length > 0 ? key2.toUpperCase() : key2;
  return [...parts.map((part) => MODIFIERS[part] ?? part), name].join(" ");
}
var hintsInk = (hints) => hints.flatMap(({ keys, does }, index) => [{ text: `${index > 0 ? "    " : ""}${keyLabel(keys)} `, tone: "soft" }, { text: does, tone: "dim" }]);
var SCROLL_KEYS = "⇧ ↑ ↓";
function moreInk(above, below, width, keys = SCROLL_KEYS) {
  const more = { text: `${above > 0 ? `↑ ${above} ` : ""}${below > 0 ? `↓ ${below} ` : ""}more`, tone: "dim" };
  const said = [more, { text: `   ${keys}`, tone: "soft" }];
  return inkWidth(said) <= width ? said : [more];
}
var RAIL_COLUMNS = 28;
var RAIL_FROM = 112;
var DETAILS_FROM = 76;
var LIST_ROWS = 3;
var LOOSE_FROM = 10;
var LABEL_COLUMNS = 10;
var FIELD_LEAST = 12;
var SENTENCE_LEAST = 30;
var PATH_COLUMNS = 34;
var DOUBLE_CLICK_MS = 500;
var NOWHERE = { x: 0, y: 0, columns: 0, rows: 0 };
var BRAND = [
  { text: "SE", tone: "soft", bold: true },
  { text: "/", tone: "hot", bold: true },
  { text: "SESSION", tone: "soft", bold: true },
  { text: "/", tone: "hot", bold: true },
  { text: "IST", tone: "soft", bold: true }
];
var CUE_LEAST = 16;
var cue;
function showCue(shown) {
  cue = shown;
}
var inside2 = ({ x, y, columns, rows }, at) => at.x >= x && at.x < x + columns && at.y >= y && at.y < y + rows;
function createFrame2() {
  let hits = [];
  let detailsArea = NOWHERE;
  let lastClick;
  let fieldOffset = 0;
  let detailsOffset = 0;
  let detailsOf;
  function draw(frame, content) {
    hits = [];
    detailsArea = NOWHERE;
    const pen = createPen(frame, hits);
    const { columns, rows } = frame.rect;
    const { rail, bar, body, enter = [], hints } = content;
    pen.fill(frame.rect, pen.look.ground);
    const railed = columns >= RAIL_FROM;
    const side = columns >= 60 ? 3 : 1;
    const x = side + (railed ? RAIL_COLUMNS : 0);
    const width = Math.max(1, columns - x - side);
    const line = (y) => ({ x, y, columns: width });
    const wrapped = (lines) => lines.flatMap((ink) => wrapLine(ink, width));
    const notices = wrapped(content.notices ?? []);
    const remark = wrapped(remarkOf(content));
    const roomy = columns >= DETAILS_FROM;
    const divide = (under2) => divideRows(rows, { top: !railed, notices: notices.length, remark: remark.length, under: under2 });
    let { details: details2 } = content;
    let at = divide(details2 !== void 0 && body !== void 0 && !roomy);
    if (details2 === void 0 && at.noticeRows + at.remarkRows < notices.length + remark.length) {
      details2 = { facts: [] };
      at = divide(true);
    }
    const cut2 = [
      ...bar.note !== void 0 && inkWidth(bar.note) > width ? [bar.note] : [],
      ...at.noticeRows < notices.length ? content.notices : [],
      ...at.remarkRows < remark.length ? remarkOf(content) : []
    ];
    if (railed) drawRail(pen, { x: 0, y: 0, columns: RAIL_COLUMNS, rows }, at.barY, at.noticeY, rail);
    else drawTop(pen, line(at.topY), rail);
    drawBar(frame, pen, line(at.barY), bar, !railed);
    drawText(pen, line(at.noticeY), notices, at.noticeRows);
    drawText(pen, line(at.footerY - at.remarkRows), remark, at.remarkRows);
    drawFooter(pen, line(at.footerY), enter, hints);
    if (details2?.of !== detailsOf) {
      detailsOf = details2?.of;
      detailsOffset = 0;
    }
    const area = { x: x - 1, y: at.bodyY, columns: width + 2, rows: at.bodyRows };
    if (details2 === void 0) return body?.(pen, area);
    if (body === void 0) return drawDetails(pen, { ...line(at.bodyY), rows: at.bodyRows }, details2, cut2, roomy);
    if (roomy && content.details !== void 0) {
      const list2 = Math.max(36, Math.floor(width * 0.42));
      drawDetails(pen, { x: x + list2 + 2, y: at.bodyY, columns: width - list2 - 2, rows: at.bodyRows }, details2, cut2, true);
      return body(pen, { ...area, columns: list2 });
    }
    const between = at.bodyRows >= LOOSE_FROM - 1 ? 1 : 0;
    const wanted = Math.max(details2.facts.length + 3, Math.floor(at.bodyRows / 3));
    const under = Math.max(0, Math.min(wanted, at.bodyRows >> 1, at.bodyRows - LIST_ROWS - between));
    drawDetails(pen, { x, y: at.bodyY + at.bodyRows - under, columns: width, rows: under }, details2, cut2, false);
    body(pen, { ...area, rows: at.bodyRows - under - (under > 0 ? between : 0) });
  }
  function drawBar(frame, pen, at, bar, chosenToo) {
    const { look } = pen;
    const { icon, lead = [], field: field2, note = [] } = bar;
    const end = at.x + at.columns;
    let x = pen.put(at.x, at.y, [{ text: icon === void 0 ? "⚡ " : icon + ICON_GAP, tone: "hot", bold: true }]);
    if (chosenToo && bar.chosen !== void 0) {
      x = 1 + pen.put(x, at.y, [{ text: ` ${bar.chosen} `, bold: true }], { bg: look.grey(0.14), width: end - x });
    }
    pen.put(at.x, at.y + 1, [{ text: "─".repeat(at.columns), tone: "rule" }], { width: at.columns });
    const width = Math.min(inkWidth(note), at.columns);
    const beside2 = end - x - (width > 0 ? width + 2 : 0);
    const over = beside2 < Math.min(FIELD_LEAST, inkWidth(lead)) + (field2 ? FIELD_LEAST : 0);
    pen.put(end - width, at.y + (over ? 1 : 0), note, { width });
    const room2 = over ? end - x : beside2;
    if (field2 === void 0) return void pen.put(x, at.y, lead, { width: room2 });
    const from = pen.put(x, at.y, lead, { width: room2 - FIELD_LEAST });
    drawField(frame, pen, { x: from, y: at.y, columns: Math.max(1, x + room2 - from) }, field2);
  }
  function drawField(frame, pen, at, { text: text2, cursor, ghost = "", rest = [] }) {
    const start = scrollField(text2, cursor, at.columns, fieldOffset);
    fieldOffset = start.hidden;
    if (text2 === "") pen.put(at.x, at.y, [{ text: ghost, tone: "faint" }], { width: at.columns });
    else pen.put(at.x, at.y, [{ text: text2.slice(start.from), bold: true }, ...rest], { width: at.columns, cut: true });
    frame.cursor = { x: at.x + widthOf(text2.slice(0, cursor)) - fieldOffset, y: at.y, shape: "bar" };
  }
  function drawDetails(pen, area, details2, more, pictured) {
    detailsArea = area;
    if (area.rows <= 0) return;
    const few = area.rows < 3;
    let lines = detailLines(details2, more, area.columns);
    const scrolls = lines.length > area.rows;
    if (scrolls && few) lines = detailLines(details2, more, area.columns - 3);
    const shown = scrolls && !few ? area.rows - 1 : area.rows;
    const below = Math.max(0, lines.length - shown);
    detailsOffset = Math.min(detailsOffset, below);
    const bg = drawGround(pen, area, lines.length, details2.why);
    lines.slice(detailsOffset, detailsOffset + shown).forEach((ink, row) => {
      pen.put(area.x, area.y + row, ink, { width: area.columns, bg });
    });
    if (scrolls) {
      const left = below - detailsOffset;
      const last = area.y + area.rows - 1;
      const arrows = `${detailsOffset > 0 ? "↑" : " "}${left > 0 ? "↓" : " "}`;
      if (few) return void pen.put(area.x + area.columns - 2, last, [{ text: arrows, tone: "soft" }], { bg });
      return void pen.put(area.x, last, moreInk(detailsOffset, left, area.columns), { bg });
    }
    if (!pictured || details2.picture === void 0) return;
    const most = Math.max(lines.length, details2.facts.length + 2);
    const above = most + 1 + pictureRows(details2.picture, area.columns) <= area.rows ? most : lines.length;
    const y = area.y + above + 1;
    drawPicture(pen, { x: area.x, y, columns: area.columns, rows: area.y + area.rows - y }, details2.picture);
  }
  function scroll(by) {
    detailsOffset = Math.max(0, detailsOffset + by);
    return true;
  }
  function click(at) {
    const hit = hits.findLast(({ rect }) => inside2(rect, at));
    if (hit === void 0) return false;
    const now = performance.now();
    const again = hit.twice !== void 0 && lastClick?.hit.twice?.of === hit.twice.of && now - lastClick.at < DOUBLE_CLICK_MS;
    lastClick = again ? void 0 : { hit, at: now };
    if (again) hit.twice.press();
    else hit.press();
    return true;
  }
  return {
    draw,
    keys(key2) {
      const { mouse: mouse2 } = key2;
      if (matchesShortcut(key2, "shift+down")) return scroll(1);
      if (matchesShortcut(key2, "shift+up")) return scroll(-1);
      if (mouse2?.action === "press" && mouse2.button === "left") return click(mouse2);
      if (mouse2?.action === "scroll-down" && inside2(detailsArea, mouse2)) return scroll(1);
      if (mouse2?.action === "scroll-up" && inside2(detailsArea, mouse2)) return scroll(-1);
      return false;
    }
  };
}
function divideRows(rows, wanted) {
  const top = wanted.top ? 1 : 0;
  const taken = (gap2) => gap2 + top * (1 + gap2) + 2 + gap2 + (wanted.notices > 0 ? gap2 : 0) + gap2 + 1 + gap2;
  const gap = rows - taken(1) - wanted.notices - wanted.remark >= LOOSE_FROM ? 1 : 0;
  let spare = Math.max(0, rows - taken(gap) - LIST_ROWS);
  const take = (count2) => {
    const given = Math.min(count2, spare);
    spare -= given;
    return given;
  };
  if (wanted.under) take(1);
  let noticeRows = take(Math.min(1, wanted.notices));
  let remarkRows = take(Math.min(1, wanted.remark));
  if (wanted.under) take(2);
  noticeRows += take(wanted.notices - noticeRows);
  remarkRows += take(wanted.remark - remarkRows);
  const barY = gap + top * (1 + gap);
  const noticeY = barY + 2 + gap;
  const bodyY = noticeY + noticeRows + (noticeRows > 0 ? gap : 0);
  const footerY = Math.max(barY + 2, rows - 1 - gap);
  const bodyRows = Math.max(0, footerY - remarkRows - gap - bodyY);
  return { topY: gap, barY, noticeY, noticeRows, bodyY, bodyRows, remarkRows, footerY };
}
var remarkOf = ({ remark }) => remark === void 0 ? [] : [[{ text: remark, tone: "soft" }]];
function drawText(pen, at, lines, rows) {
  lines.slice(0, rows).forEach((ink, row) => {
    const more = row === rows - 1 && rows < lines.length;
    pen.put(at.x, at.y + row, more ? [...ink, { text: " …", tone: "dim" }] : ink, { width: at.columns });
  });
}
function detailLines({ facts, why }, more, columns) {
  const width = Math.max(1, columns);
  const blocks = [
    facts.flatMap((fact) => factLines(fact, width)),
    why ? wrapLine(layPath(why), width) : [],
    more.flatMap((ink) => wrapLine(ink, width))
  ];
  return blocks.filter((block) => block.length > 0).flatMap((block, index) => index > 0 ? [[], ...block] : block);
}
function factLines({ label, ink = [] }, width) {
  const value = ink.length > 0 ? layPath(ink) : [{ text: "—", tone: "faint" }];
  if (width < 3 * LABEL_COLUMNS) return wrapLine([{ text: `${label}  `, tone: "faint" }, ...value], width);
  const name = { text: label.padEnd(LABEL_COLUMNS), tone: "faint" };
  const under = { text: " ".repeat(LABEL_COLUMNS) };
  return wrapLine(value, width - LABEL_COLUMNS).map((line, row) => [row === 0 ? name : under, ...line]);
}
var STEP2 = {
  done: { text: "✓", tone: "soft" },
  now: { text: "●", tone: "hot" },
  next: { text: "○", tone: "faint" }
};
var quietly = (ink) => ink.map((span) => ({ ...span, tone: span.tone ?? "dim" }));
function drawRail(pen, rect, brandY, y, rail) {
  const { look } = pen;
  const ground = look.grey(0.045);
  pen.fill(rect, ground);
  const [x, width] = [rect.x + 2, rect.columns - 4];
  pen.put(x, brandY, BRAND, { bg: ground });
  drawCue(pen, { x, y: brandY + 1, columns: width }, ground);
  const entry2 = (icon, name, right, chosen, press) => (y2) => {
    const bg = chosen ? look.grey(0.14) : ground;
    const row = { x: rect.x + 1, y: y2, columns: rect.columns - 2, rows: 1 };
    pen.fill(row, bg);
    const left = [icon, { text: ICON_GAP }, { text: name, tone: chosen ? "text" : "soft", bold: chosen }];
    pen.put(x, y2, left, { bg, width: width - widthOf(right) - 1 });
    pen.put(x + width - widthOf(right), y2, [{ text: right, tone: chosen ? "soft" : "faint" }], { bg });
    if (press) pen.hit(row, press);
  };
  const sections = rail.map((section) => ({
    heading: (y2) => void pen.put(x, y2, [{ text: section.heading, tone: "title", bold: true }], { bg: ground, width }),
    rows: "entries" in section ? section.entries.map(({ icon, name, count: count2, keys, chosen = false, press }) => entry2(icon, name, keys ? keyLabel(keys) : count2?.toString() ?? "", chosen, press)) : section.steps.flatMap(({ name, value, state, press }) => [
      entry2(STEP2[state], name, "", state === "now", press),
      ...value && value.length > 0 ? [(y2) => {
        pen.put(x + ICON_COLUMNS, y2, quietly(value), { bg: ground, width: width - ICON_COLUMNS });
        if (press) pen.hit({ x: rect.x + 1, y: y2, columns: rect.columns - 2, rows: 1 }, press);
      }] : []
    ])
  }));
  const room2 = rect.rows - y;
  const rowCount = sections.reduce((sum, { rows: rows2 }) => sum + rows2.length, 0);
  const headed = rowCount + sections.length <= room2;
  const spaced2 = rowCount + 2 * sections.length - 1 <= room2;
  const rows = sections.flatMap(({ heading, rows: rows2 }, index) => [...spaced2 && index > 0 ? [void 0] : [], ...headed ? [heading] : [], ...rows2]);
  rows.slice(0, room2).forEach((row, index) => row?.(y + index));
}
function drawTop(pen, at, rail) {
  const ways = rail.flatMap((section) => "entries" in section ? section.entries.filter(({ keys }) => keys !== void 0) : []);
  const steps = rail.flatMap((section) => "steps" in section ? section.steps : []).filter(({ state, implied }) => state !== "next" && !implied);
  const joined2 = (parts, between) => parts.flatMap((part, index) => index > 0 ? [between, ...part] : part);
  const pressed = (ink, press) => press ? ink.map((span) => ({ ...span, press })) : ink;
  const way = ({ keys, name, short = name, press }, named2) => pressed([{ text: keyLabel(keys), tone: "soft" }, ...named2 ? [{ text: ` ${short}`, tone: "dim" }] : []], press);
  const crumb = ({ name, value, state, press }, whole) => state === "now" || !value?.length ? pressed([{ text: name, tone: "soft", bold: true }], press) : pressed(quietly(whole ? value : lastParts(value)), press);
  const named = (all) => joined2(ways.map((entry2) => way(entry2, all)), { text: all ? "   " : "  " });
  const crumbs = (list2, whole) => joined2(list2.map((step2) => crumb(step2, whole)), { text: " › ", tone: "faint" });
  const choices = steps.length === 0 ? [named(true), named(false)] : [crumbs(steps, true), ...steps.map((_, from) => crumbs(steps.slice(from), false))];
  const said = choices.find((ink) => inkWidth(ink) <= at.columns) ?? choices.at(-1);
  const width = Math.min(inkWidth(said), at.columns);
  pen.put(at.x + at.columns - width, at.y, said, { width });
  if (width + inkWidth(BRAND) + 2 > at.columns) return;
  const x = 2 + pen.put(at.x, at.y, BRAND);
  drawCue(pen, { x, y: at.y, columns: at.x + at.columns - width - 2 - x });
}
function drawCue(pen, { x, y, columns }, bg) {
  if (cue === void 0 || columns < CUE_LEAST) return;
  const commit = { text: ` ${cue.commit}`, tone: "faint" };
  const end = pen.put(x, y, [{ text: cue.branch, tone: "faint" }], { bg, width: columns - widthOf(commit.text) });
  pen.put(end, y, [commit], { bg });
}
var lastParts = (ink) => ink.map((span) => span.path ? { ...span, text: span.text.replace(/^.*\/(?=.)/, "") } : span);
function drawFooter(pen, at, enter, hints) {
  const whole = enter.length > 0 ? [{ text: `↵${ICON_GAP}`, tone: "hot", bold: true }, ...enter] : [];
  const path = inkWidth(whole.filter((span) => span.path));
  const sentence2 = layPath(whole, inkWidth(whole) - Math.max(0, path - PATH_COLUMNS));
  const wanted = inkWidth(sentence2);
  let shown = [...hints];
  while (shown.length > 0) {
    const left = at.columns - inkWidth(hintsInk(shown)) - 3;
    if (wanted <= left || shown.length === 1 && (wanted === 0 || left >= SENTENCE_LEAST)) break;
    const least = Math.min(...shown.map(({ keep }) => keep));
    shown = shown.filter(({ keep }) => keep !== least);
  }
  const right = hintsInk(shown);
  const width = Math.min(inkWidth(right), at.columns);
  pen.put(at.x + at.columns - width, at.y, right, { width });
  pen.put(at.x, at.y, sentence2, { width: at.columns - width - (width > 0 ? 2 : 0) });
}

// src/ui/sheet.ts
var isSheet = (screen) => screen.drawOver !== void 0;
var [DIMMED, SHADED] = [0.62, 0.35];
var [COLUMNS, COLUMNS_MOST] = [64, 100];
var LOOSE_FROM2 = { columns: 60, rows: 16 };
var [WIDE_PAD, NARROW_PAD] = [[3, 3], [2, 1]];
var BUTTON_GAP = 2;
var widest = (texts) => texts.reduce((most, text2) => Math.max(most, widthOf(text2)), 0);
function labelInk({ label, keys = [], shown = keys }, chosen) {
  const [first, second] = chosen ? ["onHot", "onHot"] : ["text", "soft"];
  if (shown.length === 0) return [{ text: label, tone: second, bold: chosen }];
  return [{ text: `${shown.map(keyLabel).join(" ")} `.replaceAll(" ", " "), tone: first, bold: chosen }, { text: label, tone: second }];
}
function createSheet(options) {
  const { lines, buttons, scrollKeys = "↑ ↓" } = options;
  const legend = hintsInk(options.legend ?? []);
  const [firstLine = "", ...otherLines] = lines;
  const widths = { others: widest(otherLines), word: widest(lines.flatMap((text2) => text2.split(" "))) };
  const empty = createFrame2();
  let done = (_result) => {
  };
  let redraw = () => {
  };
  let hits = [];
  let offset = 0;
  let page = 1;
  let hidden = 0;
  const isChosen = (button) => button === buttons[options.enter?.() ?? -1];
  function scroll(by) {
    offset = Math.max(0, Math.min(hidden, offset + by));
    return true;
  }
  function keys(key2) {
    if (options.onKey?.(key2, hidden > 0, done)) return true;
    const { mouse: mouse2 } = key2;
    if (mouse2?.action === "press" && mouse2.button === "left") hits.findLast(({ rect }) => inside2(rect, mouse2))?.press();
    const is = (name) => matchesShortcut(key2, name);
    if (mouse2?.action === "scroll-up" || is("up") || is("shift+up")) return scroll(-1);
    if (mouse2?.action === "scroll-down" || is("down") || is("shift+down")) return scroll(1);
    if (key2.name === "pageup") return scroll(-page);
    if (key2.name === "pagedown") return scroll(page);
    const pressed = key2.name === "enter" ? buttons[options.enter?.() ?? -1] : buttons.find((button) => button.keys?.some(is));
    if (pressed) done(pressed.result);
    return pressed !== void 0 || !is("ctrl+c");
  }
  function drawOver(frame, under) {
    redraw = frame.redraw;
    if (under) under.view(frame);
    else empty.draw(frame, { rail: [], bar: {}, hints: [] });
    frame.cursor = null;
    hits = [];
    const pen = createPen(frame, hits);
    pen.fade(frame.rect, pen.look.ground, DIMMED);
    drawSheet(pen, frame.rect);
  }
  function drawSheet(pen, screen) {
    const { look } = pen;
    const bg = look.grey(0.11);
    const wide2 = screen.columns >= LOOSE_FROM2.columns;
    const loose = screen.rows >= LOOSE_FROM2.rows;
    const side = wide2 ? 3 : 1;
    const heading = headingInk();
    const line = Math.max(inkWidth(heading), widths.others);
    const wanted = Math.max(COLUMNS, Math.min(COLUMNS_MOST, line + 2 * side), widths.word + 2 * side);
    const columns = Math.min(screen.columns - (wide2 ? 6 : 0), wanted);
    const width = Math.max(1, columns - 2 * side);
    const text2 = textLines(heading, width, loose);
    const pad = wide2 ? WIDE_PAD : NARROW_PAD;
    const placed = placeButtons(width, pad);
    const buttonRows = Math.max(...placed.map(({ y: y2, label }) => y2 + label.length));
    const legendRows = loose && legend.length > 0 && inkWidth(legend) <= width ? 2 : 0;
    const [edge, gap] = loose ? [1, 2] : [0, 1];
    const room2 = Math.max(1, screen.rows - 4 * edge - gap - buttonRows - legendRows);
    const scrolls = text2.length > room2;
    page = scrolls ? Math.max(1, room2 - 1) : text2.length;
    hidden = text2.length - page;
    offset = Math.min(offset, hidden);
    const rows = 2 * edge + page + (scrolls ? 1 : 0) + gap + buttonRows + legendRows;
    const x = screen.x + (screen.columns - columns >> 1);
    const top = screen.y + Math.max(0, Math.floor((screen.rows - rows) * 0.4));
    pen.fade({ x: x + columns, y: top + 1, columns: 2, rows: rows - 1 }, look.shadow, SHADED);
    pen.fade({ x: x + 2, y: top + rows, columns, rows: 1 }, look.shadow, SHADED);
    pen.fill({ x, y: top, columns, rows }, bg);
    let y = top + edge;
    const put = (ink) => pen.put(x + side, y++, ink, { bg, width });
    text2.slice(offset, offset + page).forEach(put);
    if (scrolls) {
      const mark2 = offset > 0 && options.markStays ? markInk() : [];
      put([...mark2, ...moreInk(offset, hidden - offset, width - inkWidth(mark2), scrollKeys)]);
    }
    y += gap;
    for (const button of placed) drawButton(pen, { ...button, x: x + side + button.x, y: y + button.y }, pad);
    y += buttonRows;
    if (legendRows > 0) {
      y++;
      put(legend);
    }
  }
  function markInk() {
    const mark2 = options.mark?.();
    return mark2 ? [mark2, { text: "  " }] : [];
  }
  const headingInk = () => [...markInk(), { text: firstLine, tone: "strong" }];
  function textLines(heading, width, loose) {
    const bold = inkWidth(heading) <= width;
    return [
      ...wrapLine(heading.map((span) => ({ ...span, bold })), width),
      ...loose && otherLines.length > 0 && otherLines[0] !== "" ? [[]] : [],
      ...otherLines.flatMap((text2) => wrapLine(layPath([/^~?\//.test(text2) ? { text: text2, path: true } : { text: text2, tone: "soft" }]), width))
    ];
  }
  function placeButtons(width, [before2, after2]) {
    let [x, y, below] = [0, 0, 0];
    return buttons.map((button) => {
      const label = wrapLine(labelInk(button, isChosen(button)), Math.max(1, width - before2 - after2));
      const columns = before2 + Math.max(...label.map(inkWidth)) + after2;
      if (x > 0 && x + columns > width) [x, y] = [0, below];
      const placed = { button, x, y, columns, label };
      x += columns + BUTTON_GAP;
      below = y + label.length;
      return placed;
    });
  }
  function drawButton(pen, { button, x, y, columns, label }, [before2]) {
    const { look } = pen;
    const chosen = isChosen(button);
    const bg = chosen ? look.hot : look.grey(0.2);
    const rect = { x, y, columns, rows: label.length };
    pen.fill(rect, bg);
    label.forEach((ink, row) => pen.put(x + before2, y + row, ink, { bg }));
    if (chosen) pen.put(x + before2 - 2, y, [{ text: "↵", tone: "onHot", bold: true }], { bg });
    pen.hit(rect, () => done(button.result));
  }
  return {
    ignoresTypeAhead: options.ignoresTypeAhead,
    open(resolve5) {
      done = resolve5;
    },
    keys,
    view: (frame) => drawOver(frame),
    drawOver,
    redraw: () => redraw()
  };
}

// src/ui/message.ts
function plainText(text2) {
  return text2.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, "");
}
function messageText(lines) {
  return lines.filter((line) => line !== void 0 && line.trim() !== "").flatMap((line) => plainText(line).replace(/\n+$/, "").split("\n"));
}
function createMessage(lines, actions, opts = {}) {
  const buttons = opts.explains ? [{ label: "back", keys: ["escape", "b"], result: "back" }, { label: "cancel", shown: ["ctrl+c"], result: "dismiss" }] : [...actions.map((action) => ACTIONS[action]), { label: "dismiss", keys: ["escape", "ctrl+c"], shown: ["escape"], result: "dismiss" }];
  const back = buttons.findIndex(({ result }) => result === "back");
  return createSheet({
    lines: messageText(lines),
    // A warning can be about something that worked, so only what can be tried again or left has certainly failed.
    mark: () => ({ text: actions.length > 0 ? "✕" : "!", tone: "wrong", bold: true }),
    buttons,
    enter: () => back >= 0 ? back : buttons.length - 1,
    ignoresTypeAhead: true
  });
}
var ACTIONS = {
  back: { label: "back", keys: ["b"], result: "back" },
  retry: { label: "retry", keys: ["r"], result: "retry" }
};

// src/ui/confirm.ts
var FORWARD = ["right", "down", "tab", "ctrl+n"];
var BACKWARD = ["left", "up", "shift+tab", "ctrl+p"];
var TO_END = ["pagedown", "scroll-down"];
var TO_START = ["pageup", "scroll-up"];
function createConfirm(question, choices) {
  let highlighted = 0;
  return createSheet({
    lines: messageText(typeof question === "string" ? [question] : question),
    buttons: choices.map(({ value, label }) => ({ label, result: value })),
    enter: () => highlighted,
    legend: [{ keys: "← →", does: "choose" }, { keys: "escape", does: "back" }, { keys: "ctrl+c", does: "cancel" }],
    scrollKeys: SCROLL_KEYS,
    onKey(key2, scrolls, done) {
      const pressed = (name) => matchesShortcut(key2, name);
      const last = choices.length - 1;
      const far = scrolls ? "" : key2.mouse?.action ?? key2.name;
      if (pressed("escape")) done(void 0);
      else if (FORWARD.some(pressed)) highlighted = highlighted === last ? 0 : highlighted + 1;
      else if (BACKWARD.some(pressed)) highlighted = highlighted === 0 ? last : highlighted - 1;
      else if (TO_END.includes(far)) highlighted = Math.min(last, highlighted + 1);
      else if (TO_START.includes(far)) highlighted = Math.max(0, highlighted - 1);
      else return false;
      return true;
    }
  });
}

// src/worktrees/discover.ts
import { isUtf8 } from "node:buffer";
import { accessSync as accessSync2, constants as constants5, lstatSync as lstatSync4, readFileSync as readFileSync2, readlinkSync as readlinkSync3, statSync as statSync4 } from "node:fs";
import { basename as basename4, dirname as dirname5, isAbsolute as isAbsolute4, join as join8 } from "node:path";
var ON_BRANCH = "branch ";
var LOCAL_TIMEOUT_MS = 1e4;
var CONCURRENT_CHECKS = 8;
var HEADS = "refs/heads/";
var GitRefused = class extends Error {
  detail;
  constructor(stderr = "") {
    super(stderr);
    this.detail = stderr.split("\n").find((line) => line.trim()) ?? "";
  }
};
var Malformed = class extends Error {
};
function canonicalPath(path) {
  const pending = path.split("/").reverse();
  let resolved = "";
  let links = 0;
  while (pending.length > 0) {
    const part = pending.pop();
    if (part === "" || part === ".") continue;
    if (part === "..") {
      resolved = resolved.slice(0, Math.max(0, resolved.lastIndexOf("/")));
      continue;
    }
    const next2 = `${resolved}/${part}`;
    let link;
    try {
      link = readlinkSync3(next2);
    } catch {
      resolved = next2;
      continue;
    }
    if (++links > 40) return [next2, ...pending.reverse()].join("/");
    if (link.startsWith("/")) resolved = "";
    pending.push(...link.split("/").reverse());
  }
  return resolved || "/";
}
function lexists(path) {
  try {
    lstatSync4(path);
    return true;
  } catch {
    return false;
  }
}
function isDirectory3(path) {
  try {
    return statSync4(path).isDirectory();
  } catch {
    return false;
  }
}
function accessible(path) {
  try {
    accessSync2(path, constants5.R_OK | constants5.X_OK);
    return true;
  } catch {
    return false;
  }
}
function existingDirectory2(path) {
  if (!isDirectory3(path)) throw new Refusal(`Directory not found: ${path}`);
  if (!accessible(path)) throw new Refusal(`Directory not accessible: ${path}`);
  return canonicalPath(path);
}
function unchangedDirectory2(source) {
  if (existingDirectory2(source) !== source) throw new Refusal(`Selected directory changed: ${source}`);
}
function directoryIdentity(path) {
  try {
    const info = statSync4(path, { bigint: true });
    return `${info.dev}:${info.ino}:${process.platform === "darwin" ? info.birthtimeNs : ""}`;
  } catch (error) {
    throw new Refusal(`Directory not accessible: ${path} (${error.message})`);
  }
}
function isWithin2(path, parent) {
  return path === parent || path.startsWith(parent.endsWith("/") ? parent : parent + "/");
}
function ancestry(path) {
  const parents = [path];
  while (parents.at(-1) !== dirname5(parents.at(-1))) parents.push(dirname5(parents.at(-1)));
  return parents;
}
function isMount(path) {
  try {
    const here = lstatSync4(path);
    const parent = lstatSync4(dirname5(path));
    return here.dev !== parent.dev || here.ino === parent.ino;
  } catch {
    return false;
  }
}
async function query(args, signal) {
  const result = await git(args, { timeoutMs: LOCAL_TIMEOUT_MS, signal });
  if (result.aborted) throw signal?.reason;
  if (result.spawnError !== void 0) throw new Refusal(result.spawnError);
  if (result.timedOut) throw new Refusal(`Git timed out after ${LOCAL_TIMEOUT_MS / 1e3} seconds.`);
  if (result.code !== 0) throw new GitRefused(result.stderr);
  return result.stdoutBytes;
}
function onePath(raw) {
  const text2 = raw.toString("utf8");
  if (!text2.endsWith("\n") || !text2.startsWith("/")) throw new GitRefused();
  return canonicalPath(text2.slice(0, -1));
}
function because(message2, error) {
  return new Refusal(message2 + (error.detail ? ": " + display(error.detail) : "."));
}
async function bareCommonDir(source, signal) {
  unchangedDirectory2(source);
  const dotGit = join8(source, ".git");
  let gitDir;
  if (lexists(dotGit)) {
    gitDir = dotGit;
  } else if (lexists(join8(source, "HEAD"))) {
    try {
      await query(["rev-parse", "--resolve-git-dir", source], signal);
    } catch (error) {
      if (error instanceof GitRefused) return null;
      throw error;
    }
    gitDir = source;
  } else {
    return null;
  }
  try {
    const raw = await query([
      "--git-dir=" + gitDir,
      "rev-parse",
      "--is-bare-repository",
      "--path-format=absolute",
      "--git-common-dir"
    ], signal);
    const end = raw.indexOf("\n");
    const bare = raw.toString("utf8", 0, Math.max(end, 0));
    if (bare === "false") return null;
    const common = onePath(raw.subarray(end + 1));
    const resolved = onePath(await query(["--git-dir=" + gitDir, "rev-parse", "--absolute-git-dir"], signal));
    if (bare !== "true") {
      throw new Refusal(`Couldn't classify the Git repository ${source}: unexpected Git output.`);
    }
    return resolved === common ? common : null;
  } catch (error) {
    if (error instanceof GitRefused) throw because(`Couldn't classify the Git repository ${source}`, error);
    throw error;
  }
}
async function worktreeSource(source, signal) {
  const bare = await bareCommonDir(source, signal);
  if (bare !== null) return { source, common: bare, relative: "." };
  if (!ancestry(source).some((parent) => lexists(join8(parent, ".git")))) return null;
  try {
    const admin = onePath(await query(["-C", source, "rev-parse", "--absolute-git-dir"], signal));
    const common = onePath(await query(["-C", source, "rev-parse", "--path-format=absolute", "--git-common-dir"], signal));
    if (dirname5(admin) !== join8(common, "worktrees")) return null;
    const bareAnswer = await query(["--git-dir=" + common, "rev-parse", "--is-bare-repository"], signal);
    if (bareAnswer.toString("utf8") !== "true\n") return null;
    const owner = onePath(await query(["-C", source, "rev-parse", "--show-toplevel"], signal));
    if (owner !== registeredPath(admin)) return null;
    const prefix = (await query(["-C", source, "rev-parse", "--show-prefix"], signal)).toString("utf8");
    return { source, common, selectedCheckout: owner, relative: prefix.slice(0, -1).replace(/\/+$/, "") || "." };
  } catch (error) {
    if (error instanceof GitRefused) throw because(`Couldn't identify the checkout of ${source}`, error);
    throw error;
  }
}
async function checkoutContainer(context, signal) {
  const container = context.selectedCheckout ? context.common : context.source;
  const parent = dirname5(context.common);
  if (container === context.common && lexists(join8(parent, ".git")) && await bareCommonDir(parent, signal) === context.common) return parent;
  return container;
}
var FLAGS = /* @__PURE__ */ new Set(["bare", "detached", "locked"]);
var VALUED2 = /* @__PURE__ */ new Set(["worktree", "HEAD", "branch", "locked", "prunable"]);
function parseRecords(raw) {
  if (raw.length < 2 || raw[raw.length - 1] !== 0 || raw[raw.length - 2] !== 0) throw new Malformed("unterminated");
  const records = [];
  let record;
  for (let start = 0; start < raw.length; ) {
    const end = raw.indexOf(0, start);
    const bytes = raw.subarray(start, end);
    start = end + 1;
    if (bytes.length === 0) {
      if (!record) throw new Malformed("empty record");
      records.push(record);
      record = void 0;
      continue;
    }
    const field2 = bytes.toString("utf8");
    const space = field2.indexOf(" ");
    const label = space < 0 ? field2 : field2.slice(0, space);
    const value = space < 0 ? "" : field2.slice(space + 1);
    if (!record) {
      if (label !== "worktree" || !isAbsolute4(value)) throw new Malformed("record without an absolute worktree path");
      record = /* @__PURE__ */ new Map();
      if (!isUtf8(bytes)) record.undecodable = true;
    } else if (record.has(label) || !(space < 0 ? FLAGS.has(label) : VALUED2.has(label) && value)) {
      throw new Malformed(`unexpected attribute '${display(label)}'`);
    }
    record.set(label, value);
  }
  if (record) throw new Malformed("unterminated");
  for (const linked of records.slice(1)) {
    if (linked.has("bare") || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(linked.get("HEAD") ?? "") || linked.has("branch") && linked.has("detached")) throw new Malformed("inconsistent checkout record");
  }
  return records;
}
function recordPath(record) {
  return canonicalPath(record.get("worktree"));
}
async function linkedRecords(common, signal) {
  let records;
  try {
    records = parseRecords(await query(["--git-dir=" + common, "worktree", "list", "--porcelain", "-z"], signal));
  } catch (error) {
    if (error instanceof GitRefused) throw because(`Couldn't list the worktrees of ${common}`, error);
    if (error instanceof Malformed) {
      throw new Refusal(`Git returned an unexpected worktree listing for ${common} (${error.message}).`);
    }
    throw error;
  }
  const main2 = records.shift();
  if (!main2?.has("bare") || recordPath(main2) !== common.replace(/\/\.git$/, "")) {
    throw new Refusal(`Git returned an unexpected worktree listing for ${common} (no bare repository record).`);
  }
  return records;
}
function branchName(record) {
  const ref = record.get("branch");
  return ref?.startsWith(HEADS) ? ref.slice(HEADS.length) : void 0;
}
function isUnborn(record) {
  return /^0+$/.test(record.get("HEAD"));
}
function recordState(record) {
  const ref = record.get("branch");
  const lock = record.get("locked");
  const head = ref !== void 0 ? ON_BRANCH + (branchName(record) ?? ref) : record.has("detached") ? "detached" : "HEAD unknown";
  const notes = (ref !== void 0 && isUnborn(record) ? ", unborn" : "") + (lock === void 0 ? "" : ", locked" + (lock && `: ${lock}`));
  return { state: display(head + notes), notes: display(notes) };
}
function registeredPath(admin) {
  let target;
  try {
    target = readFileSync2(join8(admin, "gitdir"), "utf8").replace(/\n$/, "");
  } catch {
    return null;
  }
  const slash = target.lastIndexOf("/");
  if (target.slice(slash + 1) !== ".git") return null;
  const directory = target.slice(0, slash + 1);
  return canonicalPath(directory.startsWith("/") ? directory : `${admin}/${directory}`);
}
async function checkoutReason(record, common, path, duplicate, signal) {
  const prunable = record.get("prunable");
  if (prunable !== void 0) return display("Stale: " + prunable);
  if (record.undecodable) return "Its path is not valid UTF-8.";
  if (!isDirectory3(path)) {
    return "Missing" + (record.has("locked") ? " (locked; it may be on unavailable media)." : ".");
  }
  if (!accessible(path)) return "Not accessible.";
  let admin;
  try {
    admin = onePath(await query(["rev-parse", "--resolve-git-dir", join8(path, ".git")], signal));
    if (dirname5(admin) !== join8(common, "worktrees") || onePath(await query([
      "--git-dir=" + admin,
      "rev-parse",
      "--path-format=absolute",
      "--git-common-dir"
    ], signal)) !== common) {
      return "Not linked to this repository.";
    }
  } catch (error) {
    if (error instanceof GitRefused) return "Not linked to this repository.";
    throw error;
  }
  if (registeredPath(admin) !== path) return "Its registry entry points elsewhere.";
  if (!record.has("branch") && !record.has("detached")) return "Git can't resolve its HEAD.";
  if (duplicate) {
    let ref;
    try {
      ref = (await query(["--git-dir=" + admin, "symbolic-ref", "-q", "HEAD"], signal)).toString("utf8").replace(/\n$/, "");
    } catch (error) {
      if (!(error instanceof GitRefused)) throw error;
    }
    if (ref !== record.get("branch")) return "Another registered checkout occupies this path.";
  }
  return void 0;
}
async function mapInOrder(items, check2) {
  const results = new Array(items.length);
  let next2 = 0;
  const worker = async () => {
    while (next2 < items.length) {
      const index = next2++;
      results[index] = await check2(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENT_CHECKS, items.length) }, worker));
  return results;
}
async function checkoutsOf(records, common, signal) {
  const listed = records.map((record) => ({ record, path: recordPath(record) }));
  const counts = /* @__PURE__ */ new Map();
  for (const { path } of listed) counts.set(path, (counts.get(path) ?? 0) + 1);
  return mapInOrder(listed, async ({ record, path }) => {
    const reason = await checkoutReason(record, common, path, counts.get(path) > 1, signal);
    const checkout2 = { path, ...recordState(record), usable: reason === void 0 };
    const branch = branchName(record);
    if (branch !== void 0) checkout2.branch = branch;
    if (!isUnborn(record)) checkout2.head = record.get("HEAD");
    if (reason !== void 0) checkout2.reason = reason;
    return checkout2;
  });
}
async function registeredCheckouts(common, signal) {
  return checkoutsOf(await linkedRecords(common, signal), common, signal);
}
function destination(checkout2, relative, selected = false) {
  const at = (target, rest) => ({ path: checkout2.path, checkout: checkout2, relative, target, selected, usable: "identity" in rest, ...rest });
  const wanted = join8(checkout2.path, relative);
  if (checkout2.reason !== void 0) return at(wanted, { reason: checkout2.reason });
  try {
    const target = existingDirectory2(wanted);
    if (!isWithin2(target, checkout2.path)) return at(target, { reason: `Directory points outside the checkout: ${relative}` });
    return at(target, { identity: directoryIdentity(target) });
  } catch (error) {
    if (error instanceof Refusal) return at(wanted, { reason: error.message });
    throw error;
  }
}
function destinationSnapshot(dest, opts = {}) {
  if (dest.identity === void 0) throw new Error(`Unavailable destination has no snapshot: ${dest.path}`);
  const snapshot = { path: dest.path, target: dest.target, identity: dest.identity };
  if (opts.bindBranch && dest.checkout.branch !== void 0) snapshot.branch = dest.checkout.branch;
  return snapshot;
}
var emptySources = /* @__PURE__ */ new WeakMap();
function emptySourceIdentity(listing) {
  const identity = emptySources.get(listing);
  if (identity === void 0) throw new Error("Not an empty listing from discover()");
  return identity;
}
async function discover(source, signal) {
  unchangedDirectory2(source);
  const identity = directoryIdentity(source);
  const context = await worktreeSource(source, signal);
  if (context === null) return null;
  const destinations = /* @__PURE__ */ new Map();
  for (const checkout2 of await registeredCheckouts(context.common, signal)) {
    if (destinations.get(checkout2.path)?.usable ?? false) continue;
    destinations.set(checkout2.path, destination(checkout2, context.relative, checkout2.path === context.selectedCheckout));
  }
  if (context.selectedCheckout !== void 0 && !destinations.has(context.selectedCheckout)) {
    throw new Refusal(`Checkout no longer registered: ${context.selectedCheckout}`);
  }
  const listing = [...destinations.values()];
  if (listing.length === 0) emptySources.set(listing, identity);
  return listing;
}
function readSnapshot(value) {
  if (value === void 0) return void 0;
  const { path, target, identity, branch } = value ?? {};
  if (typeof path !== "string" || typeof target !== "string" || typeof identity !== "string" || branch !== void 0 && typeof branch !== "string") {
    throw new Refusal("Couldn't verify the selected worktree: its saved destination is invalid.");
  }
  return { path, target, identity, ...branch === void 0 ? {} : { branch } };
}
async function revalidateCheckout(source, path, expectedBranch, snapshot, signal) {
  const bound = readSnapshot(snapshot);
  const branch = expectedBranch || bound?.branch;
  const context = await worktreeSource(source, signal);
  const records = context === null ? [] : (await linkedRecords(context.common, signal)).filter((record) => recordPath(record) === path);
  if (context === null || records.length === 0) throw new Refusal(`Checkout no longer registered: ${path}`);
  const checkouts = await checkoutsOf(records, context.common, signal);
  const usable = checkouts.filter((checkout2) => checkout2.usable);
  if (usable.length === 0) throw new Refusal(`Checkout unavailable: ${path}: ${checkouts[0].reason}`);
  const chosen = branch ? usable.find((checkout2) => checkout2.branch === branch) : usable[0];
  if (!chosen) throw new Refusal(`Checkout is no longer on the selected branch ${branch}: ${path}`);
  const dest = destination(chosen, context.relative, path === context.selectedCheckout);
  if (dest.reason !== void 0) throw new Refusal(dest.reason);
  if (bound && (bound.target !== dest.target || bound.identity !== dest.identity)) {
    throw new Refusal(`Selected directory was replaced: ${bound.target}`);
  }
  return dest;
}
async function revalidateEmptySource(source, identity, signal) {
  if ((await discover(source, signal))?.length !== 0) {
    throw new Refusal(`The source is no longer a bare repository with no checkouts: ${source}`);
  }
  if (directoryIdentity(source) !== identity) throw new Refusal(`Selected directory was replaced: ${source}`);
}
async function describe(source, sessionRoot, signal, show = display) {
  if (source === sessionRoot) return null;
  let destinations;
  try {
    destinations = await discover(source, signal);
  } catch (error) {
    if (error instanceof Refusal) return null;
    throw error;
  }
  const match = destinations?.find((dest) => dest.target === sessionRoot);
  if (!match) return null;
  const status = match.reason === void 0 ? match.checkout.state : "Unavailable: " + match.reason;
  return display(`${basename4(match.path)} · ${status} · of ${show(source)}`);
}
var NO_CHECKOUTS = "no checkout worktrees; choose first worktree or open directly";
var CHOSEN_AFTER = "chosen after Enter";
var UNAVAILABLE2 = "Unavailable: ";
function enterMeans(preview3) {
  if (preview3.startsWith(UNAVAILABLE2)) return "refused";
  return preview3 === NO_CHECKOUTS || preview3.startsWith(CHOSEN_AFTER) ? "choice" : void 0;
}
async function preview(source, sessionRoot, signal, show = display) {
  if (sessionRoot !== void 0) return await describe(source, sessionRoot, signal, show) ?? "—";
  let destinations;
  try {
    destinations = await discover(source, signal);
  } catch (error) {
    if (error instanceof Refusal) return UNAVAILABLE2 + display(error.message);
    throw error;
  }
  if (destinations === null) return "—";
  if (destinations.length === 0) return NO_CHECKOUTS;
  const usable = destinations.filter((dest) => dest.usable).length;
  return `${CHOSEN_AFTER} · ${usable} of ${destinations.length} usable`;
}
var HomeWorktreeSources = class {
  #contexts = /* @__PURE__ */ new Map();
  async includes(source) {
    const probe = homeProbe(source);
    let context = this.#contexts.get(probe);
    if (!context) this.#contexts.set(probe, context = homeContext(probe));
    const found = await context;
    return found !== null && (source === probe || found.selectedCheckout !== void 0);
  }
};
function homeProbe(source) {
  for (const parent of ancestry(source)) {
    if (lexists(join8(parent, ".git"))) return parent;
    if (lexists(join8(parent, "HEAD")) || isMount(parent)) break;
  }
  return source;
}
async function homeContext(probe) {
  const marker = join8(probe, ".git");
  if (statSync4(marker, { throwIfNoEntry: false })?.isFile()) {
    try {
      return await homeLinkContext(probe, marker);
    } catch (error) {
      if (!(error instanceof Malformed || error instanceof GitRefused || error.code)) throw error;
    }
  }
  const context = await worktreeSource(probe);
  if (context !== null) {
    const records = await linkedRecords(context.common);
    const { selectedCheckout } = context;
    if (selectedCheckout !== void 0 && !records.some((record) => recordPath(record) === selectedCheckout)) {
      throw new Refusal(`Checkout no longer registered: ${selectedCheckout}`);
    }
  }
  return context;
}
async function homeLinkContext(probe, marker) {
  const link = readFileSync2(marker, "utf8");
  if (!link.startsWith("gitdir: ") || link.length > 8192 || link.includes("\0")) throw new Malformed("unrecognized gitfile");
  const location = link.slice(8).replace(/[\r\n]+$/, "");
  const admin = canonicalPath(location.startsWith("/") ? location : `${probe}/${location}`);
  const records = parseRecords(await query(["-C", probe, "worktree", "list", "--porcelain", "-z"]));
  if (!records[0]) throw new Malformed("empty listing");
  if (!records[0].has("bare")) return null;
  const main2 = recordPath(records[0]);
  if (main2 === admin.replace(/\/\.git$/, "")) return { source: probe, common: admin, relative: "." };
  const common = dirname5(dirname5(admin));
  if (dirname5(admin) === join8(common, "worktrees") && main2 === common.replace(/\/\.git$/, "") && registeredPath(admin) === probe && records.slice(1).some((record) => recordPath(record) === probe)) {
    return { source: probe, common, selectedCheckout: probe, relative: "." };
  }
  throw new Malformed("gitfile does not match its registration");
}

// src/ui/list.ts
var TITLE = "SE/SESSION/IST";
var editing = createTextEditing();
var BUSY_NOTE_MS = 300;
function createList(options) {
  const rowKey = options.rowKey ?? String;
  const hasField = options.frame.field !== false;
  const pane = createFrame2();
  const framed = createRows();
  let done;
  let query2 = options.query ?? "";
  let cursor = query2.length;
  let rows;
  let highlighted = options.highlight;
  let index = 0;
  let busy = false;
  let busyNote = false;
  let busyTimer;
  let held;
  let redraw = () => {
  };
  let page = 1;
  let clicked = false;
  function current() {
    if (rows === void 0) {
      rows = options.rows?.(query2) ?? [];
      const at = highlighted === void 0 ? -1 : rows.findIndex((row) => rowKey(row) === highlighted);
      select(at >= 0 ? at : options.start?.(rows, query2) ?? 0);
    }
    return rows;
  }
  function select(at) {
    index = at;
    const row = rows?.[at];
    highlighted = row === void 0 ? void 0 : rowKey(row);
    clicked = false;
  }
  function move(by, wraps = true) {
    const count2 = current().length;
    if (count2 === 0) return;
    select(wraps ? (index + by + count2) % count2 : Math.max(0, Math.min(count2 - 1, index + by)));
  }
  function setText(next2, at) {
    cursor = at;
    if (next2 === query2) return;
    query2 = next2;
    rows = void 0;
    highlighted = void 0;
  }
  function end(key2) {
    const row = current()[index];
    if (busy && key2 !== "escape") held = { key: key2, on: highlighted };
    else finish(key2, row);
  }
  function finish(key2, row) {
    if (key2 === "enter" && row === void 0 && !options.enterWithoutRow) return;
    done?.({ key: key2, query: query2, ...row !== void 0 && { row } });
  }
  const shortcutOf = (key2) => options.shortcuts?.find((name) => matchesShortcut(key2, name));
  function keys(key2) {
    if (matchesShortcut(key2, "ctrl+c")) return false;
    if (held !== void 0 && !matchesShortcut(key2, "escape")) return true;
    if (pane.keys(key2)) return true;
    if (key2.mouse?.action === "scroll-down") return move(1, false), true;
    if (key2.mouse?.action === "scroll-up") return move(-1, false), true;
    if (key2.mouse) return false;
    if (options.onKey?.(key2)) return true;
    const shortcut = shortcutOf(key2);
    if (shortcut !== void 0) return end(shortcut), true;
    if (key2.name === "enter") return end("enter"), true;
    if (matchesShortcut(key2, "down") || matchesShortcut(key2, "ctrl+n")) return move(1), true;
    if (matchesShortcut(key2, "up") || matchesShortcut(key2, "ctrl+p")) return move(-1), true;
    if (key2.name === "pagedown") return move(Math.max(1, page - 1), false), true;
    if (key2.name === "pageup") return move(-Math.max(1, page - 1), false), true;
    if (!hasField) return false;
    const edited = editing.edit({ value: query2, cursor }, key2);
    if (edited === null) return false;
    setText(edited.value, edited.cursor);
    return true;
  }
  function view(frame) {
    redraw = frame.redraw;
    const all = current();
    const around = options.frame.around({ row: all[index], rows: all, query: query2, busy, press: end });
    const { details: details2 } = around;
    const says = options.rows && all.length === 0 && !busy ? options.empty?.() ?? "No matches" : void 0;
    pane.draw(frame, {
      ...around,
      bar: {
        chosen: around.chosen,
        lead: around.lead,
        note: busyNote ? [{ text: "Loading…", tone: "dim" }] : around.note,
        field: hasField ? { text: query2, cursor, ghost: options.ghost?.(), rest: around.rest } : void 0
      },
      body: options.rows && says === void 0 ? drawBody : void 0,
      details: says === void 0 ? details2 && { of: highlighted, ...details2 } : { facts: [], ...details2, why: [{ text: says, tone: "dim" }] }
    });
  }
  function drawBody(pen, area) {
    page = area.rows;
    const { row: inkOf = (row) => ({ name: [{ text: rowKey(row) }] }), heading, headingTone } = options.frame;
    framed.draw(pen, area, {
      rows: current(),
      at: index,
      still: clicked,
      heading,
      headingTone,
      gapBetween: options.gapBetween,
      drawRow(row, rect, at) {
        drawRow(pen, rect, inkOf(row, query2), at === index);
        pen.hit(rect, () => {
          select(at);
          clicked = true;
        }, { of: rowKey(row), press: () => {
          select(at);
          end("enter");
        } });
      }
    });
  }
  return {
    get query() {
      return query2;
    },
    get row() {
      return current()[index];
    },
    setQuery(next2, highlight) {
      query2 = next2;
      cursor = next2.length;
      rows = void 0;
      highlighted = highlight;
      redraw();
    },
    refresh() {
      rows = void 0;
      redraw();
    },
    stepAside() {
      select(index + 1 < current().length ? index + 1 : index - 1);
      redraw();
    },
    setBusy(next2) {
      busy = next2;
      clearTimeout(busyTimer);
      busyNote = false;
      if (busy) {
        busyTimer = setTimeout(() => {
          busyNote = true;
          redraw();
        }, BUSY_NOTE_MS);
      } else if (held !== void 0) {
        const { key: key2, on } = held;
        held = void 0;
        const row = current()[index];
        finish(key2, on === highlighted || on === void 0 && key2 === "enter" ? row : void 0);
      }
      redraw();
    },
    open(resolve5) {
      done = resolve5;
      options.onOpen?.();
    },
    close() {
      done = void 0;
      held = void 0;
      options.onClose?.();
    },
    keys,
    view,
    decides: (key2) => shortcutOf(key2) !== void 0
  };
}
function createRows() {
  let offset = 0;
  return {
    /** Returns how many lines are above, and how many there are. */
    draw(pen, area, { rows, at: index, still = false, heading, headingTone, gapBetween, drawRow: drawRow2 }) {
      const lines = [];
      rows.forEach((row, at2) => {
        const above = at2 > 0 ? rows[at2 - 1] : void 0;
        const group = heading?.(row);
        const begins = group !== void 0 && (above === void 0 || heading?.(above) !== group);
        if (above !== void 0 && (begins || gapBetween?.(above, row))) lines.push(void 0);
        if (begins) lines.push({ text: group, tone: headingTone?.(row) ?? "title", bold: true });
        lines.push(at2);
      });
      const at = index <= 0 && !still && area.rows > 1 ? 0 : Math.max(0, lines.indexOf(index));
      const margin = still ? 0 : Math.min(2, area.rows - 1 >> 1);
      offset = scrollIntoView(offset, Math.max(0, at - margin), area.rows, lines.length);
      offset = scrollIntoView(offset, Math.min(lines.length - 1, at + margin), area.rows, lines.length);
      lines.slice(offset, offset + area.rows).forEach((line, y) => {
        const rect = { ...area, y: area.y + y, rows: 1 };
        if (typeof line === "number") drawRow2(rows[line], rect, line);
        else if (line) pen.put(area.x + 1, rect.y, [line], { width: area.columns - 2 });
      });
      return { above: offset, lines: lines.length };
    }
  };
}

// src/ui/outcome.ts
function outcome({ session, typed, id, running = false, folder, presetId, preset: preset2, facts = [], path = "~", branch, why }) {
  const name = session === void 0 ? [] : [
    { text: session, tone: "strong", bold: true },
    ...running ? [{ text: "  ● running", tone: "live" }] : [],
    ...id !== void 0 && id !== session ? [{ text: `  ${id}`, tone: "dim" }] : []
  ];
  const prompt = [{ text: path, path: true, bold: true }, ...branch ? [{ text: `  ${branch}`, tone: "dim" }] : []];
  const layout2 = presetId === void 0 ? [] : preset2 ? layoutInk(presetId, preset2) : [{ text: sanitize(presetId), tone: "layout" }];
  return {
    facts: [{ label: "Session", ink: name }, { label: "Folder", ink: folder }, { label: "Layout", ink: layout2 }, ...facts],
    ...why ? { why } : preset2 ? { picture: { tabs: preset2.tabs, live: running, title: session, typed, prompt } } : presetId !== void 0 && { why: [{ text: "Its layout isn't defined any more.", tone: "faint" }] }
  };
}
var verb = (text2) => ({ text: text2, tone: "soft" });
var word = (text2) => ({ text: ` ${text2} `, tone: "dim" });
var restOf = (name, typed) => typed !== "" && name.slice(0, typed.length).toLowerCase() === typed.toLowerCase() ? [{ text: name.slice(typed.length), tone: "faint" }] : [];
function pathInk(path, short, hits = /* @__PURE__ */ new Set()) {
  const full = path.normalize("NFC");
  const found = [...hits].map((at) => path.slice(0, at + 1).normalize("NFC").length - 1);
  let same = 0;
  while (same < short.length && same < full.length && short.at(-1 - same) === full.at(-1 - same)) same++;
  const shown = found.some((at) => at < full.length - same) ? full : short;
  return markMatches([{ text: shown, tone: "place", path: true }], new Set(found.map((at) => at + shown.length - full.length)));
}
function layoutInk(id, { label = id, tabs }) {
  const [name, shownId] = [sanitize(label), sanitize(id)];
  return [{ text: name, tone: "layout" }, { text: `${name === shownId ? "" : ` (${shownId})`}  ${layoutSize(tabs)}`, tone: "dim" }];
}
function createWorktreeLine(preview3, redraw) {
  let asked;
  let text2 = "";
  let request;
  function stop() {
    request?.abort();
  }
  return {
    /** The answer, or … until it's there, or — if there's nothing to ask. Then nothing is asked any more. */
    text(next2) {
      if (next2 === void 0) {
        stop();
        asked = void 0;
        return "—";
      }
      if (next2 === asked) return text2;
      stop();
      asked = next2;
      text2 = "…";
      const mine = request = new AbortController();
      const { source, root } = next2;
      preview3(source, root, mine.signal).catch(() => "—").then((answer) => {
        if (mine.signal.aborted) return;
        request = void 0;
        text2 = answer || "—";
        redraw();
      });
      return text2;
    },
    stop,
    /** Ask again for an answer that stop() gave up. */
    resume() {
      if (request?.signal.aborted) asked = void 0;
    }
  };
}

// src/ui/home.ts
var GROUPS2 = [
  { name: "Everything", icon: "" },
  { category: "running", name: "Running", kind: "running: ", icon: GLYPHS.running },
  { category: "project", name: "Projects", kind: "project: ", icon: GLYPHS.project },
  { category: "preset", name: "Layouts", kind: "layout:  ", icon: GLYPHS.preset },
  { category: "adhoc", name: "Recent", kind: "recent:  ", icon: GLYPHS.adhoc }
];
var WAYS = [
  { keys: "alt+f", name: "A folder", short: "folder", icon: "" },
  { keys: "alt+g", name: "GitHub", icon: "" },
  { keys: "alt+m", name: "History", short: "history", icon: "" }
];
function createHome(options) {
  const { startup } = options;
  const look = createCatalogLook(options);
  let group = GROUPS2[0];
  const inGroup = ({ category }) => options.rows().filter((row) => category === void 0 || row.category === category);
  const groupOf = (row) => GROUPS2.find(({ category }) => category === row.category);
  const filtered = () => trimSpaces(list2.query) !== "";
  function choose(next2) {
    group = next2;
    list2.setQuery(list2.query);
  }
  const rail = ({ press }, known) => [
    { heading: "Sessions", entries: GROUPS2.map((entry2) => ({
      icon: { text: entry2.icon, tone: entry2.category === "running" ? "live" : entry2 === group ? "hot" : "dim" },
      name: entry2.name,
      count: known ? inGroup(entry2).length : void 0,
      chosen: entry2 === group,
      press: () => choose(entry2)
    })) },
    { heading: "Start from", entries: WAYS.map((way) => ({
      ...way,
      icon: { text: way.icon, tone: "dim" },
      press: () => press(way.keys)
    })) }
  ];
  const list2 = createList({
    ghost: () => "Pick a session, any session…",
    rows: (query2) => rankRows(inGroup(group), query2, { grouped: true }),
    rowKey: (row) => row.key,
    shortcuts: ["escape", "ctrl+r", ...WAYS.map(({ keys }) => keys)],
    empty() {
      if (options.rows().length === 0) {
        return "Nothing to show: no other session is running, and no projects or layouts are defined.";
      }
      if (group.category === void 0) return "No matches";
      return list2.query === "" ? `Nothing in ${group.name}` : `No matches in ${group.name}`;
    },
    onKey(key2) {
      const by = matchesShortcut(key2, "tab") ? 1 : matchesShortcut(key2, "shift+tab") ? -1 : 0;
      if (by === 0) return false;
      choose(GROUPS2[(GROUPS2.indexOf(group) + by + GROUPS2.length) % GROUPS2.length]);
      return true;
    },
    frame: {
      // A filter's matches are in one order across the groups, so each row says its own. A single group needs neither.
      row: (row, query2) => ({
        ...look.row(row, query2),
        kind: group.category === void 0 && filtered() ? { text: groupOf(row).kind, tone: row.category } : void 0
      }),
      heading: (row) => group.category === void 0 && !filtered() ? groupOf(row).name : void 0,
      headingTone: ({ category }) => category,
      around(view) {
        const known = options.rows().length > 0 || !view.busy;
        return {
          ...look.about(view),
          rail: rail(view, known),
          chosen: group.category && group.name,
          note: known ? [{ text: plural(view.rows.length, "item"), tone: "faint" }] : [],
          remark: startup && (startup.notifySocket === void 0 ? "Startup host stays open." : "Switch closes this host if still empty. Esc keeps it."),
          hints: [
            { keys: "tab", does: "next group", keep: 2 },
            { keys: "ctrl+r", does: "refresh", keep: 1 },
            { keys: "escape", does: "close", keep: 3 }
          ]
        };
      }
    },
    onOpen: look.onOpen,
    onClose: look.onClose
  });
  return list2;
}
var presetOf = ({ presetId }, { presets }) => presetId !== void 0 && Object.hasOwn(presets, presetId) ? presets[presetId] : void 0;
function rowInk(row, query2, glance) {
  const refused2 = row.unavailable !== void 0;
  const note = row.action !== void 0 ? { text: row.action, tone: "dim" } : glance && { text: glance.label, tone: "branch" };
  return {
    icon: { text: row.glyph, tone: row.category === "running" ? "live" : "dim" },
    name: markMatches([{ text: row.name }], matchFilter(query2, row.name, row.path)?.inName),
    note: note === void 0 ? [] : [note],
    mark: row.mark ? { text: "✕", tone: "wrong" } : void 0,
    refused: refused2
  };
}
function details(known) {
  const { row, git: git2, glance, preset: preset2, shortPath } = known;
  const { category, presetId, folder } = row;
  const refusal3 = row.unavailable ?? (enterMeans(git2) === "refused" ? git2 : void 0);
  const unknown = known.unsure ? "Its layout isn't known." : "Started outside the launcher, so its layout isn't known.";
  return outcome({
    session: category === "preset" ? void 0 : row.session ?? row.name,
    id: row.id,
    running: category === "running",
    folder: folderInk(known),
    presetId,
    preset: preset2,
    facts: [{ label: "Git", ink: refusal3 === void 0 ? gitInk(git2, glance) : [] }],
    path: row.path && shortPath(folder ?? row.path),
    branch: glance?.kind === "container" ? void 0 : glance?.label,
    why: refusal3 !== void 0 ? [{ text: refusal3, tone: "wrong" }] : presetId === void 0 ? [{ text: unknown, tone: "faint" }] : void 0
  });
}
function gitInk(git2, glance) {
  if (enterMeans(git2) === "choice") return [{ text: git2, tone: "dim" }];
  if (git2 !== "…" && git2 !== "—") return [{ text: git2, tone: "branch" }];
  if (glance?.label) return [{ text: glance.label, tone: "branch" }];
  return git2 === "…" ? [{ text: git2, tone: "dim" }] : [];
}
function folderInk({ row, query: query2, shortPath }) {
  const { path, folder = path, category, mark: mark2 } = row;
  if (!path) return category === "preset" ? [{ text: "No base directory; starts at home", tone: "dim" }] : [];
  const ink = pathInk(path, shortPath(folder), matchFilter(query2, row.name, path)?.inPath);
  if (category !== "preset") return ink;
  return [...ink, mark2 ? { text: "  Base directory missing", tone: "wrong" } : { text: "  or below", tone: "faint" }];
}
function sentence({ row, git: git2, preset: preset2, shortPath }) {
  const name = { text: row.session ?? row.name, bold: true };
  if (row.unavailable !== void 0) return [verb("Explain "), name];
  if (row.category === "running") return [verb("Switch"), word("to"), name];
  if (row.category === "preset") return [verb("Choose a folder"), word("for"), name];
  const layout2 = [word("with"), { text: sanitize(preset2?.label ?? row.presetId ?? "") }];
  const enter = enterMeans(git2);
  if (enter === "choice") return [verb("Choose a worktree"), word("of"), name, ...layout2];
  const start = verb(enter === "refused" ? "Try to start " : "Start ");
  return [start, name, word("in"), { text: shortPath(row.folder ?? row.path ?? ""), path: true }, ...layout2];
}
function createCatalogLook({ definitions, git: git2, preview: preview3, redraw, shortPath, warning }) {
  const worktree = createWorktreeLine(preview3, redraw);
  const glance = ({ folder }) => folder === void 0 ? void 0 : git2(folder);
  return {
    row: (row, query2) => rowInk(row, query2, glance(row)),
    about({ row, query: query2 }) {
      const text2 = worktree.text(row?.worktree);
      const notices = warning();
      const known = row && {
        row,
        query: query2,
        git: text2,
        glance: glance(row),
        preset: presetOf(row, definitions),
        unsure: notices.length > 0,
        shortPath
      };
      return {
        rest: row && restOf(row.name, query2),
        notices: notices.map((text3) => [{ text: text3, tone: "wrong" }]),
        details: known && details(known),
        enter: known && sentence(known)
      };
    },
    onOpen: worktree.resume,
    onClose: worktree.stop
  };
}

// src/ui/history.ts
function createHistory(options) {
  const { row, about, onOpen, onClose } = createCatalogLook(options);
  const none = "No launch history";
  return createList({
    ghost: () => options.rows().length > 0 ? "Filter launches" : none,
    rows: (query2) => rankRows(options.rows(), query2, { grouped: false }),
    rowKey: ({ key: key2 }) => key2,
    shortcuts: ["escape", "ctrl+d", "ctrl+x", "ctrl+r"],
    empty: () => options.rows().length > 0 ? "No matches" : none,
    frame: {
      row,
      around(view) {
        const { details: details2, ...said } = about(view);
        return {
          ...said,
          rail: [{ heading: "History", entries: [
            { icon: { text: "", tone: "hot" }, name: "Launches", count: options.rows().length, chosen: true }
          ] }],
          chosen: "History",
          note: [{ text: plural(view.rows.length, "item"), tone: "faint" }],
          details: details2 && { ...details2, facts: [...details2.facts, { label: "Kind", ink: kindInk(view.row) }] },
          hints: [
            { keys: "ctrl+d", does: "remove", keep: 3 },
            { keys: "ctrl+x", does: "clear all", keep: 2 },
            { keys: "ctrl+r", does: "refresh", keep: 1 },
            { keys: "escape", does: "back", keep: 4 }
          ]
        };
      }
    },
    onOpen,
    onClose
  });
}
var kindInk = ({ category, hidden }) => [
  { text: category === "project" ? "Project" : "Ad-hoc launch", tone: "soft" },
  ...hidden === void 0 ? [] : [{ text: `  Hidden from home: ${hidden}`, tone: "dim" }]
];
var confirmClear = () => createConfirm("Clear all launch history?", [{ value: "keep", label: "Keep history" }, { value: "clear", label: "Clear history" }]);

// src/app/api.ts
var AppApi = class {
  context;
  snapshot;
  /** The other features. Call them through this, not by import, so that a test can replace them. */
  hooks;
  #display;
  #parts;
  constructor(display2, parts) {
    this.context = parts.context;
    this.snapshot = parts.snapshot;
    this.hooks = parts.hooks;
    this.#display = display2;
    this.#parts = parts;
  }
  /** Put a screen on display and wait for its result. */
  show(screen) {
    return this.#display.show(screen);
  }
  /** Draw the screen again. */
  redraw() {
    this.#display.redraw();
  }
  /**
   * Wait for a request, with a hint once it takes a while. A lone Esc or Ctrl-C stops the
   * waiting, not the request. Text typed meanwhile is for the next screen (see the top), unless the
   * wait is dismissed. Rejects if the task does. What a dismissal means is up to you: usually
   * `return app.dismiss()`.
   */
  wait(options) {
    return this.#display.wait(options);
  }
  /** An explanation, closed with Esc, b or Enter. */
  explain(...lines) {
    return this.#parts.explain(lines);
  }
  /**
   * An error with actions: "back" offers `b back`, which Enter does too, "retry" `r retry`. Dismissing it ends the
   * launcher with exit 1.
   */
  async error(lines, actions) {
    return await this.#parts.message(lines, actions);
  }
  /** An error, or a warning kept on display, that can only be dismissed. Then the launcher exits with 1, or `exitCode`. */
  fail(lines, options = {}) {
    return this.#parts.fail(lines, options.exitCode);
  }
  /**
   * From here on, dismissing the launcher doesn't focus the opening block again. Call it before
   * sending a request that changes the focus, because it may take effect later.
   */
  releaseFocus() {
    this.#parts.releaseFocus();
  }
  /** The user is leaving: focus the opening block, unless released, and exit. Default code 0. */
  dismiss(exitCode = 0) {
    return this.#parts.end(exitCode, true);
  }
  /** The launcher has done its work: exit without asking for focus. Default code 0. */
  exit(exitCode = 0) {
    return this.#parts.end(exitCode, false);
  }
  /**
   * Send a desktop notification that the session state was damaged, once per damaged file. Call it when a
   * save returned `damaged`. Returns false if the user had already been told, on home or before.
   */
  notifyDamage() {
    return this.#parts.notifyDamage();
  }
};

// src/app/display.ts
import { setImmediate as nextTurn2 } from "node:timers/promises";

// src/ui/wait.ts
var SPINNER = [..."⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"];
var TURN_MS2 = 100;
function createWait(opts) {
  let turn = 0;
  const sheet = createSheet({
    lines: messageText(typeof opts.hint === "string" ? [opts.hint] : opts.hint),
    mark: () => ({ text: SPINNER[turn % SPINNER.length], tone: "hot" }),
    markStays: true,
    buttons: [opts.unwinds ? { label: "cancel", keys: ["ctrl+c"], result: void 0 } : { label: "dismiss", keys: ["escape", "ctrl+c"], shown: ["escape"], result: void 0 }]
  });
  let hinted = opts.delayMs === 0;
  let timer;
  const spin = () => {
    timer = setInterval(() => {
      turn++;
      sheet.redraw();
    }, TURN_MS2).unref();
  };
  return {
    ...sheet,
    hinted: () => hinted,
    open(resolve5) {
      sheet.open(resolve5);
      if (hinted) return spin();
      timer = setTimeout(() => {
        hinted = true;
        opts.onHint();
        spin();
      }, opts.delayMs);
    },
    close() {
      clearTimeout(timer);
    }
    // an interval's, too
  };
}
var CTRL_C = { name: "char", text: "c", base: "c", event: "press", ctrl: true, alt: false, shift: false, alone: true };
var END_INTERVAL_MS = 50;
function cancelAtInputEnd(input, keys) {
  let timer;
  const ended = () => {
    timer ??= setInterval(() => keys(CTRL_C), END_INTERVAL_MS);
  };
  input.on("end", ended);
  input.on("error", ended);
  return () => {
    input.off("end", ended);
    input.off("error", ended);
    clearInterval(timer);
  };
}

// src/app/display.ts
var HINT_DELAY_MS = 500;
var Display = class {
  /** What Ctrl-C does if the screen doesn't use it. */
  #cancel;
  #screen;
  #turn = 0;
  // which screen that is
  #live = false;
  // whether it takes keys: from show() until it has a result
  #drawn;
  // it, or the one before it while a wait's hint isn't due
  #under;
  // the last one drawn that isn't a sheet: sheets are drawn over it
  #ending = false;
  #typed = [];
  // while no screen took keys, since the last wait
  #waited;
  // up to the end of the last wait; undefined if there was none since the last screen
  #pending;
  #frame;
  constructor(cancel) {
    this.#cancel = cancel;
  }
  view(at) {
    this.#frame = at;
    if (this.#drawn?.drawOver) this.#drawn.drawOver(at, this.#under);
    else this.#drawn?.view(at);
  }
  redraw() {
    this.#frame?.redraw();
  }
  show(next2) {
    if (this.#ending) return new Promise(() => {
    });
    this.#draw(next2);
    const result = this.#open(next2);
    this.#replay(next2);
    return result;
  }
  #draw(next2) {
    this.#drawn = next2;
    if (!isSheet(next2)) this.#under = next2;
    this.redraw();
  }
  /** Give it the keys, until it has a result. */
  #open(next2) {
    this.#closeScreen();
    this.#screen = next2;
    this.#live = true;
    const turn = ++this.#turn;
    return new Promise((resolve5) => {
      next2.open((result) => {
        if (!this.#live || this.#turn !== turn) return;
        this.#closeScreen();
        resolve5(result);
      });
    });
  }
  /**
   * Give the screen the keys typed before it was there. After a wait, only those that type in its field or move its
   * highlight, up to the first one that could do more. A review has no use for them, but a confirmation would.
   */
  #replay(next2) {
    const ahead = [...this.#waited ?? [], ...this.#typed];
    const afterWait = this.#waited !== void 0;
    this.#typed = [];
    this.#waited = void 0;
    if (next2.ignoresTypeAhead || afterWait && isSheet(next2)) return;
    for (const key2 of ahead) {
      if (afterWait && (isCommand(key2) || next2.decides?.(key2))) return;
      if (!afterWait || isTyping(key2)) this.keys(key2);
    }
  }
  /** The screen stays drawn until the next one, but takes no keys. */
  #closeScreen() {
    if (this.#live) this.#screen?.close?.();
    this.#live = false;
  }
  keys(key2) {
    if (this.#ending || matchesShortcut(key2, "ctrl+z")) return true;
    const ahead = this.#live ? this.#waited : this.#typed;
    const taken = this.#live && this.#screen.keys(key2);
    if (!taken && matchesShortcut(key2, "ctrl+c")) this.#cancel();
    else if (!key2.mouse) ahead?.push(key2);
    return true;
  }
  // ---- Waiting ----
  async wait({ hint, task, delayMs = HINT_DELAY_MS, unwinds = false }) {
    if (this.#ending) return new Promise(() => {
    });
    const escaped = !unwinds && this.#typed.some((key2) => matchesShortcut(key2, "escape"));
    this.#waited = escaped ? [] : [...this.#waited ?? [], ...this.#typed];
    this.#typed = [];
    if (escaped) return { dismissed: true };
    const waiting = createWait({ hint, delayMs, unwinds, onHint: () => this.#draw(waiting) });
    if (waiting.hinted()) this.#draw(waiting);
    const stopped = this.#open(waiting);
    const abort = new AbortController();
    const work = task(abort.signal);
    const settled = work.then(() => {
    }, () => {
    });
    this.#pending = { abort, settled, unwinds };
    try {
      const answer = await Promise.race([
        work.then((value) => ({ dismissed: false, value })),
        stopped.then(() => ({ dismissed: true }))
      ]);
      if (answer.dismissed) {
        this.#waited = [];
        abort.abort();
        await (unwinds ? settled : Promise.race([settled, nextTurn2()]));
      }
      return answer;
    } finally {
      this.#pending = void 0;
      this.#closeScreen();
    }
  }
  // ---- Ending ----
  /** Nothing more is shown from now on. False if that was already so. */
  end() {
    if (this.#ending) return false;
    this.#ending = true;
    this.#closeScreen();
    return true;
  }
  /** Resolves once cancelled work has undone what it did. */
  async unwound() {
    if (this.#pending?.unwinds) await this.#pending.settled;
  }
  /** The pane is closing: end, and let work that must undo itself do so. */
  async hangUp() {
    this.#ending = true;
    this.#pending?.abort.abort();
    await this.#pending?.settled;
  }
};
var MOVES = ["up", "down", "pageup", "pagedown", "ctrl+p", "ctrl+n"];
var editing2 = createTextEditing();
var isTyping = (key2) => MOVES.some((name) => matchesShortcut(key2, name)) || editing2.edit({ value: "a b", cursor: 1 }, key2) !== null;
var isCommand = (key2) => !isTyping(key2) && (key2.ctrl || key2.alt || ["enter", "newline", "escape", "tab"].includes(key2.name));

// src/ui/draft.ts
import { basename as basename5 } from "node:path";

// src/app/steps.ts
function stepsSection(heading, steps, now, press) {
  const at = steps.findIndex(({ id }) => id === now);
  return { heading, steps: steps.map(({ id, name, value, implied }, index) => index < at ? { name, value, implied, state: "done", press: () => press(id) } : index === at ? { name, value, state: "now" } : { name, state: "next" }) };
}
function stepBack(steps, now, key2) {
  return steps.find((step2) => step2 === key2) ?? steps[steps.indexOf(now) - 1] ?? "back";
}

// src/ui/draft.ts
var wayBack = (key2) => key2 === "escape" ? "back" : key2;
var STEP_NAMES = {
  repository: "Repository",
  folder: "Folder",
  layout: "Layout",
  name: "Name",
  worktree: "Worktree"
};
var BACK = [{ keys: "escape", does: "back", keep: 1 }];
function viewDraft(app, draft) {
  const { context, snapshot } = app;
  const { source, repository, asked } = draft;
  const { presets } = context.definitions;
  const shortPath = shortPaths(context);
  const presetOf2 = (id) => Object.hasOwn(presets, id) ? presets[id] : void 0;
  const layoutName = draft.presetId === void 0 ? "" : sanitize(presetOf2(draft.presetId)?.label ?? draft.presetId);
  const sessionName = (id) => sanitize(snapshot.running.find(({ session_id }) => session_id === id)?.label ?? "") || sanitize(id);
  const worktrees = createWorktreeLine(preview, () => app.redraw());
  const asking = source === void 0 ? void 0 : { source };
  function ahead() {
    const text2 = worktrees.text(asking);
    const means = enterMeans(text2);
    return { means, ...means === "refused" && { refusal: text2 } };
  }
  const values = {
    ...repository !== void 0 && { repository: [{ text: sanitize(repository), path: true }] },
    ...source !== void 0 && { folder: [{ text: shortPath(source), path: true }] },
    ...draft.presetId !== void 0 && { layout: [{ text: layoutName }] },
    ...draft.baseName !== void 0 && { name: [{ text: sanitize(draft.baseName) }] }
  };
  return {
    shortPath,
    ahead,
    baseName: sanitize(draft.baseName ?? ""),
    /** Give these to the list that uses `ahead`. */
    open: worktrees.resume,
    close: worktrees.stop,
    /** `value` is what's highlighted or typed at the step that's asked `now`. */
    rail(now, press, value) {
      const before2 = asked ?? ["folder", "layout", "name"];
      const hasWorktree = now === "worktree" || repository !== void 0 || ahead().means === "choice";
      const steps = [...before2, ...hasWorktree ? ["worktree"] : []].map((id) => ({
        id,
        name: STEP_NAMES[id],
        value: id === now ? value : values[id],
        implied: id === "name" && repository !== void 0 && basename5(repository) === draft.baseName
      }));
      return [stepsSection(repository === void 0 ? "New session" : "New clone", steps, now, asked ? press : () => {
      })];
    },
    /**
     * What it comes to. What's cloned, the folder, the layout and the session's name are the draft's own by default; an
     * empty repository or name isn't known yet, and a folder that's only `suggested` is still asked for. `found` is what
     * the filter matched in the folder's path. All of it is literal, except the facts.
     */
    details({
      repository: repository2 = draft.repository,
      folder = source,
      suggested = false,
      found,
      presetId = draft.presetId,
      session = draft.baseName ?? "",
      branch,
      ...more
    }) {
      const path = folder === void 0 ? void 0 : shortPath(folder);
      const known = outcome({
        ...more,
        session: session.trim() === "" ? void 0 : sanitize(session),
        presetId,
        preset: presetId === void 0 ? void 0 : presetOf2(presetId),
        path,
        branch: branch && sanitize(branch),
        folder: path === void 0 ? [{ text: "asked next", tone: "faint" }] : [...pathInk(sanitize(folder), path, found), ...suggested ? [{ text: "  asked next", tone: "faint" }] : []]
      });
      if (repository2 === void 0) return known;
      const clone2 = repository2 === "" ? [] : [{ text: "github.com/", tone: "dim" }, { text: sanitize(repository2), tone: "place", path: true }];
      return { ...known, facts: [{ label: "Clone", ink: clone2 }, ...known.facts] };
    },
    /** For `details`: a session that runs already, in a layout of its own. */
    runningSession: (id) => ({ session: sessionName(id), id: sanitize(id), running: true, presetId: snapshot.associations[id]?.preset_id }),
    // What Enter does.
    switchTo: (id) => [verb("Switch"), word("to"), { text: sessionName(id), bold: true }],
    /** ` with Coding` */
    withLayout: () => [word("with"), { text: layoutName }],
    /** ` in ~/code/api` */
    inFolder: (folder = source) => folder === void 0 ? [] : [word("in"), { text: shortPath(folder), path: true }]
  };
}

// src/ui/adhoc.ts
function presetRows2(presets) {
  const nameOf2 = (id) => presets[id].label ?? id;
  return Object.keys(presets).sort((a, b) => compareCodePoints(foldCase(nameOf2(a)), foldCase(nameOf2(b))) || compareCodePoints(a, b)).map((id) => ({ id, name: sanitize(nameOf2(id)), ...nameOf2(id) !== id && { shownId: sanitize(id) } }));
}
function createPresetList(app, { draft, highlight }) {
  const { presets } = app.context.definitions;
  const view = viewDraft(app, draft);
  const rows = presetRows2(presets);
  return createList({
    ghost: () => "Which layout?",
    rows: (query2) => rows.filter((row) => matched(row, query2) !== void 0),
    rowKey: ({ id }) => id,
    ...highlight !== void 0 && { highlight },
    shortcuts: ["escape"],
    frame: {
      row(row, query2) {
        const { name, shownId } = row;
        const { inName, inId } = matched(row, query2) ?? {};
        const size = { text: layoutSize(presets[row.id].tabs), tone: "dim" };
        return {
          icon: { text: ICONS.layout, tone: "dim" },
          name: markMatches([{ text: name }], inName),
          note: shownId === void 0 ? [size] : [...markMatches([{ text: shownId, tone: "dim" }], inId), { text: " · ", tone: "dim" }, size]
        };
      },
      around: ({ row, rows: rows2, query: query2, press }) => ({
        rail: view.rail("layout", press, row && [{ text: row.name }]),
        rest: row && restOf(row.name, query2),
        note: [{ text: plural(rows2.length, "item"), tone: "faint" }],
        details: row && view.details({ presetId: row.id }),
        enter: row && [verb("Use "), { text: row.name, bold: true }, ...view.inFolder()],
        hints: BACK
      })
    },
    onOpen: view.open,
    onClose: view.close
  });
}
function matched({ name, shownId }, query2) {
  const byName = matchFilter(query2, name);
  if (byName !== void 0) return { inName: byName.inName };
  const byId = shownId === void 0 ? void 0 : matchFilter(query2, shownId);
  return byId && { inId: byId.inName };
}
function checkName(text2, labels) {
  const checked = validateName(text2);
  if (!checked.ok) return { name: sanitize(text2).trim(), invalid: checked.reason };
  const key2 = nameKey(checked.value);
  return { name: sanitize(checked.value), ...labels.some((label) => nameKey(label) === key2) && { taken: "A running session has this name" } };
}
function createNameField(app, { draft, text: text2 }) {
  const view = viewDraft(app, draft);
  const { labels } = app.snapshot;
  return createList({
    query: text2,
    ghost: () => "A name for the session",
    shortcuts: ["escape"],
    enterWithoutRow: true,
    frame: {
      around({ query: query2, press }) {
        const { means, refusal: refusal3 } = view.ahead();
        const { name, invalid, taken } = checkName(query2, labels);
        const shown = { text: name, bold: true };
        const problem = invalid ?? taken;
        let enter;
        if (invalid !== void 0) enter = [verb("Explain"), word("why this can't be a name")];
        else if (means === "choice") enter = [verb("Choose a worktree"), word("for"), shown];
        else enter = [verb(taken ?? refusal3 ? "Try to start " : "Start "), shown, ...view.inFolder(), ...view.withLayout()];
        return {
          rail: view.rail("name", press, name === "" ? void 0 : [{ text: name }]),
          note: problem === void 0 ? [{ text: "✓ free", tone: "soft" }] : [{ text: problem, tone: invalid === void 0 && means === "choice" ? "dim" : "wrong" }],
          details: view.details({ session: name, typed: true, ...refusal3 !== void 0 && { why: [{ text: refusal3, tone: "wrong" }] } }),
          enter,
          hints: BACK
        };
      }
    },
    onOpen: view.open,
    onClose: view.close
  });
}

// src/ui/folders.ts
import { basename as basename6, dirname as dirname6, join as join9 } from "node:path";

// src/ui/folder-preview.ts
var README_LINES2 = 5;
var README_FROM = 12;
var MARK_FROM = 3;
var FILE_ICON = "";
function createPreview(finder, home) {
  let of;
  let readme = [];
  let offset = 0;
  function factsOf(path) {
    const { git: git2, kind, folders, files, more, guarded } = finder.glance(path);
    const count2 = ({ length }, one) => more ? `${length}+ ${one}s` : plural(length, one);
    return {
      branch: git2?.label ? [{ text: git2.label, tone: "branch" }] : [],
      kind: kind ? [{ text: kind.name, tone: "dim" }] : [],
      counts: guarded ? [] : [{ text: `${count2(folders, "folder")} · ${count2(files, "file")}`, tone: "dim" }]
    };
  }
  function whyClosed(path) {
    const { folders, files, guarded } = finder.glance(path);
    if (guarded) return [{ text: "macOS asks before this is read. Open it to look inside.", tone: "dim" }];
    if (folders.length + files.length > 0) return void 0;
    const found = resolveSource(path, "/", home);
    return found.ok ? void 0 : [{ text: found.reason, tone: "wrong" }];
  }
  function top({ path, isNew: isNew2, cut: cut2, more }, columns) {
    const shown = finder.show(path);
    const whole = { text: shown, tone: "strong", bold: true, path: true };
    const title = cut2 ? layPath([whole]) : [{ ...whole, text: shown.split("/").at(-1) || "/" }];
    if (isNew2) return [title, ...more];
    const { branch, kind, counts } = factsOf(path);
    const line = joined([...branch, ...kind, ...counts]);
    return [title, ...inkWidth(line) <= columns ? [line] : [joined([...branch, ...kind]), counts], ...more];
  }
  function contents2({ path, hidden, enter }) {
    const { folders, files } = finder.glance(path);
    const isShown = (name) => hidden || !name.startsWith(".");
    const lines = [
      ...folders.flatMap((name, at) => !isShown(name) ? [] : [{
        ink: [{ text: ICONS.folder + ICON_GAP, tone: "dim" }, { text: name, tone: "soft" }],
        press: () => enter(name, folders.slice(0, at).filter((other) => other === name).length)
      }]),
      ...files.filter(isShown).map((name) => ({ ink: [{ text: FILE_ICON + ICON_GAP, tone: "faint" }, { text: name, tone: "dim" }] }))
    ];
    return lines.length > 0 ? lines : [{ ink: [{ text: "Empty", tone: "faint" }] }];
  }
  function draw(pen, rect, subject) {
    const { path, isNew: isNew2 } = subject;
    if (path !== of) {
      of = path;
      offset = 0;
      readme = isNew2 ? [] : finder.readme(path);
    }
    const wrapped = (inks) => inks.filter((ink) => ink.length > 0).flatMap((ink) => wrapLine(ink, rect.columns)).map((ink) => ({ ink }));
    const about = wrapped(top(subject, rect.columns));
    const why = isNew2 ? void 0 : whyClosed(path);
    const under = isNew2 ? [] : why ? wrapped([why]) : contents2(subject);
    const lines = under.length > 0 ? [...about, { ink: [] }, ...under] : about;
    const intro = why || rect.rows - about.length <= README_FROM ? [] : readme.slice(0, README_LINES2);
    const room2 = rect.rows - (intro.length > 0 ? intro.length + 2 : 0);
    const marked = lines.length > room2 && room2 >= MARK_FROM;
    const most = marked ? room2 - 1 : Math.min(room2, lines.length);
    offset = Math.min(offset, lines.length - most);
    const bg = drawGround(pen, rect, lines.length, why);
    const put = (row, ink) => void pen.put(rect.x, rect.y + row, ink, { width: rect.columns, bg });
    lines.slice(offset, offset + most).forEach(({ ink, press }, row) => {
      put(row, ink);
      if (press) pen.hit({ ...rect, y: rect.y + row, rows: 1 }, press);
    });
    if (marked) {
      put(most, moreInk(offset, lines.length - offset - most, rect.columns));
    }
    if (intro.length === 0) return;
    put(room2 + 1, [{ text: "README", tone: "title", bold: true }]);
    intro.forEach((line, row) => {
      const title = /^#+\s*(.*)$/.exec(line)?.[1];
      put(room2 + 2 + row, [title === void 0 ? { text: line, tone: "dim" } : { text: title, tone: "soft", bold: true }]);
    });
  }
  return {
    draw,
    scroll(by) {
      offset = Math.max(0, offset + by);
    },
    /** The same for a pane without room beside the list. */
    facts({ path, isNew: isNew2, more }) {
      const { branch, kind, counts } = isNew2 ? { branch: [], kind: [], counts: [] } : factsOf(path);
      return [
        { label: "Folder", ink: [{ text: finder.show(path), tone: "place", path: true }] },
        { label: "Git", ink: branch },
        { label: "Inside", ink: isNew2 ? more[0] : whyClosed(path) ?? joined([...kind, ...counts]) }
      ];
    }
  };
}
var joined = (parts) => parts.flatMap((part, index) => index > 0 ? [{ text: " · ", tone: "faint" }, part] : [part]);

// src/ui/folders.ts
var isNew = (item) => "state" in item;
var pathOf = (item) => isNew(item) ? join9(item.folder, item.name) : item.path;
var isSame = (a, b) => pathOf(a) === pathOf(b);
var dim = (text2) => ({ text: text2, tone: "dim" });
var PLACE_ICONS = { home: "", base: ICONS.folder, often: "" };
var OPEN_ICON = "";
var BAR_REST = 42;
var GLANCES_MS = 6;
var LOOSE_FROM3 = 4;
var LIST_LEAST = 3;
var NARROW_REST = 6 + ICON_COLUMNS;
var NOWHERE2 = { x: 0, y: 0, columns: 0, rows: 0 };
function createFolders({ context, state, steps, layout: layout2, clones = false, clone: clone2 }) {
  const { home } = context;
  const finder = createFinder(context);
  const editing4 = createTextEditing();
  const pane = createFrame2();
  const preview3 = createPreview(finder, home);
  const [listRows, siblingRows] = [createRows(), createRows()];
  let done;
  let looking;
  let frame;
  let listed;
  let siblings;
  let reviewed;
  let still = false;
  let beside2 = true;
  let listArea = { ...NOWHERE2, rows: 10 };
  let previewArea = NOWHERE2;
  let travel = 0;
  const slide = createSpring(0, { stiffness: 380, damping: 36 });
  const fold = createSpring(state.text === "" ? 0 : 1, { stiffness: 460, damping: 42 });
  function list2() {
    if (listed) return listed;
    const { folder, text: text2, chosen, left } = state;
    const search = text2.trim() === "" ? void 0 : finder.search(state);
    const stays = (found2) => found2.path === left || chosen !== void 0 && isSame(found2, chosen) || isThere2(found2);
    const rows = search ? [...search.folders] : childrenOf(folder, stays);
    const own = !search && isOwn(folder);
    let creation = search ? search.creation : clone2 && !own ? finder.search({ folder, text: clone2.name }).creation : void 0;
    if (chosen && !rows.some((row) => isSame(row, chosen))) {
      if (isNew(chosen)) creation = isTaken(pathOf(chosen)) ? creation : chosen;
      else if ((!chosen.similar || search?.similar) && isDirectory2(chosen.path)) rows.splice(endOfGroup(rows, chosen), 0, chosen);
    }
    if (creation?.state === "new") {
      if (reviewed && isSame(reviewed, creation)) creation = { ...creation, row: reviewed.row };
      reviewed = creation;
    }
    if (!search) {
      const there = rows.findIndex(isNamed);
      if (there > 0) rows.unshift(...rows.splice(there, 1));
    }
    const [items, likely] = creation?.state === "new" ? [[creation, ...rows], !search || creation.likely] : [rows, false];
    const none = own || search?.held === true || clone2 !== void 0 && !search && creation?.state !== "new" && !rows.some(isNamed);
    const found = search || clone2 || rows.length > 0 ? void 0 : resolveSource(folder, "/", home);
    listed = {
      search,
      rows,
      creation,
      items,
      own,
      best: none ? void 0 : likely ? items[0] : rows[0] ?? items[0],
      problem: found?.ok === false ? found.reason : void 0
    };
    return listed;
  }
  function childrenOf(folder, stays) {
    return finder.search({ folder, text: "", hidden: true }).folders.filter((found) => state.hidden || !basename6(found.path).startsWith(".") || stays(found));
  }
  const hasName = (path) => basename6(path).toLowerCase() === clone2?.name.toLowerCase();
  const isNamed = (found) => hasName(found.path);
  const isMade = (path) => clone2?.made?.has(path) === true;
  const isThere2 = (found) => isNamed(found) || isMade(found.path);
  const isOwn = (folder) => isMade(folder) || hasName(folder) && isRepository(folder);
  const isRepository = (folder) => finder.git(folder) !== void 0 || isDirectory2(join9(folder, "objects")) && isTaken(join9(folder, "HEAD"));
  function goesTo(item) {
    const path = item ? pathOf(item) : state.folder;
    return clone2 && !(item && isNew(item)) && !isUsed(item) ? join9(path, clone2.name) : path;
  }
  const isUsed = (item) => item ? !isNew(item) && isThere2(item) : list2().own;
  function highlighted() {
    const { items, best } = list2();
    const { chosen } = state;
    return (chosen && items.find((item) => isSame(item, chosen))) ?? best;
  }
  function written() {
    const { search } = list2();
    const { chosen } = state;
    const item = highlighted();
    return search && expand(search, chosen && item && isSame(item, chosen) ? item : void 0);
  }
  function change(next2) {
    Object.assign(state, next2);
    state.folder = finder.written(tidy(state.folder));
    [listed, siblings, reviewed, still] = [void 0, void 0, void 0, false];
  }
  function select(item, clicked = false) {
    state.chosen = item;
    still = clicked;
  }
  function move(by, wraps) {
    const { items } = list2();
    const item = highlighted();
    if (items.length === 0) return;
    const to = (item ? items.indexOf(item) : by > 0 ? -1 : items.length) + by;
    select(items[wraps ? (to + items.length) % items.length : Math.max(0, Math.min(items.length - 1, to))]);
  }
  function type(text2, cursor) {
    if (text2 === state.text) return void (state.cursor = cursor);
    const spot = finder.follow({ folder: state.folder, text: text2 });
    change({ ...spot, cursor: Math.max(0, cursor - (text2.length - spot.text.length)), chosen: void 0, left: void 0 });
  }
  function go(folder, left) {
    travel = state.text !== "" ? 0 : left !== void 0 ? -1 : dirname6(folder) === state.folder ? 1 : 0;
    change({ folder, text: "", cursor: 0, chosen: void 0, left });
    if (left !== void 0) select(find(list2().rows, left));
  }
  function out(levels = 1) {
    let [folder, left] = [state.folder, state.folder];
    for (; levels > 0; levels--) [folder, left] = [dirname6(folder), folder];
    if (folder !== left) go(folder, left);
  }
  function toPlace(by) {
    const places = finder.places();
    const at = places.findIndex(({ path }) => path === state.folder);
    go(places[at < 0 ? 0 : (at + by + places.length) % places.length].path);
  }
  function writeOut() {
    const spot = written();
    if (spot) change({ ...spot, cursor: spot.text.length, chosen: void 0, left: void 0 });
  }
  function end(result) {
    const item = highlighted();
    if (item && !isNew(item)) state.chosen = item;
    const resolve5 = done;
    done = void 0;
    resolve5?.(result);
  }
  function choose(item) {
    if (item === void 0 && list2().search) return;
    select(item);
    end({ key: "enter", path: goesTo(item), ...item && isNew(item) && !clone2 && { create: item.row } });
  }
  const goesOut = (key2) => state.text === "" && ["left", "backspace"].some((name) => matchesShortcut(key2, name));
  function keys(key2) {
    const is = (name) => matchesShortcut(key2, name);
    const { mouse: mouse2 } = key2;
    const wheel = mouse2?.action === "scroll-down" ? 1 : mouse2?.action === "scroll-up" ? -1 : 0;
    if (is("ctrl+c")) return false;
    if (beside2) {
      const { x, y, rows } = previewArea;
      const over = mouse2 !== void 0 && mouse2.x >= x && mouse2.y >= y && mouse2.y < y + rows;
      const by = is("shift+down") ? 1 : is("shift+up") ? -1 : over ? wheel : 0;
      if (by !== 0) return preview3.scroll(by), true;
    }
    if (pane.keys(key2)) return true;
    if (mouse2) {
      if (wheel !== 0) move(wheel, false);
      return wheel !== 0;
    }
    if (is("escape")) end({ key: "escape" });
    else if (is("alt+g") && clones) end({ key: "alt+g" });
    else if (key2.name === "enter") choose(highlighted());
    else if (is("alt+n")) {
      const { creation } = list2();
      if (creation?.state === "new") choose(creation);
    } else if (is("tab")) writeOut();
    else if (is("alt+shift+p") || is("alt+p") && key2.text === "P") toPlace(-1);
    else if (is("alt+p")) toPlace(1);
    else if (is("alt+.")) change({ hidden: !state.hidden });
    else if (is("down") || is("ctrl+n")) move(1, true);
    else if (is("up") || is("ctrl+p")) move(-1, true);
    else if (key2.name === "pagedown") move(Math.max(1, listArea.rows - 1), false);
    else if (key2.name === "pageup") move(-Math.max(1, listArea.rows - 1), false);
    else if (is("right")) {
      const item = highlighted();
      if (item && !isNew(item)) go(item.path);
    } else if (goesOut(key2)) out();
    else if (is("left")) type("", 0);
    else {
      const edited = editing4.edit({ value: state.text, cursor: state.cursor ?? state.text.length }, key2);
      if (edited === null) return false;
      type(edited.value, edited.cursor);
    }
    return true;
  }
  function rail() {
    const places = finder.places().map(({ path, name, often: often2 }) => {
      const chosen = path === state.folder;
      const icon = often2 ? PLACE_ICONS.often : path === home ? PLACE_ICONS.home : PLACE_ICONS.base;
      return { often: often2, name, icon: { text: icon, tone: chosen ? "hot" : "dim" }, chosen, press: () => go(path) };
    });
    const often = places.filter((place) => place.often);
    return [
      ...steps((key2) => end({ key: key2 })),
      { heading: "Places", entries: places.filter((place) => !place.often) },
      ...often.length > 0 ? [{ heading: "Often", entries: often }] : []
    ];
  }
  function lead() {
    const to = state.text.includes("/") ? written() : void 0;
    const outside = to !== void 0 && !isWithin(to.folder, state.folder);
    const tone = outside ? "dim" : "place";
    const shown = finder.show(state.folder);
    if (shown === "/") return [{ text: shown, tone }];
    const names = shown.split("/");
    return [...names.map((name, index) => {
      const levels = names.length - 1 - index;
      if (levels === 0) return { text: name, tone, path: true, bold: !outside };
      return { text: `${name}/`, tone, path: true, press: () => out(levels) };
    }), { text: "/", tone }];
  }
  function rest(item) {
    const to = written();
    if (to === void 0) return [];
    const typed = state.text.toLowerCase();
    if (item && !isNew(item) && item.path === to.folder && item.shown.toLowerCase().startsWith(typed)) {
      return [{ text: item.shown.slice(typed.length), tone: "faint" }];
    }
    const path = join9(to.folder, to.text);
    if (path === join9(state.folder, state.text)) return [];
    return [{ text: "  ⇥ ", tone: "faint" }, { text: finder.show(path), tone: "place", path: true }];
  }
  function note() {
    const { search, rows } = list2();
    const { folders, done: done2 } = finder.index();
    const count2 = (number) => String(number).replace(/\B(?=(\d{3})+$)/g, ",");
    const text2 = !search ? plural(rows.length, "item") : done2 ? `${count2(search.total)} of ${count2(folders)} folders` : "still looking…";
    return [{ text: text2, tone: "faint" }];
  }
  function isMeant() {
    const { search, best, problem } = list2();
    return !search && best === void 0 && problem === void 0;
  }
  function sentence2(item) {
    if (item === void 0 && !isMeant()) return [];
    const path = goesTo(item);
    const verb2 = clone2 ? isUsed(item) ? "Use the one in" : "Clone into" : item && isNew(item) ? "Create and start in" : "Start in";
    return [
      { text: `${verb2} `, tone: "soft" },
      { text: finder.show(path), path: true },
      ...clone2 && clone2.session !== basename6(path) ? [dim(" as "), { text: sanitize(clone2.session) }] : [],
      ...layout2 !== void 0 ? [dim(" with "), { text: sanitize(layout2) }] : []
    ];
  }
  function hints() {
    const back = { keys: "escape", does: "back", keep: 4 };
    if (list2().search) {
      const tab = { keys: "tab", does: "expand", keep: 3 };
      return [...written() ? [tab] : [], { keys: "←", does: "clear", keep: 1 }, back];
    }
    return [
      { keys: "← →", does: "out, in", keep: 3 },
      { keys: "alt+p", does: "places", keep: 2 },
      { keys: "alt+.", does: state.hidden ? "hide dots" : "hidden", keep: 1 },
      ...clones ? [{ keys: "alt+g", does: "GitHub", keep: 0 }] : [],
      back
    ];
  }
  function nothingNew(creation) {
    const about = (folder) => ({ text: finder.show(folder), tone: "soft", path: true });
    switch (creation.state) {
      case "exists":
        return creation.folder === state.folder ? [dim(`${safe(creation.name)} is already here`)] : [dim(`${safe(creation.name)} is already in `), about(creation.folder)];
      case "unnamed":
        return [dim("Name a new one in "), about(creation.folder)];
      case "nowhere": {
        const missing = `No \`${safe(creation.typed)}\` folder`;
        return [dim(creation.name === "" ? missing : `${missing} to create \`${safe(creation.name)}\` in`)];
      }
    }
  }
  function aboutClone({ repository }, item) {
    if (item && isNew(item)) {
      const branches = dim("Every branch you open gets a worktree of its own in it.");
      return [[dim("New folder for "), { text: sanitize(repository), tone: "soft" }], [dim("")], [branches]];
    }
    return isUsed(item) ? [] : [[dim("Clones into "), { text: finder.show(goesTo(item)), tone: "soft", path: true }]];
  }
  function subject(item, cut2 = false) {
    if (item === void 0 && !isMeant()) return void 0;
    const path = item ? pathOf(item) : state.folder;
    const fresh = item !== void 0 && isNew(item);
    return {
      path,
      isNew: fresh,
      cut: cut2,
      hidden: state.hidden === true,
      more: clone2 ? aboutClone(clone2, item) : fresh ? [[dim("Created when you choose it")]] : [],
      enter(name, nth) {
        go(path);
        select(list2().rows.filter(({ shown }) => shown === name)[nth]);
      }
    };
  }
  const glanced = /* @__PURE__ */ new Set();
  let glancesFrom;
  let unseen = false;
  function glanceAt(path) {
    if (!glanced.has(path)) {
      glancesFrom ??= performance.now();
      unseen ||= performance.now() - glancesFrom > GLANCES_MS;
      if (unseen) return void 0;
      glanced.add(path);
    }
    return finder.glance(path);
  }
  function view(at) {
    frame = at;
    beside2 = at.rect.columns >= DETAILS_FROM;
    const item = highlighted();
    [glancesFrom, unseen] = [void 0, false];
    pane.draw(at, {
      rail: rail(),
      bar: {
        lead: lead(),
        note: note(),
        field: {
          text: printable(state.text),
          cursor: state.cursor ?? state.text.length,
          rest: rest(item),
          ghost: clone2 ? "name its folder, or find another place: v/fe" : "find a folder: v/fe, or name a new one"
        }
      },
      body: (pen, area) => drawBody(at, pen, area, item),
      details: beside2 ? void 0 : detailsOf(item, at.rect.columns),
      remark: finder.index().problem,
      enter: sentence2(item),
      hints: hints()
    });
    if (unseen && done) setImmediate(at.redraw);
  }
  function detailsOf(item, columns) {
    const about = subject(item);
    const { creation, problem } = list2();
    const facts = about ? preview3.facts(about) : ["Folder", "Git", "Inside"].map((label) => ({ label }));
    const why = problem !== void 0 ? [{ text: problem, tone: "wrong" }] : creation && creation.state !== "new" ? nothingNew(creation) : [];
    const lines = problem !== void 0 ? 2 : 1;
    return { of: about?.path, facts, ...inkWidth(why) > lines * (columns - NARROW_REST) && { why } };
  }
  function drawBody(at, whole, area, item) {
    const pen = whole.within(area);
    const folded2 = list2().search ? 1 : 0;
    fold.to(folded2);
    if (!beside2) {
      fold.set(folded2);
      slide.set(0);
      return drawMiddle(pen, area, item);
    }
    const columns = area.columns - 2;
    const side = Math.max(16, Math.floor(columns * 0.22));
    const right = columns - side - Math.max(28, Math.floor(columns * 0.38)) - 4;
    if (travel !== 0) {
      slide.set(travel * side);
      slide.to(0);
      travel = 0;
    }
    const x = area.x + Math.round(slide.update(at));
    const left = Math.round((side + 2) * (1 - fold.update(at))) - 2;
    if (left > 3) drawSiblings(pen, { ...area, x, columns: left });
    const middle = { ...area, x: x + left + 2, columns: columns - right - 4 - left };
    drawMiddle(pen, middle, item);
    previewArea = { ...area, x: x + columns - right + 2, columns: right - 1 };
    const about = subject(item, isCut(item, columns, middle.columns - 2 - ICON_COLUMNS));
    if (about) preview3.draw(pen, previewArea, about);
  }
  function isCut(item, bar, row) {
    if (item && isNew(item)) return widthOf(finder.show(pathOf(item))) + (clone2 ? 16 : 12) > row;
    if (item && list2().search && widthOf(item.shown) > row) return true;
    return (item === void 0 || item.from !== void 0) && widthOf(finder.show(state.folder)) > bar - BAR_REST;
  }
  function drawSiblings(pen, area) {
    const { folder } = state;
    siblings ??= folder === "/" ? [] : childrenOf(dirname6(folder), ({ path }) => path === folder);
    const here = find(siblings, folder);
    const scrolled = siblingRows.draw(pen, area, {
      rows: siblings,
      at: here ? siblings.indexOf(here) : -1,
      drawRow({ path, shown }, rect, index) {
        const on = siblings[index] === here;
        const bg = on ? pen.look.grey(0.1) : pen.look.ground;
        pen.fill(rect, bg);
        const icon = on ? { text: OPEN_ICON, tone: "hot" } : { text: ICONS.folder, tone: "faint" };
        const name = { text: ICON_GAP + shown, tone: on ? "text" : "dim", bold: on };
        pen.put(rect.x + 1, rect.y, [icon, name], { bg, width: rect.columns - 2 });
        if (!on) pen.hit(rect, () => go(path));
      }
    });
    drawThumb(pen, area, scrolled);
  }
  function drawMiddle(pen, area, item) {
    const { search, rows, creation, problem } = list2();
    if (search || creation && !rows.some(isNamed)) {
      const taken = creation ? drawCreate(pen, area, creation, item) : Math.min(1, area.rows - 1);
      const gap = area.rows - taken >= LOOSE_FROM3 ? 1 : 0;
      area = { ...area, y: area.y + taken + gap, rows: area.rows - taken - gap };
    }
    listArea = area;
    if (area.rows <= 0) return;
    if (rows.length === 0) {
      const said = problem !== void 0 ? { text: problem, tone: "wrong" } : dim(!search ? "No folders in here" : finder.index().done ? "No folder like that" : "Still looking…");
      const width = area.columns - 2;
      const lines = wrapLine([said], width).slice(0, area.rows);
      return lines.forEach((line, row) => pen.put(area.x + 1, area.y + row, line, { width }));
    }
    const isPath = /^(~|\/|\.\.)/.test(state.text.trim());
    const here = finder.show(state.folder);
    const [near, far] = search?.similar ? [isPath ? "Similar folders" : `Similar in ${here}`, "Similar elsewhere"] : [isPath ? "Folders" : `In ${here}`, "Elsewhere"];
    const at = item && !isNew(item) ? rows.indexOf(item) : -1;
    const scrolled = listRows.draw(pen, area, {
      rows,
      at,
      still,
      heading: search === void 0 ? void 0 : ({ from }) => from === void 0 ? far : near,
      drawRow(row, rect, index) {
        drawRow(pen, rect, rowInk4(row), index === at);
        pen.hit(rect, () => select(row, true), { of: row.path, press: () => choose(row) });
      }
    });
    if (!search) drawThumb(pen, area, scrolled);
  }
  function rowInk4(row) {
    const { kind, git: git2, folders = [] } = glanceAt(row.path) ?? {};
    const name = markMatches([{ text: row.shown, path: true }], row.matched());
    const opens = folders.some((folder) => state.hidden || !folder.startsWith("."));
    return {
      icon: kind ? { text: kind.glyph, hue: kind.hue } : { text: ICONS.folder, tone: "dim" },
      name,
      note: isThere2(row) ? [dim("already there")] : [{ text: git2?.label ?? "", tone: "branch" }],
      noteWhole: git2?.kind === "container",
      ...!list2().search && { mark: { text: opens ? "›" : " ", tone: "faint" } }
    };
  }
  function drawCreate(pen, area, creation, item) {
    if (area.rows <= 1 && !(item && isNew(item))) return 0;
    if (creation.state !== "new") {
      const width = area.columns - 2 - ICON_COLUMNS;
      const ink = nothingNew(creation);
      const lines = beside2 ? wrapLine(layPath(ink), width).slice(0, Math.max(1, area.rows - LIST_LEAST)) : [ink];
      pen.put(area.x + 1, area.y, [{ text: ICONS.plus, tone: "faint" }]);
      lines.forEach((line, row) => pen.put(area.x + 1 + ICON_COLUMNS, area.y + row, line, { width }));
      return lines.length;
    }
    const rect = { ...area, rows: 1 };
    const path = { text: finder.show(pathOf(creation)), path: true, bold: true };
    drawRow(pen, rect, {
      icon: { text: ICONS.plus, tone: "hot" },
      name: [{ text: clone2 ? "Clone into " : "Create ", tone: "soft" }, path],
      note: [dim("⌥ N")],
      fresh: true
    }, item === creation);
    pen.hit(rect, () => select(creation, true), { of: pathOf(creation), press: () => choose(creation) });
    return 1;
  }
  return {
    view,
    keys,
    decides: (key2) => goesOut(key2) || matchesShortcut(key2, "right"),
    open(resolve5) {
      done = resolve5;
      change({});
      const { chosen } = state;
      if (chosen && isNew(chosen)) {
        const { creation } = finder.search({ folder: chosen.folder, text: chosen.name });
        if (creation?.state === "new") state.chosen = creation;
      }
      if (looking) return;
      looking = new AbortController();
      void finder.look(() => {
        listed = void 0;
        if (done) frame?.redraw();
      }, looking.signal);
    },
    close: () => void (done = void 0),
    leave: () => looking?.abort()
  };
}
function endOfGroup(rows, { from }) {
  const last = rows.findLastIndex((row) => row.from === void 0 === (from === void 0));
  return last < 0 ? rows.length : last + 1;
}
var find = (rows, path) => rows.find((row) => row.path === path) ?? rows.find((row) => row.path.toLowerCase() === path.toLowerCase());
function drawThumb(pen, { x, y, columns, rows }, { above, lines }) {
  if (lines <= rows) return;
  const size = Math.max(1, Math.round(rows ** 2 / lines));
  const top = y + Math.round(above / (lines - rows) * (rows - size));
  for (let row = 0; row < size; row++) pen.put(x + columns, top + row, [{ text: "▕", tone: "faint" }]);
}

// src/app/hooks/adhoc.ts
function newDraft({ context: { definitions: { presets }, home } }, request) {
  const first = request.route === "preset" ? request.presetId : void 0;
  const starts = first ?? "code";
  const base = Object.hasOwn(presets, starts) ? presets[starts].base_dir : void 0;
  return {
    steps: first === void 0 ? ["folder", "layout", "name"] : ["layout", "folder", "name"],
    ...first !== void 0 && { presetId: first },
    folder: { folder: base ?? home, text: "" },
    name: "",
    created: /* @__PURE__ */ new Map()
  };
}
async function startAdhoc(app, request) {
  const draft = request.slot.draft ??= newDraft(app, request);
  if (Object.keys(app.context.definitions.presets).length > 0) await chooseFolder(app, draft);
  else await app.explain("No layouts are defined. A folder alone cannot launch a session.");
  return "back";
}
async function chooseFolder(app, draft) {
  const { definitions: { presets }, home } = app.context;
  const { steps } = draft;
  const chosenId = steps[0] === "layout" ? draft.presetId : void 0;
  const layout2 = chosenId === void 0 ? void 0 : presets[chosenId].label ?? chosenId;
  const view = viewDraft(app, { presetId: chosenId, asked: steps });
  const folders = createFolders({
    context: app.context,
    state: draft.folder,
    layout: layout2,
    clones: layout2 !== void 0,
    steps: (press) => view.rail("folder", press)
  });
  try {
    for (; ; ) {
      const chosen = await app.show(folders);
      if (chosen.key === "alt+g") {
        await app.hooks.startClone(app, chosenId);
        continue;
      }
      if (chosen.path === void 0) return stepBack(steps, "folder", chosen.key);
      const source = chosen.create ? create(draft, chosen.create) : resolveSource(chosen.path, "/", home);
      if (!source.ok) {
        await app.explain(source.reason);
        continue;
      }
      if (draft.source !== source.path) {
        draft.source = source.path;
        draft.name = defaultBaseName(source.path);
      }
      const to = chosenId === void 0 ? await chooseLayout(app, draft, source.path) : await enterName(app, draft, source.path, chosenId);
      if (to !== "folder") return to;
    }
  } finally {
    folders.leave();
  }
}
function create(draft, reviewed) {
  const made = createDirectory(reviewed);
  if (made.ok) draft.created.set(made.path, made.identity);
  return made;
}
async function chooseLayout(app, draft, source) {
  for (; ; ) {
    const decided = { source, baseName: draft.name, asked: draft.steps };
    const { key: key2, row } = await app.show(createPresetList(app, { draft: decided, highlight: draft.presetId }));
    if (key2 !== "enter") return stepBack(draft.steps, "layout", key2);
    draft.presetId = row.id;
    const to = await enterName(app, draft, source, row.id);
    if (to !== "layout") return to;
  }
}
async function enterName(app, draft, sourceDir, presetId) {
  const { steps: asked } = draft;
  const heading = `Couldn't launch from ${displayPath(sourceDir)} with layout ${presetId}.`;
  const created = draft.created.get(sourceDir);
  for (; ; ) {
    const { key: key2, query: query2 } = await app.show(createNameField(app, { draft: { source: sourceDir, presetId, asked }, text: draft.name }));
    draft.name = query2;
    if (key2 !== "enter") return stepBack(asked, "name", key2);
    const to = await app.hooks.launch(app, {
      kind: "adhoc",
      heading,
      presetId,
      sourceDir,
      baseName: query2,
      layoutChosen: true,
      asked,
      ...created && { created }
    });
    if (to !== "back" && to !== "name") return to;
  }
}

// src/git/branches.ts
import { isUtf8 as isUtf82 } from "node:buffer";
import { lstatSync as lstatSync5 } from "node:fs";
import { basename as basename8, join as join10 } from "node:path";

// src/worktrees/choices.ts
import { basename as basename7 } from "node:path";
var SEVERAL_RUNNING = "Multiple running sessions match this worktree. Choose a running session on the home screen.";
function sessionRoots(associations, running) {
  const roots = /* @__PURE__ */ new Map();
  for (const { session_id } of running) {
    if (Object.hasOwn(associations, session_id)) roots.set(session_id, associations[session_id].root);
  }
  return roots;
}
function checkoutChoice(dest, roots) {
  const unavailable = (reason) => ({
    action: "unavailable",
    label: "Unavailable: " + display(reason),
    explanation: `Unavailable: ${display(dest.path)}
${display(reason)}`
  });
  if (dest.reason !== void 0) return unavailable(dest.reason);
  const ids = [...roots].filter(([, root]) => root === dest.target).map(([id]) => id);
  if (ids.length === 0) return { action: "launch", label: "Launch" };
  if (ids.length === 1) return { action: "switch", label: "Running → Switch", sessionId: ids[0] };
  return unavailable(SEVERAL_RUNNING);
}
function checkoutRow(dest, choice, baseName, selected) {
  const leaf = basename7(dest.path);
  const text2 = {
    kind: "checkout",
    leaf: display(leaf || dest.path),
    state: display(dest.checkout.state),
    ...dest.checkout.branch !== void 0 ? { branch: display(dest.checkout.branch) } : dest.checkout.head !== void 0 && { commit: dest.checkout.head.slice(0, 7) },
    label: choice.label,
    target: display(dest.target),
    sessionName: display(`${baseName} · ${leaf}`.trim()),
    status: choice.action === "switch" ? `${choice.label} · ${display(choice.sessionId)}` : choice.label,
    selected
  };
  if (choice.action === "unavailable") return { ...text2, unavailable: choice.explanation };
  const snapshot = destinationSnapshot(dest);
  return choice.action === "switch" ? { ...text2, snapshot, runningSessionId: choice.sessionId } : { ...text2, snapshot };
}
function chooserRows(destinations, baseName, associations, running, source) {
  const roots = sessionRoots(associations, running);
  const highlighted = Math.max(0, destinations.findIndex((dest) => dest.selected));
  const rows = destinations.map((dest, index) => checkoutRow(dest, checkoutChoice(dest, roots), baseName, index === highlighted));
  const usable = rows.filter((row) => row.unavailable === void 0).length;
  const total = destinations.length;
  const title = total > 0 ? "Create worktree…" : "Create first worktree…";
  rows.push({
    kind: "create",
    leaf: title,
    state: "Local branch",
    label: title,
    target: display(source),
    sessionName: "—",
    status: "Select branch",
    selected: total === 0
  });
  if (total === 0) {
    rows.push({
      kind: "open-directly",
      leaf: "Open this folder directly",
      state: "No checkouts",
      label: "Open this folder directly",
      target: display(source),
      sessionName: display(baseName),
      status: "Launch",
      selected: false,
      snapshot: { source, identity: emptySourceIdentity(destinations) }
    });
  }
  let summary = "No usable checkouts. Select one to see why, or create a worktree.";
  if (usable > 0) summary = `Choose a worktree · ${usable} of ${total} usable`;
  else if (total === 0) summary = "No checkout worktrees. Create one or open the source itself.";
  return { rows, summary };
}

// src/git/branches.ts
var HEADS2 = "refs/heads/";
var ORIGIN = "refs/remotes/origin/";
var TRACKING_NOTE = "Origin's fetch configuration stays unchanged. It does not map this branch to its origin ref, so plain Git @{upstream} may not resolve.";
var ChildNameConflict = class extends Refusal {
  name = "ChildNameConflict";
};
var PreflightRefused = class extends Refusal {
  name = "PreflightRefused";
};
var RefChanged = class extends Refusal {
  name = "RefChanged";
};
var RefUnconfirmed = class extends Refusal {
  name = "RefUnconfirmed";
};
async function branchTips(common, opts = {}) {
  const gitDir = "--git-dir=" + common;
  const { stdoutBytes } = await gitChecked([
    gitDir,
    "for-each-ref",
    "--format=%(refname)%00%(symref)%00%(objecttype)%00%(objectname)%00%(committerdate:unix)%00%(contents:subject)",
    HEADS2,
    ...opts.localOnly ? [] : [ORIGIN]
  ], { signal: opts.signal });
  const local = /* @__PURE__ */ new Map();
  const remote = /* @__PURE__ */ new Map();
  let defaultBranch = "";
  for (const line of stdoutBytes.toString("latin1").split("\n")) {
    if (!line) continue;
    const [rawRef, rawSymref, type, oid, date, subject] = line.split("\0");
    const refBytes = Buffer.from(rawRef, "latin1");
    const ref = refBytes.toString("utf8");
    if (ref === ORIGIN + "HEAD" && rawSymref) {
      const target = Buffer.from(rawSymref, "latin1").toString("utf8");
      if (target.startsWith(ORIGIN)) defaultBranch = target.slice(ORIGIN.length);
      continue;
    }
    const isLocal = ref.startsWith(HEADS2);
    const name = ref.slice((isLocal ? HEADS2 : ORIGIN).length);
    let reason = "";
    if (rawSymref) reason = "Symbolic ref, not an independent branch.";
    else if (type !== "commit") reason = "Ref does not point to a commit.";
    else if (name === "HEAD" || name.startsWith("-")) reason = "Not a usable checkout branch name.";
    else if (!isUtf82(refBytes)) reason = "Its name is not valid UTF-8.";
    (isLocal ? local : remote).set(
      name,
      { oid, date: Number(date) || 0, subject: Buffer.from(subject, "latin1").toString("utf8"), reason }
    );
  }
  if (!defaultBranch) {
    try {
      const head = (await gitChecked([gitDir, "symbolic-ref", "--quiet", "HEAD"], { signal: opts.signal })).stdout;
      if (head.startsWith(HEADS2)) defaultBranch = head.slice(HEADS2.length).replace(/\n$/, "");
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
    }
  }
  return { local, remote, defaultBranch };
}
async function exactRef(common, ref, signal) {
  const gitDir = "--git-dir=" + common;
  const listed = await gitChecked(
    [gitDir, "for-each-ref", "--format=%(refname)%00%(symref)%00%(objectname)", ref],
    { signal }
  );
  for (const line of listed.stdout.split("\n")) {
    const [path, symref, oid] = line.split("\0");
    if (path !== ref || oid === void 0) continue;
    if (!symref) {
      try {
        const type = (await gitChecked([gitDir, "cat-file", "-t", oid], { signal })).stdout;
        if (type === "commit\n") return { oid, date: 0, reason: "" };
      } catch (error) {
        if (!(error instanceof Refusal)) throw error;
      }
    }
    return { oid, date: 0, reason: "not an independent, locally available commit ref" };
  }
  return null;
}
async function fetchSpecs(common, signal) {
  try {
    const { stdout } = await gitChecked(
      ["--git-dir=" + common, "config", "--null", "--get-all", "remote.origin.fetch"],
      { signal }
    );
    return stdout.split("\0").slice(0, -1);
  } catch (error) {
    if (error instanceof Refusal) return [];
    throw error;
  }
}
function mapRef(ref, pattern, replacement) {
  const star = pattern.indexOf("*");
  if (star < 0) return ref === pattern ? replacement : null;
  const prefix = pattern.slice(0, star);
  const suffix2 = pattern.slice(star + 1);
  if (ref.length < prefix.length + suffix2.length || !ref.startsWith(prefix) || !ref.endsWith(suffix2)) return null;
  return replacement.replaceAll("*", () => ref.slice(prefix.length, ref.length - suffix2.length));
}
function originMapping(name, specs, opts = {}) {
  const head = HEADS2 + name;
  let mapped = null;
  for (const spec of specs) {
    const refs = spec.replace(/^[+^]+/, "");
    const colon = refs.indexOf(":");
    let from = colon < 0 ? refs : refs.slice(0, colon);
    const to = colon < 0 ? "" : refs.slice(colon + 1);
    if (opts.allowShorthand && (from === name || from === "heads/" + name) && !from.startsWith("refs/")) from = head;
    const stored = mapRef(head, from, to);
    if (stored === null) continue;
    if (spec.startsWith("^")) return null;
    if (stored) mapped ??= stored;
  }
  return mapped;
}
function byCodePoint(a, b) {
  return Buffer.compare(Buffer.from(a), Buffer.from(b));
}
function branchDirectories(names) {
  const directories = /* @__PURE__ */ new Map();
  for (const name of [...names].sort(byCodePoint)) {
    for (let slash = name.indexOf("/"); slash >= 0; slash = name.indexOf("/", slash + 1)) {
      const directory = name.slice(0, slash);
      if (!directories.has(directory)) directories.set(directory, name);
    }
  }
  return directories;
}
function refConflict(name, local, directories) {
  for (let slash = name.indexOf("/"); slash >= 0; slash = name.indexOf("/", slash + 1)) {
    if (local.has(name.slice(0, slash))) return name.slice(0, slash);
  }
  return directories.get(name);
}
var checkoutName = (branch) => branch.replaceAll("/", "-");
var GIT_CHILDREN = new Set(`
  branches common commondir config config.worktree description gitdir HEAD hooks index info
  logs modules objects packed-refs packed-refs.new refs reftable remotes shallow worktrees
  fsmonitor--daemon fsmonitor--daemon.ipc gc.log gc.pid git-daemon-export-ok lost-found rr-cache svn
  rebase-apply rebase-merge sequencer AUTO_MERGE CHECKOUT_AUTOSTASH_HEAD
  BISECT_ANCESTORS_OK BISECT_EXPECTED_REV BISECT_FIRST_PARENT BISECT_HEAD BISECT_LOG BISECT_NAMES
  BISECT_RESET_WHEN_FOUND BISECT_RUN BISECT_START BISECT_TERMS
  CHERRY_PICK_HEAD FETCH_HEAD MERGE_AUTOSTASH MERGE_HEAD ORIG_HEAD REBASE_HEAD REVERT_HEAD
  ADD_EDIT.patch COMMIT_EDITMSG EDIT_DESCRIPTION MERGE_MODE MERGE_MSG MERGE_RR NOTES_EDITMSG
  NOTES_MERGE_PARTIAL NOTES_MERGE_REF NOTES_MERGE_WORKTREE SQUASH_MSG TAG_EDITMSG
`.toLowerCase().trim().split(/\s+/));
var HFS_IGNORABLE = /[\u200c-\u200f\u202a-\u202e\u206a-\u206f\ufeff]/g;
function unusedChild(container, common, child) {
  if (child === "" || child === "." || child === ".." || /[/\0]/.test(child)) {
    throw new ChildNameConflict("Enter one unused child directory name (not a path).");
  }
  const folded2 = foldCase(child).replace(HFS_IGNORABLE, "");
  if (folded2 === ".git" || container === common && (GIT_CHILDREN.has(folded2) || folded2.endsWith(".lock") || folded2.startsWith("sharedindex."))) {
    throw new ChildNameConflict(`Directory name reserved for Git: ${child}`);
  }
  const path = join10(container, child);
  try {
    lstatSync5(path);
  } catch (error) {
    if (error.code === "ENOENT") return path;
    throw new Refusal(`Couldn't check ${path}: ${error.message}`);
  }
  throw new ChildNameConflict(`Path already exists: ${path}`);
}
async function localRepository(source, expected, signal) {
  const context = await worktreeSource(source, signal);
  if (context === null) throw new Refusal(`Source no longer identifies a bare repository: ${source}`);
  const { common, relative, selectedCheckout } = context;
  const container = await checkoutContainer(context, signal);
  const bound = [container, common, ...selectedCheckout === void 0 ? [] : [selectedCheckout, source]];
  const identity = bound.map(directoryIdentity).join("/");
  if (expected !== void 0 && identity !== expected) {
    throw new Refusal(`Repository changed since branch selection: ${source}`);
  }
  return { container, common, identity, relative, ...selectedCheckout === void 0 ? {} : { selectedCheckout } };
}
function checkoutsByBranch(checkouts) {
  const byBranch = /* @__PURE__ */ new Map();
  const several = /* @__PURE__ */ new Set();
  for (const checkout2 of checkouts) {
    if (checkout2.branch === void 0) continue;
    const known = byBranch.get(checkout2.branch);
    if (known) several.add(checkout2.branch);
    if (!known?.usable) byBranch.set(checkout2.branch, checkout2);
  }
  return { byBranch, several };
}
async function branchRows(opts) {
  const { container, common, relative = ".", signal } = opts;
  const localOnly = opts.scope === "local";
  const { local, remote, defaultBranch } = await branchTips(common, { localOnly, signal });
  const { byBranch, several } = checkoutsByBranch(await registeredCheckouts(common, signal));
  const tips = new Map([...remote, ...local]);
  const specs = [...remote.keys()].some((name) => !local.has(name)) ? await fetchSpecs(common, signal) : [];
  const directories = branchDirectories(local.keys());
  const ordered = [...tips].sort(([a, tipA], [b, tipB]) => Number(b === defaultBranch) - Number(a === defaultBranch) || tipB.date - tipA.date || byCodePoint(a, b));
  return ordered.map(([name, tip]) => {
    const remoteOnly = !local.has(name);
    const notes = name === defaultBranch ? ["Default branch"] : [];
    const cached = remote.get(name);
    if (cached) {
      const label = (opts.fresh?.has(ORIGIN + name) ? "" : "Last known (cached) ") + "origin/" + name;
      notes.push(!remoteOnly && tip.oid !== cached.oid ? `Local tip differs from ${label}; keeping local branch as-is` : label);
    } else {
      notes.push("Local branch");
    }
    const checkout2 = byBranch.get(name);
    const path = checkout2 && !(localOnly && several.has(name)) ? checkout2.path : join10(container, checkoutName(name));
    let existing;
    let unavailable = "";
    if (localOnly && several.has(name)) {
      unavailable = "Multiple checkouts are registered on this branch. Choose a checkout by path instead.";
    } else if (checkout2) {
      if (checkout2.usable && !remoteOnly) existing = checkout2;
      else unavailable = checkout2.reason ?? "Branch already has an unborn checkout";
    } else if (tip.reason) {
      unavailable = tip.reason;
    } else if (remoteOnly) {
      const conflict = refConflict(name, local, directories);
      if (conflict !== void 0) unavailable = `Local branch name conflicts with ${conflict}`;
    }
    if (unavailable) {
      notes.push(unavailable);
    } else if (existing) {
      notes.push(`has a worktree${existing.notes}`);
    } else {
      if (remoteOnly) notes.push("Create local tracking branch");
      try {
        unusedChild(container, common, basename8(path));
      } catch (error) {
        if (!(error instanceof Refusal)) throw error;
        notes.push(`${error.message}; edit the directory name`);
      }
    }
    const detail = display(notes.join(" · "));
    const row = {
      name,
      path,
      detail,
      kind: remoteOnly ? "remote" : "local",
      tip: tip.oid,
      date: tip.date,
      subject: tip.subject ?? "",
      target: join10(path, relative),
      trackingNote: remoteOnly && originMapping(name, specs) !== ORIGIN + name ? TRACKING_NOTE : "",
      sessionName: display(finalSessionName(opts.baseName, basename8(path)).trim())
    };
    if (unavailable) return { ...row, choice: checkoutChoice({ path, target: row.target, reason: detail }, opts.roots) };
    if (!existing) return { ...row, choice: { action: "create", label: "Create worktree…" } };
    const dest = destination(existing, relative);
    const choice = checkoutChoice(dest, opts.roots);
    const bound = {
      ...row,
      target: dest.target,
      choice: choice.action === "launch" ? { ...choice, label: "Use existing worktree" } : choice
    };
    if (choice.action === "unavailable") return bound;
    return { ...bound, snapshot: {
      ...destinationSnapshot(dest, { bindBranch: true }),
      [localOnly ? "localRepository" : "cloneRepository"]: opts.identity
    } };
  });
}
function soleUsableRow(notice, rows) {
  const usable = rows.filter((row) => row.choice.action !== "unavailable");
  return !notice && usable.length === 1 && !usable[0].trackingNote ? usable[0] : void 0;
}
async function listLocalBranches(source, opts) {
  const { container, common, identity, relative } = await localRepository(source, opts.identity, opts.signal);
  const rows = await branchRows({
    container,
    common,
    identity,
    relative,
    scope: "local",
    baseName: opts.baseName,
    roots: opts.roots,
    signal: opts.signal
  });
  return { container, relative, identity, rows, notice: rows.length > 0 ? "" : "No existing local branches." };
}
async function creationRow(at, name, kind, signal) {
  const rows = await branchRows({ ...at, identity: "", baseName: "", roots: /* @__PURE__ */ new Map(), signal });
  const row = rows.find((candidate) => candidate.name === name);
  if (!row) throw new Refusal(`Branch no longer exists: ${name}`);
  if (kind !== void 0 && row.kind !== kind) {
    throw new Refusal(`Branch changed since selection: ${name} is now ${row.kind}`);
  }
  if (row.choice.action !== "create") throw new Refusal(`Cannot create this checkout: ${row.detail} · ${row.path}`);
  return row;
}
async function configuration(gitDir, opts) {
  const at = gitDir === void 0 ? [] : [gitDir];
  const { stdoutBytes } = await gitChecked([...at, "config", "--null", "--list"], opts);
  return new Map(stdoutBytes.toString("latin1").split("\0").map((entry2) => {
    const end = entry2.indexOf("\n");
    return end < 0 ? [entry2, ""] : [entry2.slice(0, end), entry2.slice(end + 1)];
  }));
}
function overrides(config, kind, needs, settings) {
  const options = /* @__PURE__ */ new Set();
  for (const [rawKey, value] of config) {
    const bytes = Buffer.from(rawKey, "latin1");
    const key2 = bytes.toString("utf8");
    const section = key2.slice(0, key2.lastIndexOf("."));
    if (!section.startsWith(kind + ".") || !needs(key2.slice(section.length + 1), value)) continue;
    if (!isUtf82(bytes)) throw new Refusal(`Can't disable a Git ${kind} whose name is not valid UTF-8.`);
    for (const [setting, name] of Object.entries(settings)) options.add(`--config-env=${section}.${setting}=${CONFIG_ENV[name]}`);
  }
  return [...options].sort();
}
function hookless(config) {
  return ["-c", "core.hooksPath=/dev/null", ...overrides(config, "hook", (setting) => setting === "event", { enabled: "false" })];
}
async function noHooks(gitDir, opts = {}) {
  return hookless(await configuration(gitDir, opts));
}
async function localWriteOptions(gitDir, opts = {}) {
  const config = await configuration(gitDir, opts);
  return [
    ...hookless(config),
    "-c",
    "core.fsmonitor=false",
    "-c",
    "submodule.recurse=false",
    ...overrides(
      config,
      "filter",
      (setting, value) => (setting === "smudge" || setting === "process") && value !== "",
      { process: "empty", smudge: "empty", required: "true" }
    )
  ];
}
async function createBranch(common, name, commit, signal) {
  const gitDir = "--git-dir=" + common;
  await gitChecked([
    ...await noHooks(gitDir, { signal }),
    gitDir,
    "update-ref",
    "--no-deref",
    HEADS2 + name,
    commit,
    "0".repeat(commit.length)
  ], { signal });
}
var REPLY_MS = 3e4;
var CANCELLED_REPLY_MS = 1e3;
async function withLockedRef(common, ref, change, body, signal) {
  const gitDir = "--git-dir=" + common;
  const options = await noHooks(gitDir, { signal });
  signal?.throwIfAborted();
  const transaction = gitDialog([...options, gitDir, "update-ref", "--no-deref", "--stdin", "-z"]);
  const refused2 = () => new RefChanged(`Ref changed or could not be locked: ${ref}`);
  let stalled = false;
  try {
    const command = "verify" in change ? [`verify ${ref}`, change.verify] : [`update ${ref}`, change.update, change.from];
    transaction.send(["start", ...command, "prepare", ""].join("\0"));
    if (!await transaction.answers("start: ok\nprepare: ok\n", REPLY_MS, signal)) {
      stalled = true;
      signal?.throwIfAborted();
      throw refused2();
    }
    if ((await exactRef(common, ref, signal))?.reason) throw refused2();
    const result = await body();
    signal?.throwIfAborted();
    transaction.send("commit\0");
    const committed = "commit: ok\n";
    if (await transaction.answers(committed, REPLY_MS, signal) || signal?.aborted && await transaction.answers(committed, CANCELLED_REPLY_MS)) return result;
    stalled = true;
    await transaction.end(true);
    if ("update" in change && await isAt(common, ref, change.update)) return result;
    signal?.throwIfAborted();
    throw new Refusal(`Could not complete the ref transaction for ${ref}`);
  } finally {
    await transaction.end(stalled || signal?.aborted);
  }
}
async function isAt(common, ref, commit) {
  try {
    return (await exactRef(common, ref, AbortSignal.timeout(REPLY_MS)))?.oid === commit;
  } catch {
    throw new RefUnconfirmed(`Git didn't confirm the change of ${ref}; it may have been made.`);
  }
}

// src/ui/branches.ts
import { basename as basename11, join as join14 } from "node:path";

// src/clone/repository.ts
import { spawnSync as spawnSync2 } from "node:child_process";
import {
  closeSync as closeSync3,
  constants as fsConstants,
  fstatSync as fstatSync3,
  lstatSync as lstatSync6,
  mkdirSync as mkdirSync3,
  mkdtempSync,
  openSync as openSync3,
  readdirSync as readdirSync2,
  renameSync as renameSync2,
  rmSync as rmSync2,
  rmdirSync as rmdirSync2,
  statSync as statSync5,
  unlinkSync as unlinkSync2,
  writeFileSync as writeFileSync2,
  writeSync as writeSync2
} from "node:fs";
import { rm } from "node:fs/promises";
import { constants as constants6 } from "node:os";
import { basename as basename9, dirname as dirname7, join as join11 } from "node:path";
var ORIGIN_FETCH = "+refs/heads/*:refs/remotes/origin/*";
var ORIGIN_TIMEOUT_MS = 1e4;
var GITHUB = /^(?:https:\/\/github\.com(?::443)?\/|ssh:\/\/git@github\.com(?::22)?\/|git@github\.com:)/i;
var NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*\/([A-Za-z0-9_.-]+)$/;
function checkedIdentity(value) {
  const repository = NAME.exec(value)?.[1]?.toLowerCase();
  if (repository === void 0 || [".", "..", ".git"].includes(repository)) {
    throw new Refusal("Enter a GitHub.com HTTPS or SSH clone address, or owner/repo.");
  }
  return value;
}
function identityOf(address) {
  return checkedIdentity(address.replace(GITHUB, "").replace(/\/$/, "").replace(/\.git$/, ""));
}
function sshAddress(identity) {
  return `git@github.com:${identity}.git`;
}
function explain(error, path) {
  const message2 = error instanceof Error ? error.message : String(error);
  const reason = /^[A-Z][A-Z0-9_]*: (.+?)(?:, \w+.*)?$/s.exec(message2)?.[1] ?? message2;
  return `${reason[0]?.toUpperCase() ?? ""}${reason.slice(1)}: ${displayPath(path)}`;
}
function step(path, run) {
  try {
    return run();
  } catch (error) {
    if (error instanceof Refusal) throw error;
    throw new Refusal(explain(error, path));
  }
}
function absolutePath2(input, home) {
  if (!input) throw new Refusal("Enter a directory.");
  let path;
  try {
    path = expandHome(input, home);
  } catch (error) {
    throw new Refusal(error.message);
  }
  if (path.startsWith("/")) return path;
  if (!home.startsWith("/")) throw new Refusal("Relative paths need an absolute layout base directory or HOME.");
  return `${home}/${path}`;
}
function entry(path) {
  return lstatSync6(path, { bigint: true, throwIfNoEntry: false });
}
function lexists2(path) {
  try {
    return entry(path) !== void 0;
  } catch {
    return false;
  }
}
function isDirectory4(path) {
  try {
    return statSync5(path).isDirectory();
  } catch {
    return false;
  }
}
function parseAddress(input, home) {
  const identity = identityOf(input.trim());
  return { identity, ssh: sshAddress(identity), destination: absolutePath2(`~/code/${identity.split("/")[1]}`, home) };
}
async function originIdentity(gitDir, signal) {
  let raw;
  try {
    raw = (await gitChecked(
      ["--git-dir=" + gitDir, "config", "--null", "--get-all", "remote.origin.url"],
      { timeoutMs: ORIGIN_TIMEOUT_MS, signal }
    )).stdout;
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    throw new Refusal(`Couldn't verify the GitHub origin (missing or unreadable): ${error.message}`);
  }
  const [url, ...rest] = raw.split("\0");
  if (url === void 0 || rest.length !== 1 || rest[0] !== "") {
    throw new Refusal("Couldn't verify a single GitHub origin URL.");
  }
  try {
    if (GITHUB.test(url)) return identityOf(url);
  } catch {
  }
  throw new Refusal("Couldn't verify origin as a GitHub.com HTTPS or SSH address.");
}
async function verifiedBare(source, identity, signal) {
  checkedIdentity(identity);
  const common = await bareCommonDir(source, signal);
  const checkout2 = join11(source, ".git");
  if (common === null && !lexists2(checkout2)) {
    throw new Refusal(`Destination is occupied and is not a bare repository: ${displayPath(source)}`);
  }
  const detected = await originIdentity(common ?? checkout2, signal);
  if (identity.toLowerCase() !== detected.toLowerCase()) {
    throw new Refusal(`Requested ${identity}, but the destination origin identifies ${detected}.`);
  }
  if (common === null) {
    throw new Refusal("Clone from GitHub needs a bare repository and won't convert this checkout. Open the checkout from the folder screen instead.");
  }
  return common;
}
async function inspectDestination(identity, destination2, home, signal) {
  checkedIdentity(identity);
  const path = absolutePath2(destination2, home).replace(/\/+/g, "/").replace(/\/$/, "");
  const cut2 = path.lastIndexOf("/");
  const parent = path.slice(0, Math.max(cut2, 0)) || "/";
  const leaf = path.slice(cut2 + 1);
  let ancestor = parent;
  while (!lexists2(ancestor)) ancestor = dirname7(ancestor);
  if (!isDirectory4(ancestor)) {
    throw new Refusal(`Destination parent is not a directory: ${displayPath(ancestor)}`);
  }
  const source = leaf === "." || leaf === ".." ? realPath2(path) : join11(realPath2(parent), leaf);
  const found = step(source, () => entry(source));
  if (!found) return { source, action: "clone" };
  if (!found.isDirectory()) {
    throw new Refusal(`Destination is occupied and is not a repository directory: ${displayPath(source)}`);
  }
  await verifiedBare(source, identity, signal);
  return { source, action: "open" };
}
var HeldDirectory2 = class _HeldDirectory {
  shown;
  // its path for the user and for Git
  path;
  // the name to check: its entry in the held parent, if it was opened through one
  fd;
  pinned;
  // whether at() leads to the directory itself, wherever it's moved
  #info;
  /** pinnable: false acts as on a file system without paths to a held directory. */
  constructor(path, shown = path, pinnable = true) {
    this.path = path;
    this.shown = shown;
    this.fd = openSync3(path, fsConstants.O_RDONLY | fsConstants.O_DIRECTORY | fsConstants.O_NOFOLLOW);
    this.#info = fstatSync3(this.fd, { bigint: true });
    this.pinned = pinnable && !this.#unreachable();
  }
  /** Hold the directory that is the entry name of this one. */
  child(name) {
    return new _HeldDirectory(this.at(name), join11(this.shown, name), this.pinned);
  }
  /** Its identity, as `stat -f %d:%i` prints it. */
  get id() {
    return `${this.#info.dev}:${this.#info.ino}`;
  }
  get #self() {
    return process.platform === "darwin" ? `/.vol/${this.#info.dev}/${this.#info.ino}` : `/proc/${process.pid}/fd/${this.fd}`;
  }
  #is(info) {
    return info !== void 0 && info.dev === this.#info.dev && info.ino === this.#info.ino;
  }
  /** No path leads to the directory itself: it's deleted, or the file system has no such paths. */
  #unreachable() {
    try {
      const info = statSync5(this.#self, { bigint: true });
      return !this.#is(info) || info.nlink === 0n;
    } catch {
      return true;
    }
  }
  isAt(path) {
    try {
      return this.#is(entry(path));
    } catch {
      return false;
    }
  }
  get inPlace() {
    return this.isAt(this.path);
  }
  get deleted() {
    return this.pinned && this.#unreachable();
  }
  /** Refuse a directory that can't be the one mkdtemp has just made. */
  requireNew() {
    const info = this.#info;
    if (info.uid !== BigInt(process.geteuid())) throw new Refusal("It belongs to another user.");
    if ((info.mode & 0o5777n) !== 0o700n) throw new Refusal("Its permissions aren't 0700.");
    if (readdirSync2(this.at()).length > 0) throw new Refusal("It isn't empty.");
  }
  /** A path to entry name in this directory: through the directory itself, or else by its name, checked just now. */
  at(name = ".") {
    if (this.pinned) return `${this.#self}/${name}`;
    if (!this.inPlace) throw new Refusal(`Selected directory changed: ${displayPath(this.shown)}`);
    return join11(this.path, name);
  }
  /** Options that run Git in the directory itself. By its name, Git refuses to run once that is another directory's. */
  get inside() {
    return this.pinned ? { cwd: this.#self } : { cwd: this.path, cwdIdentity: this.id };
  }
  /** Where it is now, as far as can be told. */
  get location() {
    if (this.pinned) {
      const pwd = spawnSync2("/bin/pwd", ["-P"], { cwd: this.#self, env: {}, encoding: "utf8" });
      if (pwd.status === 0) return pwd.stdout.replace(/\n$/, "");
    }
    return this.shown;
  }
  close() {
    closeSync3(this.fd);
  }
};
function requireUnchanged(parent) {
  const result = unchangedDirectory(parent.shown);
  if (!result.ok) throw new Refusal(result.reason);
  if (!parent.inPlace) throw new Refusal(`Selected directory changed: ${displayPath(parent.shown)}`);
}
var PERL = "/usr/bin/perl";
var RENAME_EXCL = `sub held {
  sysopen(my $directory, $_[0], 0x100000) or exit;
  my @at = stat $directory;
  "$at[0]:$at[1]" eq $_[1] or exit;
  $directory
}
my ($from, $to) = (held(@ARGV[0, 1]), held(@ARGV[3, 4]));
print syscall(488, fileno $from, $ARGV[2], fileno $to, $ARGV[5], 4) == 0 ? 0 : ($! + 0) . " $!"`;
function appeared(destination2) {
  return new Refusal(`Destination appeared while cloning and was left as it is: ${displayPath(destination2)}`);
}
function notMoved(reason) {
  return new Refusal(`Couldn't move the finished clone into place. ${reason}`);
}
function renameExclusive({ stage, name, parent, leaf, perl }) {
  if (process.platform !== "darwin") return false;
  const destination2 = join11(parent.shown, leaf);
  const renamed = spawnSync2(
    perl,
    ["-e", RENAME_EXCL, "--", stage.at(), stage.id, name, parent.at(), parent.id, leaf],
    { cwd: "/", env: {}, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
  );
  const answer = /^(\d+)(?: (.+))?$/.exec(renamed.stdout ?? "");
  if (!answer) return false;
  const errno = Number(answer[1]);
  if (errno === 0) return true;
  if (errno === constants6.errno.ENOTSUP) return false;
  if (errno === constants6.errno.EEXIST) throw appeared(destination2);
  throw notMoved(`${answer[2]}: ${displayPath(destination2)}`);
}
function publish2(move) {
  if (renameExclusive(move)) return;
  const { stage, name, parent, leaf } = move;
  const destination2 = join11(parent.shown, leaf);
  const [from, to] = [stage.at(name), parent.at(leaf)];
  try {
    mkdirSync3(to, { mode: 448 });
  } catch (error) {
    if (error.code === "EEXIST") throw appeared(destination2);
    throw notMoved(explain(error, destination2));
  }
  let claim;
  try {
    claim = entry(to);
    renameSync2(from, to);
  } catch (error) {
    try {
      const now = entry(to);
      if (claim && now && now.dev === claim.dev && now.ino === claim.ino) rmdirSync2(to);
    } catch {
    }
    throw notMoved(explain(error, destination2));
  }
}
var RETRIES = 5;
var RETRY_MS = 50;
function requireOwnStage(stage) {
  if (!stage.inPlace) throw new Refusal("It was moved or replaced");
}
function contents(stage) {
  requireOwnStage(stage);
  const paths = readdirSync2(stage.at()).map((name) => stage.at(name));
  if (stage.pinned) return paths;
  for (const path of paths) rmdirSync2(path);
  return [];
}
function removeEmptied(stage) {
  requireOwnStage(stage);
  rmdirSync2(stage.path);
}
function leftBehind(stage, error) {
  const { location } = stage;
  const reason = error instanceof Refusal ? `${error.message}: ${displayPath(location)}` : explain(error, location);
  return `Couldn't remove the temporary clone. ${reason}`;
}
function createStage(parent) {
  const created = step(parent.shown, () => mkdtempSync(parent.at(".rex-clone-")));
  const name = basename9(created);
  let stage;
  try {
    stage = parent.child(name);
    stage.requireNew();
    return stage;
  } catch (error) {
    stage?.close();
    const path = join11(parent.location, name);
    const reason = error instanceof Refusal ? error.message : explain(error, path);
    throw new Refusal(`Couldn't verify the new temporary directory. ${reason}` + (lexists2(created) ? `
It was left at ${displayPath(path)}` : ""));
  }
}
async function withoutHooks(container, ssh, list2) {
  const bare = join11(container.shown, ".bare");
  const directories = [".bare", ".bare/objects", ".bare/refs"];
  const files = {
    ".bare/HEAD": "ref: refs/heads/main\n",
    ".bare/config": `[core]
	bare = true
[remote "origin"]
	url = ${ssh}
`
  };
  step(bare, () => {
    for (const name of directories) mkdirSync3(container.at(name));
    for (const [name, text2] of Object.entries(files)) writeFileSync2(container.at(name), text2, { flag: "wx" });
  });
  const options = await list2("--git-dir=" + bare);
  step(bare, () => {
    for (const name of Object.keys(files)) unlinkSync2(container.at(name));
    for (const name of directories.toReversed()) rmdirSync2(container.at(name));
  });
  return options;
}
function requireInPlace(stage) {
  if (!stage.inPlace) throw new Refusal("The temporary clone was moved or replaced while cloning.");
}
async function fill2(container, stage, identity, started, signal) {
  const ssh = sshAddress(identity);
  try {
    const options = await withoutHooks(container, ssh, (gitDir) => {
      const listing = noHooks(gitDir, { signal });
      started();
      return listing;
    });
    requireInPlace(stage);
    const cloning = gitChecked([
      ...options,
      "-c",
      "clone.defaultRemoteName=origin",
      "clone",
      "--bare",
      "--template=",
      "--",
      ssh,
      ".bare"
    ], { ...container.inside, allowTransport: true, signal });
    started();
    await cloning;
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    throw new Refusal(`Couldn't clone ${identity} from github.com: ${error.message}`);
  }
  step(join11(container.shown, ".git"), () => writeFileSync2(container.at(".git"), "gitdir: ./.bare\n", { flag: "wx" }));
  const configuring = gitChecked(
    ["--git-dir=.bare", "config", "--local", "--replace-all", "remote.origin.fetch", ORIGIN_FETCH],
    { ...container.inside, signal }
  );
  started();
  await configuring;
}
async function cloneThrough(stage, parent, leaf, identity, perl, signal) {
  const destination2 = join11(parent.shown, leaf);
  const discardOnExit = () => {
    if (stage.deleted) return;
    try {
      for (const path of contents(stage)) rmSync2(path, { recursive: true, force: true, maxRetries: RETRIES, retryDelay: RETRY_MS });
      removeEmptied(stage);
    } catch (error) {
      try {
        writeSync2(2, leftBehind(stage, error) + "\n");
      } catch {
      }
    }
  };
  const discard = async (outcome2) => {
    if (stage.deleted) return;
    try {
      for (const path of contents(stage)) await rm(path, { recursive: true, force: true, maxRetries: RETRIES, retryDelay: RETRY_MS });
      removeEmptied(stage);
    } catch (error) {
      throw new Refusal(`${outcome2}
${leftBehind(stage, error)}`);
    }
  };
  const started = () => {
    process.off("exit", discardOnExit);
    process.on("exit", discardOnExit);
  };
  let container;
  try {
    container = step(join11(stage.shown, "container"), () => {
      mkdirSync3(stage.at("container"), { mode: 448 });
      return stage.child("container");
    });
    await fill2(container, stage, identity, started, signal);
    signal?.throwIfAborted();
    requireUnchanged(parent);
    requireInPlace(stage);
    publish2({ stage, name: "container", parent, leaf, perl });
    if (!container.isAt(destination2)) {
      throw new Refusal(`Destination changed as the finished clone was moved into place: ${displayPath(destination2)}
The clone is at ${displayPath(container.location)}`);
    }
  } catch (error) {
    await discard(signal?.aborted ? "The clone was cancelled." : error.message);
    throw error;
  } finally {
    process.off("exit", discardOnExit);
    container?.close();
  }
  await discard(`Cloned to ${displayPath(destination2)}.`);
}
async function prepareClone(identity, source, signal, { perl = PERL, pinnable = true } = {}) {
  signal?.throwIfAborted();
  const found = await inspectDestination(identity, source, "/", signal);
  if (found.source !== source || found.action !== "clone") {
    throw new Refusal("Destination changed; inspect it again before continuing.");
  }
  const directory = dirname7(source);
  const parent = step(directory, () => {
    mkdirSync3(directory, { recursive: true });
    return new HeldDirectory2(directory, directory, pinnable);
  });
  try {
    requireUnchanged(parent);
    const stage = createStage(parent);
    try {
      await cloneThrough(stage, parent, basename9(source), identity, perl, signal);
    } finally {
      stage.close();
    }
  } finally {
    parent.close();
  }
}

// src/git/origin.ts
import { mkdtempSync as mkdtempSync2, readFileSync as readFileSync3, readdirSync as readdirSync3, rmSync as rmSync3, writeFileSync as writeFileSync3 } from "node:fs";
import { basename as basename10, join as join13 } from "node:path";

// src/git/worktree-create.ts
import { spawnSync as spawnSync3 } from "node:child_process";
import { closeSync as closeSync4, constants as constants7, fstatSync as fstatSync4, lstatSync as lstatSync7, mkdirSync as mkdirSync4, openSync as openSync4, rmdirSync as rmdirSync3, statSync as statSync6 } from "node:fs";
import { join as join12 } from "node:path";
var Reservation = class {
  path;
  #fd;
  #info;
  /** Create path. Git accepts an existing empty directory, so claiming the name ourselves makes a race a conflict. */
  constructor(path) {
    this.path = path;
    try {
      mkdirSync4(path);
    } catch (error) {
      if (error.code === "EEXIST") throw new ChildNameConflict(`Path already exists: ${path}`);
      throw new Refusal(`Couldn't create ${path}: ${error.message}`);
    }
    try {
      this.#fd = openSync4(path, constants7.O_RDONLY | constants7.O_DIRECTORY | constants7.O_NOFOLLOW);
    } catch (error) {
      throw new Refusal(`Couldn't open ${path}: ${error.message}`);
    }
    this.#info = fstatSync4(this.#fd, { bigint: true });
  }
  #is(info) {
    return info !== void 0 && info.dev === this.#info.dev && info.ino === this.#info.ino;
  }
  /** Whether path still names this directory. */
  get inPlace() {
    return this.#is(lstatSync7(this.path, { bigint: true, throwIfNoEntry: false }));
  }
  assertInPlace() {
    if (!this.inPlace) throw new Refusal(`Prepared checkout was replaced: ${this.path}`);
  }
  /** A path to the directory itself, even after a move. (Node has no fchdir.) Some file systems don't have one. */
  get handle() {
    const handle = process.platform === "darwin" ? `/.vol/${this.#info.dev}/${this.#info.ino}` : `/proc/${process.pid}/fd/${this.#fd}`;
    try {
      if (this.#is(statSync6(handle, { bigint: true }))) return handle;
    } catch {
    }
    return void 0;
  }
  /** Options that run Git in the directory itself; without a handle, Git refuses to run once `path` is another one. */
  get inside() {
    const { handle } = this;
    return handle === void 0 ? { cwd: this.path, cwdIdentity: `${this.#info.dev}:${this.#info.ino}` } : { cwd: handle };
  }
  /** Whether Git has made the directory a checkout, as far as it can still be reached. */
  get isCheckout() {
    const { handle } = this;
    try {
      return (handle !== void 0 || this.inPlace) && lstatSync7(join12(handle ?? this.path, ".git"), { throwIfNoEntry: false }) !== void 0;
    } catch {
      return false;
    }
  }
  /** Where the directory is now, if Git has made it a checkout; else undefined. */
  checkoutLeft() {
    if (!this.isCheckout) return void 0;
    const cwd = this.handle ?? this.path;
    const pwd = spawnSync3("/bin/pwd", ["-P"], { cwd, encoding: "utf8" });
    return pwd.status === 0 ? pwd.stdout.replace(/\n$/, "") : this.path;
  }
  /** Remove the directory if it's still ours and empty. */
  discard() {
    try {
      if (this.inPlace) rmdirSync3(this.path);
    } catch {
    }
  }
  close() {
    closeSync4(this.#fd);
  }
};
async function withReservedChild(path, body) {
  const reservation = new Reservation(path);
  try {
    return await body(reservation);
  } catch (error) {
    if (error instanceof Refusal) {
      const left = reservation.checkoutLeft();
      if (left !== void 0) throw new Refusal(`${error.message}
Checkout worktree left at ${left}`, { cause: error });
    }
    reservation.discard();
    throw error;
  } finally {
    reservation.close();
  }
}
async function requireComponent(common, tip, relative, branch, signal) {
  if (relative === ".") return;
  const { stdout } = await gitChecked(
    ["--git-dir=" + common, "--literal-pathspecs", "ls-tree", "-z", tip, "--", relative],
    { signal }
  );
  if (!stdout.startsWith("040000 tree ")) {
    throw new PreflightRefused(`${relative} is not a directory in the starting commit for ${branch}. No worktree created.`);
  }
}
async function populateCheckout(common, branch, tip, reservation, signal) {
  await revalidateCheckout(common, reservation.path, branch, void 0, signal);
  reservation.assertInPlace();
  const inside3 = { ...reservation.inside, signal };
  const options = await localWriteOptions("--git-dir=.git", inside3);
  await gitChecked([...options, "--git-dir=.git", "--work-tree=.", "read-tree", "-m", "-u", tip], inside3);
}
async function preparedCheckout(source, branch, reservation, repository, signal) {
  const destination2 = await revalidateCheckout(source, reservation.path, branch, void 0, signal);
  reservation.assertInPlace();
  return { destination: destination2, snapshot: { ...destinationSnapshot(destination2, { bindBranch: true }), ...repository } };
}
async function configureTracking(common, branch, signal) {
  try {
    for (const [setting, value] of [["remote", "origin"], ["merge", HEADS2 + branch]]) {
      await gitChecked(
        ["--git-dir=" + common, "config", "--local", "--replace-all", `branch.${branch}.${setting}`, value],
        { signal }
      );
    }
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    throw new Refusal(`Could not configure branch tracking for ${branch}: ${error.message}`);
  }
}
async function checkoutBranch(checkout2, signal) {
  const { source, common, branch, tip, reservation } = checkout2;
  const gitDir = "--git-dir=" + common;
  try {
    return await withLockedRef(common, HEADS2 + branch, { verify: tip }, async () => {
      const options = await localWriteOptions(gitDir, { signal });
      reservation.assertInPlace();
      await gitChecked([
        ...options,
        gitDir,
        "worktree",
        "add",
        "--no-checkout",
        "--no-guess-remote",
        "--",
        reservation.path,
        branch
      ], { signal });
      if (!reservation.isCheckout) {
        throw new Refusal(`Prepared checkout was replaced: ${reservation.path}
Git may have registered the directory that took its name.`);
      }
      await populateCheckout(common, branch, tip, reservation, signal);
      if (checkout2.track) await configureTracking(common, branch, signal);
      return preparedCheckout(source, branch, reservation, checkout2.repository, signal);
    }, signal);
  } catch (error) {
    if (!(error instanceof RefChanged) || !checkout2.created) throw error;
    throw new Refusal(`Branch changed after creation: ${branch}. No checkout prepared.`);
  }
}
async function createLocalCheckout(source, identity, branch, child, signal) {
  const repository = await localRepository(source, identity, signal);
  const { container, common, relative } = repository;
  const { tip } = await creationRow({ container, common, scope: "local" }, branch, "local", signal);
  await requireComponent(common, tip, relative, branch, signal);
  const path = unusedChild(container, common, child);
  try {
    return await withReservedChild(path, (reservation) => checkoutBranch({
      source,
      common,
      branch,
      tip,
      reservation,
      repository: { localRepository: repository.identity }
    }, signal));
  } catch (error) {
    if (!(error instanceof RefChanged)) throw error;
    throw new PreflightRefused(`Branch changed or could not be locked: ${branch}. No worktree created.`);
  }
}
async function createClonedCheckout(source, identity, branch, child, opts) {
  const { signal } = opts;
  const common = await opts.verifyBare(source, identity, signal);
  const { kind, tip } = await creationRow({ container: source, common, scope: "clone" }, branch, opts.kind, signal);
  const path = unusedChild(source, common, child);
  const created = kind === "remote";
  try {
    return await withReservedChild(path, async (reservation) => {
      if (created) await createBranch(common, branch, tip, signal);
      return checkoutBranch({
        source,
        common,
        branch,
        tip,
        created,
        track: created,
        reservation,
        repository: { cloneRepository: identity }
      }, signal);
    });
  } catch (error) {
    if (!(error instanceof RefChanged)) throw error;
    throw new Refusal(`Branch changed or could not be locked: ${branch}. No checkout prepared.`);
  }
}
async function verifySelectedCheckout(source, snapshot, opts = {}) {
  if (snapshot.localRepository !== void 0) {
    await localRepository(source, snapshot.localRepository, opts.signal);
  } else if (snapshot.cloneRepository !== void 0) {
    if (!opts.verifyBare) throw new Error("verifyBare is needed to recheck a cloned repository");
    await opts.verifyBare(source, snapshot.cloneRepository, opts.signal);
  }
  return revalidateCheckout(source, snapshot.path, snapshot.branch, snapshot, opts.signal);
}

// src/git/origin.ts
var ORIGIN_TIMEOUT_MS2 = 1e4;
var OriginCheckFailed = class extends Refusal {
  name = "OriginCheckFailed";
};
var FETCH = [
  "fetch",
  "--no-prune",
  "--no-prune-tags",
  "--no-tags",
  "--no-recurse-submodules",
  "--no-auto-maintenance",
  "--refmap="
];
async function listClonedBranches(source, identity, opts) {
  const { timeoutMs = ORIGIN_TIMEOUT_MS2, signal } = opts;
  const common = await verifiedBare(source, identity, signal);
  const fresh = /* @__PURE__ */ new Set();
  let notice = "";
  try {
    const gitDir = "--git-dir=" + common;
    const { stdout } = await gitChecked([
      ...await noHooks(gitDir, { signal }),
      gitDir,
      ...FETCH,
      "--porcelain",
      "--verbose",
      "origin",
      ORIGIN_FETCH
    ], { timeoutMs, allowTransport: true, signal });
    for (const line of stdout.split("\n")) if (line) fresh.add(line.slice(line.lastIndexOf(" ") + 1));
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    notice = `Fetch from origin failed: ${error.message.replace(/\.$/, "")}. Showing local branches and last known (cached) origin refs.`;
  }
  const rows = await branchRows({
    container: source,
    common,
    scope: "clone",
    identity,
    fresh,
    baseName: opts.baseName,
    roots: opts.roots,
    signal
  });
  if (rows.every((row) => row.choice.action === "unavailable")) notice = `${notice} No usable branch refs.`.trim();
  return { container: source, relative: ".", identity, notice, rows };
}
function fetchedCommits(gitDir, name, source) {
  const label = Buffer.from(`branch '${name}' of `).toString("latin1");
  const commits = [];
  for (const line of readFileSync3(join13(gitDir, "FETCH_HEAD"), "latin1").split("\n")) {
    const [, commit, description] = /^([0-9a-f]+)\t[^\t]*\t(.*)$/s.exec(line) ?? [];
    if (commit === void 0 || !description.startsWith(label)) continue;
    if (source === void 0 || description.slice(label.length) === source) commits.push(commit);
  }
  return commits;
}
async function originFetchLabel(common, signal) {
  const { stdoutBytes } = await gitChecked(["--git-dir=" + common, "remote", "get-url", "origin"], { signal });
  return stdoutBytes.toString("latin1").replace(/\n$/, "").replace(/^(.*?:\/\/)[^/]*@/s, "$1").replace(/^[^:/]*@(?=[^:/]*:(?!\/\/))/, "").replace(/\/+$/, "").replace(/\.git$/, "");
}
async function fetchedFromOrigin(common, name, commit, signal) {
  const source = await originFetchLabel(common, signal);
  let checkouts = [];
  try {
    checkouts = readdirSync3(join13(common, "worktrees")).map((entry2) => join13(common, "worktrees", entry2));
  } catch {
  }
  return [common, ...checkouts].some((gitDir) => {
    try {
      return fetchedCommits(gitDir, name, source).includes(commit);
    } catch {
      return false;
    }
  });
}
async function cachedOriginTip(common, name, specs, mapped, signal) {
  const mappings = specs.filter((spec) => !spec.startsWith("^")).map((spec) => {
    const [from = "", to = ""] = spec.replace(/^\++/, "").split(":");
    return { from, to };
  });
  for (const ref of /* @__PURE__ */ new Set([mapped, originMapping(name, specs, { allowShorthand: true }), ORIGIN + name])) {
    if (!ref?.startsWith("refs/")) continue;
    const cached = await exactRef(common, ref, signal);
    if (!cached || cached.reason) continue;
    const ambiguous2 = mappings.some(({ from, to }) => ![null, HEADS2 + name].includes(mapRef(ref, to, from)));
    if (ambiguous2 && !await fetchedFromOrigin(common, name, cached.oid, signal)) continue;
    return { commit: cached.oid, trackingNote: ref === mapped ? "" : TRACKING_NOTE };
  }
  return null;
}
async function freshOriginTip(common, name, timeoutMs, signal) {
  const ref = HEADS2 + name;
  const contact = { timeoutMs, allowTransport: true, signal };
  let scratch2;
  try {
    const advertised = await gitChecked(["-C", common, "--git-dir=" + common, "ls-remote", "--refs", "origin", ref], contact);
    if (!advertised.stdout.split("\n").some((line) => line.slice(line.indexOf("	") + 1) === ref)) return null;
    const { TMPDIR } = process.env;
    scratch2 = mkdtempSync2(join13(TMPDIR?.startsWith("/") ? TMPDIR : "/tmp", "rex-sesessionist-fetch-"));
    writeFileSync3(join13(scratch2, "commondir"), common + "\n");
    writeFileSync3(join13(scratch2, "HEAD"), "ref: refs/heads/unborn\n");
    const gitDir = "--git-dir=" + scratch2;
    const options = await noHooks("--git-dir=" + common, { signal });
    await gitChecked([...options, "-C", common, gitDir, ...FETCH, "origin", ref], contact);
    const [commit, ...others] = fetchedCommits(scratch2, name);
    if (commit === void 0 || others.length > 0) throw new Refusal("Fetched ref did not match the advertised branch.");
    return (await gitChecked([gitDir, "rev-parse", "--verify", commit + "^{commit}"], { signal })).stdout.trim();
  } catch (error) {
    const expected = error instanceof Refusal || error?.syscall !== void 0;
    if (!expected) throw error;
    throw new OriginCheckFailed(`Couldn't check origin for ${name}. The remote branch may exist or may have changed since the last fetch.`);
  } finally {
    if (scratch2 !== void 0) rmSync3(scratch2, { recursive: true, force: true });
  }
}
async function rememberFetchedTip(common, ref, previous, commit, mapped, signal) {
  try {
    if (previous?.reason) throw new RefChanged(ref);
    const from = previous?.oid ?? "0".repeat(commit.length);
    await withLockedRef(common, ref, { update: commit, from }, async () => null, signal);
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    const outcome2 = error instanceof RefUnconfirmed ? error.message : `Could not update ${ref}; existing refs were left alone.`;
    return outcome2 + " Tracking will be configured by name.";
  }
  return ref === mapped ? "" : TRACKING_NOTE;
}
async function localStart(repository, signal) {
  const commitOf = async (args, revision) => (await gitChecked([...args, "rev-parse", "--verify", revision + "^{commit}"], { signal })).stdout.trim();
  const { common, selectedCheckout } = repository;
  if (selectedCheckout !== void 0) {
    return { commit: await commitOf(["-C", selectedCheckout], "HEAD"), basis: "selected checkout " + basename10(selectedCheckout) };
  }
  const gitDir = "--git-dir=" + common;
  const head = (await gitChecked([gitDir, "symbolic-ref", "HEAD"], { signal })).stdout.replace(/\n$/, "");
  if (!head.startsWith(HEADS2)) throw new Refusal("Cannot resolve the default branch.");
  return { commit: await commitOf([gitDir], head), basis: head.slice(HEADS2.length) };
}
async function previewNamedBranch(source, name, opts) {
  const { baseName, roots, offline = false, timeoutMs = ORIGIN_TIMEOUT_MS2, signal } = opts;
  const repository = await localRepository(source, opts.identity, signal);
  const { container, common } = repository;
  const rows = await branchRows({ ...repository, scope: "local", baseName, roots, signal });
  const row = rows.find((candidate) => candidate.name === name);
  if (row) return { kind: "listed", row };
  const gitDir = "--git-dir=" + common;
  if (name.includes("\0") || (await gitChecked([gitDir, "check-ref-format", "--branch", name], { signal })).stdout !== name + "\n") {
    throw new Refusal("Enter a literal branch name.");
  }
  const branch = { name, path: join13(container, checkoutName(name)) };
  const local = async (detail) => ({ kind: "new", proposal: { ...branch, ...await localStart(repository, signal), detail, trackingNote: "", track: false } });
  const tracking = (commit2, basis, trackingNote) => ({ kind: "new", proposal: { ...branch, commit: commit2, basis, detail: "Create local tracking branch.", trackingNote, track: true } });
  const remotes = (await gitChecked([gitDir, "remote"], { signal })).stdout.split("\n");
  if (!remotes.includes("origin")) return local("No origin configured; creating a local branch.");
  const specs = await fetchSpecs(common, signal);
  const mapped = originMapping(name, specs);
  if (offline) {
    const cached = await cachedOriginTip(common, name, specs, mapped, signal);
    if (cached) return tracking(cached.commit, `origin/${name} (last fetched)`, cached.trackingNote);
    return local("Continuing offline with no last fetched tip; creating a local branch.");
  }
  const ref = mapped?.startsWith("refs/remotes/") ? mapped : ORIGIN + name;
  const previous = await exactRef(common, ref, signal);
  const commit = await freshOriginTip(common, name, timeoutMs, signal);
  if (commit === null) return local("No exact branch on origin; creating a local branch.");
  return tracking(commit, "origin/" + name, await rememberFetchedTip(common, ref, previous, commit, mapped, signal));
}
async function createNamedCheckout(source, identity, proposal, child, signal) {
  const { name, commit } = proposal;
  const repository = await localRepository(source, identity, signal);
  const { container, common, relative } = repository;
  await requireComponent(common, commit, relative, name, signal);
  if ((await registeredCheckouts(common, signal)).some((checkout2) => checkout2.branch === name)) {
    throw new Refusal(`A checkout is already registered for ${name}`);
  }
  const path = unusedChild(container, common, child);
  return withReservedChild(path, async (reservation) => {
    await createBranch(common, name, commit, signal);
    return checkoutBranch({
      source,
      common,
      branch: name,
      tip: commit,
      created: true,
      track: proposal.track,
      reservation,
      repository: { localRepository: repository.identity }
    }, signal);
  });
}

// src/ui/worktree.ts
function createWorktreeChooser(app, draft, { rows, summary }) {
  const view = viewDraft(app, draft);
  const key2 = (row) => String(rows.indexOf(row));
  const steps = [...draft.asked ?? [], "worktree"];
  const allUsable = rows.some(({ kind }) => kind === "checkout") && rows.every(({ unavailable }) => unavailable === void 0);
  function details2(row, query2) {
    if (row.kind !== "checkout") {
      const session = row.kind === "create" ? "" : row.sessionName;
      return view.details({ session, facts: [{ label: "Git", ink: [{ text: noteOf(row), tone: "dim" }] }] });
    }
    const { runningSessionId: runs, branch, commit, unavailable, snapshot } = row;
    const found = matched2(row, query2);
    const before2 = wordsBefore(row);
    const git2 = markMatches([{ text: row.state.slice(0, before2), tone: "dim" }, { text: row.state.slice(before2), tone: "branch" }], found?.state);
    return view.details({
      ...runs === void 0 ? { session: row.sessionName } : view.runningSession(runs),
      folder: snapshot?.target ?? row.target,
      found: found?.target,
      branch,
      facts: [{ label: "Git", ink: [...git2, { text: commit ? ` at ${commit}` : "", tone: "dim" }] }],
      ...unavailable !== void 0 && { why: [{ text: row.status, tone: "wrong" }] }
    });
  }
  function sentence2(row) {
    const name = { text: view.baseName, bold: true };
    if (row.kind === "create") return [verb("Choose a branch"), word("for"), name];
    if (row.kind === "open-directly") return [verb("Start "), name, ...view.inFolder(), ...view.withLayout()];
    if (row.unavailable !== void 0) return [verb("Explain "), { text: row.leaf, bold: true }];
    if (row.runningSessionId !== void 0) return view.switchTo(row.runningSessionId);
    const where = row.branch === void 0 ? [word("in"), { text: row.leaf, bold: true }] : [word("on"), { text: row.branch, tone: "branch", bold: true }];
    return [verb("Start "), name, ...where, ...view.withLayout()];
  }
  const list2 = createList({
    ghost: () => "Which worktree?",
    rows: (query2) => rows.filter((row) => matched2(row, query2) !== void 0),
    rowKey: key2,
    gapBetween: (above, below) => above.kind === "checkout" && below.kind !== "checkout",
    shortcuts: ["escape"],
    frame: {
      row: rowInk2,
      around: ({ row, rows: shown, query: query2, press }) => ({
        rail: view.rail("worktree", press, row?.kind === "checkout" ? [{ text: row.leaf, tone: "branch" }] : void 0),
        note: [{ text: plural(shown.length, "item"), tone: "faint" }],
        rest: row && restOf(row.leaf, query2),
        notices: allUsable ? [] : [[{ text: summary, tone: "soft" }]],
        details: row && details2(row, query2),
        enter: row && sentence2(row),
        hints: BACK
      })
    }
  });
  let last = rows.find((row) => row.selected);
  return {
    keys: list2.keys,
    view: list2.view,
    close: list2.close,
    open(done) {
      list2.setQuery("", last && key2(last));
      list2.open((result) => {
        if (result.row?.kind === "checkout") last = result.row;
        done(result.key === "enter" ? result.row : stepBack(steps, "worktree", result.key));
      });
    }
  };
}
function matched2(row, query2) {
  const place = matchFilter(query2, row.leaf, row.kind === "checkout" ? row.target : void 0);
  if (place !== void 0) return { leaf: place.inName, target: place.inPath };
  if (row.kind !== "checkout") return void 0;
  const state = matchFilter(query2, row.state);
  if (state !== void 0) return { state: state.inName };
  const does = matchFilter(query2, row.unavailable === void 0 ? row.label : "Unavailable");
  return does === void 0 ? void 0 : {};
}
var noteOf = ({ kind, branch, state }) => kind === "create" ? "from a branch" : branch ?? state;
var wordsBefore = ({ branch }) => branch === void 0 ? 0 : ON_BRANCH.length;
function rowInk2(row, query2) {
  const found = matched2(row, query2);
  if (row.kind !== "checkout") {
    const icon = row.kind === "create" ? { text: ICONS.plus, tone: "hot" } : { text: ICONS.folder, tone: "dim" };
    return { icon, name: markMatches([{ text: row.leaf }], found?.leaf), note: [{ text: noteOf(row), tone: "dim" }] };
  }
  const hits = new Set([...found?.state ?? /* @__PURE__ */ new Set()].map((at) => at - wordsBefore(row)));
  return checkoutInk(
    row.leaf,
    found?.leaf,
    markMatches([{ text: noteOf(row), tone: "branch" }], hits),
    { runs: row.runningSessionId !== void 0, refused: row.unavailable !== void 0 }
  );
}
var checkoutInk = (name, hits, note, { runs, refused: refused2, isNew: isNew2 = false }) => ({
  icon: runs ? { text: "●", tone: "live" } : refused2 ? { text: "○" } : isNew2 ? { text: ICONS.branch, tone: "branch" } : { text: ICONS.folder, tone: "dim" },
  name: markMatches([{ text: name }], hits),
  note,
  mark: refused2 ? { text: "✕", tone: "wrong" } : void 0,
  refused: refused2
});

// src/ui/branches.ts
var itemKey = (item) => item.kind !== "new" ? item.name : item.name === void 0 ? ":ask" : ":new";
function createBranchList(app, repository, { last, names } = {}) {
  const { notice, rows } = repository.listing;
  const view = viewDraft(app, repository);
  function itemsFor(query2) {
    const found = rows.filter((row) => matched3(row, query2) !== void 0);
    const name = trimSpaces(query2);
    if (!names) return found;
    if (name === "") return [...found, { kind: "new" }];
    if (rows.some((row) => row.name === name) || name.includes(" ") && found.length > 0) return found;
    return [{ kind: "new", name }, ...found];
  }
  const list2 = createList({
    ghost: () => names ? "Which branch? A new name makes a new one" : "Which branch?",
    query: last?.kind === "new" ? last.name ?? "" : "",
    ...last !== void 0 && { highlight: itemKey(last) },
    rows: itemsFor,
    start(items, query2) {
      const text2 = trimSpaces(query2);
      const same = withoutCase(text2);
      const ways = [(name) => name === text2, (name) => withoutCase(name) === same, (name) => withoutCase(name).includes(same)];
      for (const fits of ways) {
        const at = items.findIndex((item) => item.kind !== "new" && fits(item.name));
        if (at >= 0) return at;
      }
      return 0;
    },
    rowKey: itemKey,
    gapBetween: (above, below) => above.kind === "new" !== (below.kind === "new"),
    shortcuts: ["escape"],
    frame: {
      row: (item, query2) => item.kind === "new" ? nameInk(item) : rowInk3(item, matched3(item, query2)),
      around: ({ row: item, rows: items, query: query2, press }) => ({
        rail: view.rail("worktree", press, item?.name === void 0 ? void 0 : [{ text: display(item.name), tone: "branch" }]),
        note: [{ text: plural(items.filter(({ kind }) => kind !== "new").length, "item"), tone: "faint" }],
        rest: item?.name === void 0 ? void 0 : restOf(display(item.name), query2),
        notices: notice.split("\n").filter(Boolean).map((line) => [{ text: display(line), tone: "wrong" }]),
        ...item && (item.kind === "new" ? aboutName(view, repository, item.name) : aboutRow(view, item)),
        hints: BACK
      })
    }
  });
  return {
    keys: list2.keys,
    view: list2.view,
    close: list2.close,
    open: (done) => list2.open(({ key: key2, row }) => done(key2 === "enter" ? row : wayBack(key2)))
  };
}
var matched3 = ({ name }, query2) => matchFilter(query2, display(name), void 0, { icon: false })?.inName;
var rowInk3 = ({ name, date, choice: { action } }, hits) => checkoutInk(display(name), hits, [{ text: age(date), tone: "dim" }], { runs: action === "switch", refused: action === "unavailable", isNew: action === "create" });
var nameInk = ({ name }) => ({
  icon: { text: ICONS.plus, tone: "hot" },
  name: [{ text: name === void 0 ? "Enter branch name…" : display(name) }],
  note: name === void 0 ? [] : [{ text: "new branch", tone: "dim" }]
});
var UNITS = [["year", 31556952], ["month", 2629746], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
function age(date) {
  if (date === 0) return "";
  const seconds = Date.now() / 1e3 - date;
  const [unit, length] = UNITS.find(([, length2]) => seconds >= length2) ?? [];
  return length === void 0 ? "just now" : `${plural(Math.floor(seconds / length), unit)} ago`;
}
var branchInk = (name) => ({ text: display(name), tone: "branch", bold: true });
var branchFact = (name, ...notes) => ({ label: "Branch", ink: [
  { text: display(name), tone: "branch" },
  ...notes.filter(Boolean).map((note) => ({ text: `  ${display(note)}`, tone: "dim" }))
] });
function aboutRow(view, row) {
  const { name, target: folder, sessionName: session, choice, detail, trackingNote, date, subject } = row;
  const refusal3 = choice.action === "unavailable" ? choice.label : void 0;
  const enter = () => {
    switch (choice.action) {
      case "unavailable":
        return [verb("Explain "), branchInk(name)];
      case "switch":
        return view.switchTo(choice.sessionId);
      case "launch":
        return [verb("Open the worktree"), word("of"), branchInk(name), ...view.withLayout()];
      case "create":
        return [verb("Create a worktree"), word("of"), branchInk(name), ...view.withLayout()];
    }
  };
  return {
    details: view.details({
      ...choice.action === "switch" ? view.runningSession(choice.sessionId) : { session },
      folder,
      branch: name,
      // Most refusals say it already.
      facts: [
        branchFact(name, refusal3?.includes(detail) ? "" : detail, trackingNote),
        { label: "Commit", ink: [{ text: [age(date), display(subject)].filter(Boolean).join(" · "), tone: "dim" }] }
      ],
      ...refusal3 !== void 0 && { why: [{ text: refusal3, tone: "wrong" }] }
    }),
    enter: enter()
  };
}
var targetOf = ({ listing: { container, relative } }, child) => join14(`${container}/${child}`, relative);
function aboutName(view, repository, name = "") {
  const next2 = { label: "Commit", ink: [{ text: "looked up next", tone: "faint" }] };
  if (name === "") {
    return {
      details: view.details({ session: "", facts: [{ label: "Branch", ink: [{ text: "Choose a branch by exact name", tone: "dim" }] }, next2] }),
      enter: [verb("Enter a branch's exact name")]
    };
  }
  const child = checkoutName(name);
  return {
    details: view.details({
      session: finalSessionName(repository.baseName, child),
      folder: targetOf(repository, child),
      branch: name,
      facts: [branchFact(name, "new branch"), next2]
    }),
    enter: [verb("Review the new branch "), branchInk(name)]
  };
}
async function takeBranch(app, repository, row) {
  const { name: branch, path, kind, trackingNote: note, choice, snapshot } = row;
  if (choice.action !== "create") return accept(app, repository, choice, snapshot);
  const { scope, source, listing: { identity } } = repository;
  return createCheckout(app, repository, { branch, note, child: basename11(path) }, (child, signal) => scope === "local" ? createLocalCheckout(source, identity, branch, child, signal) : createClonedCheckout(source, identity, branch, child, { verifyBare: verifiedBare, kind, signal }));
}
async function takeNewBranch(app, repository, name) {
  if (name !== void 0) {
    const taken = await takeName(app, repository, name);
    return taken === "again" ? "back" : taken;
  }
  let text2 = "";
  for (; ; ) {
    const { key: key2, query: query2 } = await app.show(createBranchField(app, repository, text2));
    if (key2 !== "enter") return wayBack(key2);
    text2 = query2;
    const taken = await takeName(app, repository, query2);
    if (taken !== "again") return taken;
  }
}
async function takeName(app, repository, branch) {
  const { source, listing: { identity } } = repository;
  const found = await preview2(app, repository, branch);
  if (found === void 0) return "again";
  if (found.kind === "listed") {
    const { row } = found;
    if (row.choice.action === "unavailable") {
      await app.explain(row.choice.explanation);
      return "again";
    }
    const answer2 = await app.show(createReview(app, repository, branch, (view) => ({ lead: [{ text: "Existing local branch " }, branchInk(branch)], ...aboutRow(view, row) })));
    return answer2 === "enter" ? takeBranch(app, repository, row) : answer2 === "back" ? "again" : answer2;
  }
  const { proposal } = found;
  const answer = await app.show(createReview(app, repository, branch, (view) => ({
    lead: [{ text: "New branch " }, branchInk(branch)],
    details: proposalDetails(view, repository, proposal),
    enter: [verb("Create branch "), branchInk(branch), { text: " and its worktree", tone: "dim" }, ...view.withLayout()]
  })));
  if (answer !== "enter") return answer === "back" ? "again" : answer;
  return createCheckout(
    app,
    repository,
    { branch, note: proposal.trackingNote, child: basename11(proposal.path) },
    (child, signal) => createNamedCheckout(source, identity, proposal, child, signal)
  );
}
async function preview2(app, { source, baseName, listing: { identity } }, name) {
  const at = { identity, baseName, roots: rootsOf(app) };
  const local = await gitWork(app, `Listing branches of ${source}…`, (signal) => listLocalBranches(source, { ...at, signal }));
  if (local instanceof Refusal) return app.fail([`Couldn't list branches of ${source}.`, local.message]);
  const row = local.rows.find((branch) => branch.name === name);
  if (row) return { kind: "listed", row };
  let offline = false;
  for (let attempt2 = 1; ; attempt2++) {
    const found = await gitWork(
      app,
      `Checking starting point for ${name}…`,
      (signal) => previewNamedBranch(source, name, { ...at, offline, signal }),
      { announced: true }
    );
    if (!(found instanceof Refusal)) return found;
    if (!(found instanceof OriginCheckFailed)) {
      await app.explain(found.message);
      return void 0;
    }
    const next2 = await app.show(createConfirm(
      [found.message, `Failed attempt: ${attempt2}`],
      [{ value: "retry", label: "Retry" }, { value: "offline", label: "Continue offline" }]
    ));
    if (next2 === void 0) return void 0;
    offline = next2 === "offline";
  }
}
async function createCheckout(app, repository, at, create4) {
  const { branch } = at;
  let { child } = at;
  for (; ; ) {
    const made = await gitWork(app, `Preparing worktree for ${branch}…`, (signal) => create4(child, signal));
    if (!(made instanceof Refusal)) return acceptPrepared(app, repository, branch, made);
    if (made instanceof PreflightRefused) {
      await app.explain(made.message);
      return "chooser";
    }
    if (!(made instanceof ChildNameConflict)) return app.fail([`Couldn't prepare worktree for ${branch}.`, made.message]);
    const { key: key2, query: query2 } = await app.show(createDirectoryField(app, repository, { ...at, child, problem: made.message }));
    if (key2 !== "enter") return wayBack(key2);
    child = query2;
  }
}
async function acceptPrepared(app, repository, branch, { destination: destination2, snapshot }) {
  const choice = checkoutChoice(destination2, rootsOf(app));
  if (choice.action === "switch") {
    const { sessionId: id } = choice;
    const answer = await app.show(createReview(app, repository, branch, (view) => ({
      lead: [{ text: "Prepared " }, branchInk(branch), { text: ", where a session already runs" }],
      details: view.details({ ...view.runningSession(id), folder: destination2.target, branch, facts: [branchFact(branch)] }),
      enter: view.switchTo(id)
    })));
    if (answer !== "enter") return answer;
  }
  return accept(app, repository, choice, snapshot);
}
async function accept(app, { source }, choice, snapshot) {
  if (choice.action === "unavailable") {
    await app.explain(choice.explanation);
    return "back";
  }
  const bound = snapshot;
  if (choice.action === "launch") return { kind: "checkout", snapshot: bound };
  return app.hooks.switchToRunning(app, {
    sessionId: choice.sessionId,
    verify: async (signal) => void await verifySelectedCheckout(source, bound, { verifyBare: verifiedBare, signal })
  });
}
var rootsOf = ({ snapshot }) => sessionRoots(snapshot.associations, snapshot.running);
async function gitWork(app, hint, work, { announced = false } = {}) {
  const waited = await app.wait({
    hint: display(hint),
    ...announced && { delayMs: 0 },
    unwinds: true,
    task: (signal) => work(signal).catch((error) => {
      if (error instanceof Refusal) return error;
      throw error;
    })
  });
  if (waited.dismissed) return app.dismiss();
  return waited.value;
}
function proposalDetails(view, repository, proposal) {
  const { name, path, basis, commit, detail, trackingNote } = proposal;
  const child = basename11(path);
  return view.details({
    session: finalSessionName(repository.baseName, child),
    folder: targetOf(repository, child),
    branch: name,
    facts: [branchFact(name, detail, trackingNote), { label: "Start", ink: [{ text: display(`${basis} at ${commit}`), tone: "dim" }] }]
  });
}
function createReview(app, repository, branch, says) {
  const view = viewDraft(app, repository);
  const { lead, ...said } = says(view);
  const list2 = createList({
    shortcuts: ["escape"],
    enterWithoutRow: true,
    frame: { field: false, around: ({ press }) => ({ rail: view.rail("worktree", press, [{ text: display(branch), tone: "branch" }]), lead, ...said, hints: BACK }) }
  });
  return {
    keys: list2.keys,
    view: list2.view,
    close: list2.close,
    open: (done) => list2.open(({ key: key2 }) => done(key2 === "enter" ? key2 : wayBack(key2)))
  };
}
function createBranchField(app, repository, text2) {
  const view = viewDraft(app, repository);
  return createList({
    query: text2,
    ghost: () => "Enter the exact branch name",
    shortcuts: ["escape"],
    enterWithoutRow: true,
    frame: { around({ query: query2, press }) {
      const row = repository.listing.rows.find(({ name }) => name === query2);
      return {
        rail: view.rail("worktree", press, query2 ? [{ text: display(query2), tone: "branch" }] : void 0),
        details: (row ? aboutRow(view, row) : aboutName(view, repository, query2)).details,
        enter: query2 ? [verb("Look up "), branchInk(query2)] : [verb("Explain"), word("what a branch's name can be")],
        hints: BACK
      };
    } }
  });
}
function createDirectoryField(app, repository, { branch, note, child, problem }) {
  const view = viewDraft(app, repository);
  const { baseName, listing: { container } } = repository;
  return createList({
    query: child,
    ghost: () => "A name for the worktree's folder",
    shortcuts: ["escape"],
    enterWithoutRow: true,
    frame: { around({ query: query2, press }) {
      const folder = targetOf(repository, query2);
      return {
        rail: view.rail("worktree", press, [{ text: display(branch), tone: "branch" }]),
        lead: [{ text: `${view.shortPath(container)}/`, tone: "dim", path: true }],
        notices: problem.split("\n").map((line) => [{ text: display(line), tone: "wrong" }]),
        details: view.details({ session: query2 && finalSessionName(baseName, query2), folder, branch, facts: [branchFact(branch, note)] }),
        enter: [verb("Create a worktree"), word("of"), branchInk(branch), ...view.inFolder(folder), ...view.withLayout()],
        hints: BACK
      };
    } }
  });
}

// src/app/hooks/branches.ts
async function createWorktree(app, draft) {
  const { source, baseName } = draft;
  const roots = sessionRoots(app.snapshot.associations, app.snapshot.running);
  let identity;
  let last;
  for (; ; ) {
    const listing = await gitWork(
      app,
      `Listing branches of ${source}…`,
      (signal) => listLocalBranches(source, { baseName, roots, signal, ...identity !== void 0 && { identity } })
    );
    if (listing instanceof Refusal) return app.fail([`Couldn't list branches of ${source}.`, listing.message]);
    identity = listing.identity;
    const repository = { ...draft, scope: "local", listing };
    const chosen = await app.show(createBranchList(app, repository, { names: true, last }));
    if (typeof chosen === "string") return chosen;
    const taken = chosen.kind === "new" ? await takeNewBranch(app, repository, chosen.name) : await takeBranch(app, repository, chosen);
    if (taken === "chooser") return "back";
    if (taken !== "back") return taken;
    last = chosen;
  }
}

// src/app/hooks/clone.ts
import { basename as basename13, dirname as dirname8 } from "node:path";

// src/ui/clone-form.ts
import { basename as basename12 } from "node:path";
var FIELDS = ["repository", "layout", "name"];
var HOST = "github.com/";
var HOSTS = /^\s*(?:(?:(?:https?:\/\/)?(?:www\.)?github\.com(?::443)?|ssh:\/\/git@github\.com(?::22)?)\/|git@github\.com:)?/i;
var editing3 = createTextEditing();
var MOVES2 = { tab: 1, down: 1, "ctrl+n": 1, "shift+tab": -1, up: -1, "ctrl+p": -1 };
var startsWith = (name, typed) => [name, name.replace(/^[^\p{L}\p{N}]+/u, "")].some((text2) => (literalFit(nameOf(text2), partOf(typed))?.close ?? LOOSE) <= START);
var LABELS = { repository: "Repository", layout: "Layout", name: "Session name" };
var SPACINGS = [[1, 1], [1, 0], [0, 1]];
var BOX_MARGINS = 1 + ICON_COLUMNS + 2;
var next = (all, now, by) => all[(all.indexOf(now) + by + all.length) % all.length];
var NO_LAYOUTS = "No layouts are defined. Clone from GitHub needs a layout to launch.";
var textOf = (value) => ({ value, cursor: value.length });
function createCloneForm(app, presetId) {
  const { context: { definitions: { presets }, home }, snapshot: { labels } } = app;
  const layouts = presetRows2(presets);
  const view = viewDraft(app, {});
  const pane = createFrame2();
  let now = "repository";
  let repository = textOf("");
  let address = addressOf("");
  const called = (id) => layouts.find((row) => row.id === id);
  let layout2 = called(presetId) ?? called("code") ?? layouts[0];
  let name = textOf("");
  let named = false;
  let letters = "";
  let told = false;
  let hidden = 0;
  let above = 0;
  let wheeled2 = false;
  let done;
  function addressOf(text2) {
    try {
      return parseAddress(text2, home);
    } catch (error) {
      if (error instanceof Refusal) return error;
      throw error;
    }
  }
  const known = () => address instanceof Refusal ? void 0 : address;
  const repositoryName = () => basename12(known()?.destination ?? "");
  const sessionName = () => name.value || repositoryName();
  function check2(field2) {
    switch (field2) {
      case "repository": {
        if (!(address instanceof Refusal)) return {};
        const text2 = repository.value.trim() !== "" ? "Not a GitHub address" : told ? "Which repository?" : void 0;
        return { problem: address.message, ...text2 !== void 0 && { note: { text: text2, tone: "wrong", matters: true } } };
      }
      case "layout":
        return layout2 ? { note: { text: layoutSize(presets[layout2.id].tabs), tone: "dim" } } : { problem: NO_LAYOUTS };
      case "name": {
        if (sessionName() === "") return {};
        const { invalid, taken } = checkName(sessionName(), labels);
        if (invalid !== void 0) return { problem: invalid, note: { text: invalid, tone: "wrong", matters: true } };
        return { note: taken === void 0 ? { text: "✓ free", tone: "soft" } : { text: taken, tone: "dim", matters: true } };
      }
    }
  }
  function follow() {
    if (!named) name = textOf(repositoryName());
  }
  function goOn() {
    const wrong = FIELDS.find((field2) => check2(field2).problem !== void 0);
    if (wrong === void 0) {
      return done?.({ address: known(), presetId: layout2.id, baseName: checkName(sessionName(), labels).name });
    }
    focus(wrong);
    told = true;
  }
  function edit(text2) {
    const before2 = now === "repository" ? repository : name;
    if (text2.value === before2.value) return void (before2.cursor = text2.cursor);
    told = false;
    if (now === "repository") {
      const [{ length }] = HOSTS.exec(text2.value);
      repository = { value: text2.value.slice(length), cursor: Math.max(0, text2.cursor - length) };
      address = addressOf(repository.value);
      follow();
    } else {
      name = text2;
      named = text2.value !== "" && text2.value !== repositoryName();
    }
  }
  function focus(field2) {
    now = field2;
    wheeled2 = false;
    letters = "";
    follow();
  }
  function choose(row) {
    layout2 = row;
    focus("layout");
  }
  function chooseBy(letter) {
    for (const typed2 of [letters + letter, letter]) {
      const found = typed2.trim() === "" ? void 0 : layouts.find((row) => startsWith(row.name, typed2)) ?? layouts.find((row) => startsWith(row.id, typed2));
      if (found === void 0) continue;
      layout2 = found;
      letters = typed2;
      return;
    }
  }
  function scroll(action) {
    const by = action === "scroll-down" ? 1 : action === "scroll-up" ? -1 : 0;
    above += by;
    wheeled2 ||= by !== 0;
    return by !== 0;
  }
  function keys(key2) {
    if (matchesShortcut(key2, "ctrl+c")) return false;
    if (pane.keys(key2)) return true;
    if (key2.mouse) return scroll(key2.mouse.action);
    wheeled2 = false;
    const by = Object.entries(MOVES2).find(([shortcut]) => matchesShortcut(key2, shortcut))?.[1];
    if (by !== void 0) return focus(next(FIELDS, now, by)), true;
    if (matchesShortcut(key2, "escape")) return done?.(void 0), true;
    if (key2.name === "enter") return goOn(), true;
    if (now === "layout") {
      const by2 = matchesShortcut(key2, "right") ? 1 : matchesShortcut(key2, "left") ? -1 : 0;
      if (by2 !== 0 && layout2) choose(next(layouts, layout2, by2));
      else if (key2.name === "char" && !key2.ctrl && !key2.alt) chooseBy(key2.text);
      else return false;
      return true;
    }
    const edited = editing3.edit(now === "repository" ? repository : name, key2);
    if (edited === null) return false;
    edit(edited);
    return true;
  }
  function sentence2() {
    if (!known() || !layout2) return [];
    if (check2("name").problem !== void 0) return [verb("Explain"), word("why this can't be a name")];
    return [verb("Choose where"), word("to clone"), { text: repositoryName(), bold: true }];
  }
  function rail() {
    const has = { repository: known() !== void 0, layout: layout2 !== void 0, name: sessionName() !== "" };
    const fields = FIELDS.map((id) => ({ name: STEP_NAMES[id], state: id === now ? "now" : has[id] ? "done" : "next", press: () => focus(id) }));
    const later = ["folder", "worktree"].map((id) => ({ name: STEP_NAMES[id], state: "next" }));
    return [{ heading: "New clone", steps: [...fields, ...later] }];
  }
  function why(columns) {
    const problem = (told ? FIELDS : ["name"]).map((field2) => check2(field2).problem).find((said) => said !== void 0);
    if (problem !== void 0) return [{ text: problem, tone: "wrong" }];
    const { note } = check2("name");
    return columns < DETAILS_FROM && note?.matters ? [note] : void 0;
  }
  function draw(frame) {
    const cloned = known();
    const { columns } = frame.rect;
    pane.draw(frame, {
      rail: columns >= RAIL_FROM ? rail() : [],
      // else the form says it all
      bar: { icon: ICONS.branch, lead: [{ text: "Clone from GitHub", bold: true }] },
      body: (pen, area) => drawForm(frame, pen, area),
      details: view.details({
        repository: cloned?.identity ?? "",
        folder: cloned?.destination,
        suggested: true,
        presetId: layout2?.id,
        session: printable(sessionName()),
        typed: true,
        facts: [{ label: "Worktree", ink: [{ text: "a branch, once it's cloned", tone: "dim" }] }],
        why: why(columns)
      }),
      enter: sentence2(),
      hints: [
        { keys: "tab", does: "next field", keep: 2 },
        ...now === "layout" && layouts.length > 1 ? [{ keys: "← →", does: "choose", keep: 3 }] : [],
        ...BACK
      ]
    });
  }
  function drawForm(frame, whole, area) {
    const at = { x: area.x + 1, columns: area.columns - 2 };
    const contents2 = {
      repository: typed(frame, area, repository, HOST, "owner/repo"),
      layout: layout2 ? chips(at.columns - BOX_MARGINS + 2, layout2) : words([{ text: NO_LAYOUTS, tone: "wrong" }], at.columns - BOX_MARGINS),
      name: typed(frame, area, name, "", repositoryName() || "the repository's")
    };
    const least = FIELDS.reduce((rows, field2) => rows + 1 + contents2[field2].rows, 0);
    const rowsWith = ([edge2, gap2]) => least + 2 * edge2 * FIELDS.length + gap2 * (FIELDS.length - 1);
    const spacing = SPACINGS.find((spacing2) => rowsWith(spacing2) <= area.rows) ?? [0, 0];
    const [edge, gap] = spacing;
    const heights = FIELDS.map((field2) => 1 + contents2[field2].rows + 2 * edge);
    const tops = heights.map((_, index) => heights.slice(0, index).reduce((rows, height) => rows + height + gap, 0));
    const top = tops[FIELDS.indexOf(now)];
    const all = rowsWith(spacing);
    above = Math.max(0, Math.min(above, all - area.rows));
    if (!wheeled2) {
      const row = top + 1 + edge + (contents2[now].row ?? 0);
      if (row - top < area.rows) above = scrollIntoView(above, top, area.rows, all);
      above = scrollIntoView(above, row, area.rows, all);
    }
    const pen = whole.within(area);
    FIELDS.forEach((field2, index) => {
      drawField(pen, { ...at, y: area.y + tops[index] - above, rows: heights[index] }, field2, contents2[field2], edge);
    });
  }
  function drawField(pen, at, field2, { rows, draw: draw2 }, edge) {
    const { x, y, columns } = at;
    const on = field2 === now;
    pen.hit(at, () => focus(field2));
    const { note } = check2(field2);
    const beside2 = note !== void 0 && widthOf(LABELS[field2]) + 2 + widthOf(note.text) <= columns;
    if (beside2) pen.put(x + columns - widthOf(note.text), y, [note]);
    const label = !beside2 && note?.matters ? note : { text: LABELS[field2], tone: "title", bold: true };
    pen.put(x, y, [label], { width: columns });
    const bg = pen.look.grey(on ? 0.13 : 0.06);
    const box = { x, y: y + 1, columns, rows: rows + 2 * edge };
    if (edge > 0) pen.boxes(box, pen.look.ground, [{ x: 0, y: 1, width: columns, height: 2 * box.rows - 2 }], bg);
    pen.fill({ ...box, y: box.y + edge, rows }, bg);
    if (on && !(field2 === "layout" && layout2)) pen.put(x + 1, box.y + edge, [{ text: "⚡", tone: "hot", bold: true }], { bg });
    draw2(pen, { x: x + 1 + ICON_COLUMNS, y: box.y + edge, columns: columns - BOX_MARGINS, rows }, bg, on);
  }
  function typed(frame, area, { value, cursor }, before2, ghost) {
    return { rows: 1, draw(pen, { x, y, columns }, bg, on) {
      const text2 = printable(value);
      const from = widthOf(before2 + text2) < columns ? pen.put(x, y, [{ text: before2, tone: "dim" }], { bg }) : x;
      const width = x + columns - from;
      if (text2 === "") pen.put(from, y, [{ text: ghost, tone: "faint" }], { bg, width });
      if (!on) return void pen.put(from, y, [{ text: text2 }], { bg, width });
      const start = scrollField(text2, cursor, width, hidden);
      hidden = start.hidden;
      pen.put(from, y, [{ text: text2.slice(start.from), tone: "strong", bold: true }], { bg, width, cut: true });
      if (inside2(area, { x, y })) frame.cursor = { x: from + widthOf(text2.slice(0, cursor)) - hidden, y, shape: "bar" };
    } };
  }
  function words(ink, columns) {
    const lines = wrapLine(ink, columns);
    return { rows: lines.length, draw: (pen, { x, y }, bg) => lines.forEach((line, row) => pen.put(x, y + row, line, { bg })) };
  }
  function chips(columns, chosen) {
    const lines = [[]];
    let x = 0;
    for (const row of layouts) {
      const width = Math.min(columns, widthOf(row.name) + 2);
      if (x + width > columns) {
        lines.push([]);
        x = 0;
      }
      lines.at(-1).push({ row, x, width });
      x += width + 1;
    }
    return {
      rows: lines.length,
      row: lines.findIndex((line) => line.some(({ row }) => row === chosen)),
      draw: (pen, room2, ground, on) => lines.forEach((line, index) => line.forEach(({ row, x: x2, width }) => {
        const chip = { x: room2.x - 1 + x2, y: room2.y + index, columns: width, rows: 1 };
        const bg = row !== chosen ? ground : pen.look.grey(on ? 0.3 : 0.2);
        const name2 = { text: row.name, tone: row === chosen ? "strong" : "soft", bold: row === chosen };
        const edge = (text2) => ({ text: on && row === chosen ? text2 : " ", tone: "hot", bold: true });
        pen.put(chip.x, chip.y, [edge("‹"), name2, edge("›")], { bg, width });
        pen.hit(chip, () => choose(row));
      }))
    };
  }
  return {
    keys,
    view: draw,
    open: (resolve5) => void (done = resolve5),
    close: () => void (done = void 0),
    focus
  };
}

// src/ui/clone.ts
var SSH_HINT = "For access or host verification errors, check your GitHub SSH setup outside the launcher.";
async function openDestination(app, address, destination2) {
  const found = await gitWork(
    app,
    `Checking ${displayPath(destination2)}…`,
    (signal) => inspectDestination(address.identity, destination2, app.context.home, signal)
  );
  if (found instanceof Refusal) {
    await app.explain(found.message, "Choose another destination.");
    return "back";
  }
  const { source, action } = found;
  if (action === "clone") {
    await clone(app, address, source);
    return { source, cloned: true };
  }
  const choice = await app.show(createConfirm(
    ["Repository already exists", displayPath(source)],
    [{ value: "use", label: "Use this folder" }, { value: "back", label: "Go back" }]
  ));
  return choice === "use" ? { source, cloned: false } : "back";
}
async function clone(app, { identity, ssh }, source) {
  const refusals = [];
  const waited = await app.wait({
    hint: `Cloning ${ssh}`,
    delayMs: 0,
    unwinds: true,
    task: (signal) => prepareClone(identity, source, signal).catch((error) => {
      if (!(error instanceof Refusal)) throw error;
      refusals.push(error);
    })
  });
  const [refusal3] = refusals;
  if (refusal3 !== void 0) {
    const finished = refusal3.message.startsWith(`Cloned to ${displayPath(source)}.`);
    return app.fail(finished || waited.dismissed ? [refusal3.message] : [`Couldn't clone ${ssh}.`, refusal3.message, SSH_HINT]);
  }
  if (waited.dismissed) return app.dismiss();
}
async function chooseCheckout(app, draft) {
  const { source, repository: identity, baseName } = draft;
  const roots = sessionRoots(app.snapshot.associations, app.snapshot.running);
  let last;
  for (; ; ) {
    const listing = await gitWork(
      app,
      `Fetching ${identity} from origin… (up to 10 seconds)`,
      (signal) => listClonedBranches(source, identity, { baseName, roots, signal }),
      { announced: true }
    );
    if (listing instanceof Refusal) return app.fail([`Couldn't list branches of ${source}.`, listing.message]);
    const sole = soleUsableRow(listing.notice, listing.rows);
    const repository = { ...draft, scope: "clone", listing };
    const row = sole ?? await app.show(createBranchList(app, repository, { last }));
    if (typeof row === "string") return row;
    const taken = await takeBranch(app, repository, row);
    if (taken !== "back" && taken !== "chooser") return taken;
    if (sole) return "back";
    last = row;
  }
}

// src/app/hooks/clone.ts
var STEPS = [...FIELDS, "folder"];
async function startClone(app, presetId) {
  const form = createCloneForm(app, presetId);
  let place;
  for (; ; ) {
    const request = await app.show(form);
    if (request === void 0) return "back";
    const { identity, destination: destination2 } = request.address;
    if (place?.identity !== identity) place = { identity, state: { folder: dirname8(destination2), text: "" }, made: /* @__PURE__ */ new Set() };
    const to = await chooseFolder2(app, request, place);
    const field2 = FIELDS.find((id) => id === to);
    if (field2 !== void 0) form.focus(field2);
  }
}
async function chooseFolder2(app, { address, presetId, baseName }, { state, made }) {
  const { identity: repository } = address;
  const decided = { repository, presetId, baseName, asked: STEPS };
  const view = viewDraft(app, decided);
  const folders = createFolders({
    context: app.context,
    state,
    steps: (press) => view.rail("folder", press),
    layout: app.context.definitions.presets[presetId].label ?? presetId,
    clone: { repository, name: basename13(address.destination), session: baseName, made }
  });
  try {
    for (; ; ) {
      const chosen = await app.show(folders);
      if (chosen.path === void 0) return wayBack(chosen.key);
      const opened = await openDestination(app, address, chosen.path);
      if (opened === "back") continue;
      made.add(chosen.path);
      const { source, cloned } = opened;
      const heading = `Couldn't launch from ${displayPath(source)} with layout ${presetId}.`;
      const launch2 = { kind: "adhoc", heading, presetId, sourceDir: source, baseName, layoutChosen: true };
      if (!cloned) {
        await app.hooks.launch(app, { ...launch2, repository });
        continue;
      }
      const destination2 = await chooseCheckout(app, { ...decided, source });
      if (typeof destination2 !== "string") await app.hooks.launch(app, { ...launch2, destination: destination2 });
      else if (destination2 !== "back" && destination2 !== "folder") return destination2;
    }
  } finally {
    folders.leave();
  }
}

// src/launch/flow.ts
import { basename as basename14 } from "node:path";

// src/jobs/detached.ts
import { spawn as spawn4 } from "node:child_process";
import {
  closeSync as closeSync5,
  constants as constants8,
  existsSync,
  fstatSync as fstatSync5,
  mkdtempSync as mkdtempSync3,
  openSync as openSync5,
  readFileSync as readFileSync4,
  readdirSync as readdirSync4,
  renameSync as renameSync3,
  rmdirSync as rmdirSync4,
  statSync as statSync7,
  unlinkSync as unlinkSync3,
  writeFileSync as writeFileSync4
} from "node:fs";
import { dirname as dirname9, join as join15 } from "node:path";
import { setTimeout as sleep2 } from "node:timers/promises";
var POLL_MS = 25;
var PAYLOAD = "payload.json";
var RESULT = "result.json";
var PARTIAL = "result.partial";
var STDERR = "stderr";
var ABANDONED = "abandoned";
var FILES = [PAYLOAD, PARTIAL, RESULT, STDERR, ABANDONED];
var DIRECTORY_ID = "SESESSIONIST_JOB_DIRECTORY";
var JobLostError = class extends Error {
  name = "JobLostError";
};
var LostDirectory = class extends Error {
};
var reasonOf = (error) => error instanceof LostDirectory ? "it was moved, replaced or removed" : systemReason(error);
var jobs = /* @__PURE__ */ new Map();
var HeldDirectory3 = class {
  path;
  #fd;
  #info;
  /** Leads to the directory itself, wherever it's moved; or its path, where there's no such thing. */
  #handle;
  /** Throws unless it's a real directory that only this user can use. */
  constructor(path) {
    this.path = path;
    try {
      this.#fd = openSync5(path, constants8.O_RDONLY | constants8.O_DIRECTORY | constants8.O_NOFOLLOW);
    } catch (error) {
      const code2 = error.code;
      if (code2 === "ELOOP" || code2 === "ENOTDIR") throw new Error(unsafeDirectory(path, "job"));
      throw new Error(`Couldn't open the job directory ${path}: ${systemReason(error)}`);
    }
    this.#info = fstatSync5(this.#fd, { bigint: true });
    if (this.#info.uid !== BigInt(process.getuid()) || (this.#info.mode & 0o077n) !== 0n) {
      this.close();
      throw new Error(unsafeDirectory(path, "job"));
    }
    const handle = process.platform === "darwin" ? `/.vol/${this.#info.dev}/${this.#info.ino}` : `/proc/${process.pid}/fd/${this.#fd}`;
    this.#handle = this.#isAt(handle) ? handle : path;
  }
  get id() {
    return `${this.#info.dev}:${this.#info.ino}`;
  }
  #isAt(path) {
    try {
      const info = statSync7(path, { bigint: true });
      return info.dev === this.#info.dev && info.ino === this.#info.ino && info.nlink > 0n;
    } catch {
      return false;
    }
  }
  /** The path to use for a file in this directory, right now. Throws a LostDirectory if there's none. */
  at(name) {
    if (this.#isAt(this.#handle)) return join15(this.#handle, name);
    throw new LostDirectory(`The job directory was removed or replaced: ${this.path}`);
  }
  /** The text of a file in this directory, or undefined if there's none. */
  read(name) {
    let text2;
    try {
      text2 = readFileSync4(this.at(name), "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    this.at(name);
    return text2;
  }
  has(name) {
    try {
      return existsSync(this.at(name));
    } catch {
      return false;
    }
  }
  isEmpty() {
    return readdirSync4(this.at(".")).length === 0;
  }
  /** Remove the job's files, and the directory unless there's more in it. Returns what to say if something is left, or may be. */
  remove() {
    const failures = [];
    for (const name of FILES) {
      try {
        unlinkSync3(this.at(name));
      } catch (error) {
        if (error.code !== "ENOENT") failures.push(error);
      }
    }
    try {
      const path = this.#handle.startsWith("/proc/") ? this.path : this.#handle;
      if (!this.#isAt(path)) throw new LostDirectory();
      rmdirSync4(path);
      return void 0;
    } catch (error) {
      return `Couldn't clean up the job directory ${this.path}: ${reasonOf(failures[0] ?? error)}`;
    }
  }
  close() {
    closeSync5(this.#fd);
  }
};
function startJob(kind, payload, opts) {
  const [file, ...args] = opts.argv0;
  if (file === void 0) throw new Error("startJob: argv0 is empty.");
  const text2 = encode(payload);
  const unsafe = preparePrivateDirectory(opts.dir, "job");
  if (unsafe !== void 0) throw new Error(unsafe);
  const directory = new HeldDirectory3(mkdtempSync3(join15(opts.dir, "job-")));
  let made = false;
  let stderr;
  try {
    if (!directory.isEmpty()) throw new Error(`The new job directory was replaced, and nothing in it was touched: ${directory.path}`);
    made = true;
    writeFileSync4(directory.at(PAYLOAD), text2, { flag: "wx", mode: 384 });
    stderr = openSync5(directory.at(STDERR), "ax", 384);
    const child = spawn4(file, [...args, "job", kind, join15(directory.path, PAYLOAD)], {
      detached: true,
      stdio: ["ignore", "ignore", stderr],
      env: { ...process.env, [DIRECTORY_ID]: directory.id }
    });
    child.once("error", () => {
    });
    if (child.pid === void 0) throw new Error(`Couldn't run ${file}.`);
    const job = { directory, made };
    child.once("exit", (code2, signal) => job.ended = signal ? `signal ${signal}` : `exit ${code2}`);
    child.unref();
    const resultPath = join15(directory.path, RESULT);
    jobs.set(resultPath, job);
    return { resultPath, pid: child.pid };
  } catch (error) {
    const left = made ? directory.remove() : void 0;
    directory.close();
    if (left === void 0) throw error;
    throw new Error(`${error instanceof Error ? error.message : String(error)}
${left}`);
  } finally {
    if (stderr !== void 0) closeSync5(stderr);
  }
}
function openJob(payloadPath) {
  const expected = process.env[DIRECTORY_ID];
  delete process.env[DIRECTORY_ID];
  const directory = new HeldDirectory3(dirname9(payloadPath));
  try {
    if (expected !== void 0 && expected !== directory.id) {
      throw new Error(`The job directory was replaced before the job began, so nothing was requested: ${directory.path}`);
    }
    const payload = JSON.parse(readFileSync4(directory.at(PAYLOAD), "utf8"));
    const resultPath = join15(directory.path, RESULT);
    jobs.set(resultPath, { directory, made: expected !== void 0 });
    return { payload, resultPath };
  } catch (error) {
    directory.close();
    throw error;
  }
}
function writeJobResult(resultPath, value) {
  const job = jobs.get(resultPath);
  if (job === void 0) throw new Error(`Not an open job's result: ${resultPath}`);
  const { directory, made } = job;
  try {
    writeFileSync4(directory.at(PARTIAL), encode(value), { mode: 384 });
    renameSync3(directory.at(PARTIAL), directory.at(RESULT));
    if (made && directory.has(ABANDONED)) directory.remove();
  } finally {
    release3(resultPath, job);
  }
}
async function waitJob(resultPath, signal, onLeftover) {
  const job = jobs.get(resultPath) ?? { directory: new HeldDirectory3(dirname9(resultPath)), made: false };
  const { directory, made } = job;
  try {
    while (true) {
      signal?.throwIfAborted();
      const ended = job.ended;
      const result = directory.read(RESULT);
      if (result === void 0 && ended === void 0) {
        await sleep2(POLL_MS, void 0, { signal });
        continue;
      }
      const lost = result === void 0 ? lostMessage(directory, ended) : void 0;
      const left = made ? directory.remove() : void 0;
      if (lost !== void 0) throw new JobLostError(left === void 0 ? lost : `${lost}
${left}`);
      if (left !== void 0) onLeftover?.(left);
      return JSON.parse(result);
    }
  } catch (error) {
    if (signal?.aborted) {
      abandon(job);
      throw signal.reason;
    }
    if (error instanceof LostDirectory) throw new JobLostError(`${error.message}
The request may or may not have been carried out.`);
    throw error;
  } finally {
    release3(resultPath, job);
  }
}
function abandon({ directory, made, ended }) {
  if (!made) return;
  try {
    writeFileSync4(directory.at(ABANDONED), "", { mode: 384 });
    if (ended !== void 0 || directory.has(RESULT)) directory.remove();
  } catch {
  }
}
function release3(resultPath, { directory }) {
  jobs.delete(resultPath);
  directory.close();
}
function lostMessage(directory, ended) {
  let stderr = "";
  try {
    stderr = directory.read(STDERR)?.trim() ?? "";
  } catch {
  }
  return `The launch helper ended without a result (${ended}).${stderr ? `
${stderr}` : ""}`;
}
function encode(value) {
  return JSON.stringify(value ?? null);
}

// src/rex/create.ts
var TERMINAL = "com.superlogical.terminal.shell";
var DIRECTION = { columns: "horizontal", rows: "vertical" };
function sessionCreateRequest(name, preset2, root) {
  return {
    label: name,
    initial_windows: preset2.tabs.map((tab, index) => ({
      window_label: tab.label ?? `Tab ${index + 1}`,
      layout: rexLayout(tab.layout, root)
    }))
  };
}
function rexLayout(node, root) {
  if ("split" in node) {
    return {
      split: {
        direction: DIRECTION[node.split],
        ratio: node.ratio ?? 0.5,
        before: rexLayout(node.first, root),
        after: rexLayout(node.second, root)
      }
    };
  }
  const block = { flavor: TERMINAL, options: { cwd: root } };
  return { block: node.label === void 0 ? block : { ...block, label: node.label } };
}
var createArgs = (request) => ["api", "call", "session.create", JSON.stringify(request)];
var focusArgs = (session, block) => ["focus", "-s", session, block];
var switchArgs = (session) => ["do", "session.select", `session_id=${session}`];
var CREATE_STATUS = {
  created: "accepted",
  rejected: "refused",
  unknown: "unconfirmed",
  "not-sent": "not-sent"
};
var REJECTION = /^Error: [^\r\n]+ \(status=(?:400 code=(?:bad_request|revision_too_low)|404 code=(?:not_found|method_not_found)|409 code=conflict)\)\n?$/;
function classifyCreateReply(r, launch2) {
  if (r.spawnError !== void 0) return { kind: "not-sent", message: r.stderr };
  if (r.undecodable) return { kind: "unknown", message: "Couldn't read the session creation response: it isn't valid UTF-8." };
  const diagnostic = r.stderr.trim();
  if (r.code > 0 && r.stdout.trim() === "" && REJECTION.test(r.stderr) && !r.stderr.includes("�")) {
    return {
      kind: "rejected",
      message: launch2 ? `Session creation rejected for "${launch2.name}" at ${launch2.root}.
${diagnostic}` : diagnostic
    };
  }
  const reply = r.code === 0 ? parseObject(r.stdout) : void 0;
  if (!reply || !usableId(reply.session_id)) {
    const status = launch2 ? `Session ${launch2.name} at ${launch2.root} (rex exit ${r.code}).` : `rex exit ${r.code}.`;
    return { kind: "unknown", message: `${status}
${diagnostic}`.trimEnd() };
  }
  const block = firstBlock(reply.initial_windows);
  return { kind: "created", session_id: reply.session_id, ...block === void 0 ? {} : { first_block: block } };
}
function parseObject(text2) {
  try {
    const value = JSON.parse(text2);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...value } : void 0;
  } catch {
    return void 0;
  }
}
function firstBlock(windows) {
  const blocks = Array.isArray(windows) ? windows[0]?.block_ids : void 0;
  const first = Array.isArray(blocks) ? blocks[0] : void 0;
  return usableId(first) ? first : void 0;
}
function classifyHandoffError(stderr) {
  const code2 = /^Error: [^\r\n]+ \(status=[45][0-9]{2} code=([a-z_]+)\)\n?$/.exec(stderr)?.[1];
  if (code2 === void 0 || stderr.includes("�")) return "unconfirmed";
  if (code2 === "session_not_found") return "gone";
  return code2 === "bad_request" || code2 === "not_found" ? "refused" : "unconfirmed";
}
function handoffStatus(r) {
  if (r.code === 0) return "accepted";
  if (r.code < 0 || r.stdout.trim() !== "") return "unconfirmed";
  return classifyHandoffError(r.stderr);
}

// src/rex/policy.ts
var TABLE = {
  create: {
    on: {
      accepted: "proceed",
      "not-sent": "revalidate",
      refused: "retry-create",
      unconfirmed: "blocked",
      dismissed: "stop",
      "worktree-choice": "choose-worktree"
    },
    otherwise: "failed"
  },
  focus: {
    on: { accepted: "proceed", refused: "retry-focus", gone: "gone", dismissed: "stop" },
    otherwise: "blocked"
  },
  switch: {
    on: { accepted: "proceed", gone: "gone", dismissed: "stop" },
    otherwise: "reopen"
  },
  lookup: {
    on: { accepted: "proceed", gone: "gone", dismissed: "stop" },
    otherwise: "failed"
  },
  "running-switch": {
    on: { accepted: "proceed", "history-unsaved": "unsaved", dismissed: "stop" },
    otherwise: "reopen"
  }
};
function decide(step2, status) {
  const { on, otherwise } = TABLE[step2];
  return on[status] ?? otherwise;
}

// src/startup/receipt.ts
import { mkdtempSync as mkdtempSync4, rmSync as rmSync4 } from "node:fs";
import { connect, createServer } from "node:net";
import { join as join16 } from "node:path";
var MAX_SOCKET_PATH = 103;
var MAX_LINE = 4096;
var SEND_TIMEOUT_MS = 2e3;
var FENCE = "fence\n";
async function createReceiptListener(dir) {
  const privateDir = mkdtempSync4(join16(dir, "sesessionist."));
  const path = join16(privateDir, "handoff");
  const receipts = [];
  const open = /* @__PURE__ */ new Set();
  const waiting = /* @__PURE__ */ new Set();
  let fences = 0;
  const server = createServer((socket) => {
    const chunks = [];
    let received = 0;
    open.add(socket);
    socket.on("data", (chunk) => {
      received += chunk.length;
      if (received <= MAX_LINE) chunks.push(chunk);
      else socket.destroy();
    });
    socket.on("error", () => {
    });
    socket.on("close", (failed) => {
      open.delete(socket);
      const line = failed || received > MAX_LINE ? void 0 : readLine(Buffer.concat(chunks));
      if (line === FENCE) fences++;
      const receipt = line === void 0 ? void 0 : parseReceipt(line);
      if (receipt) receipts.push(receipt);
      for (const wake of [...waiting]) wake();
    });
  });
  const close = () => {
    server.close();
    for (const socket of open) socket.destroy();
    rmSync4(privateDir, { recursive: true, force: true });
  };
  try {
    if (Buffer.byteLength(path) > MAX_SOCKET_PATH) throw new Error(`The startup socket path is too long: ${path}`);
    await new Promise((resolve5, reject) => {
      server.on("error", reject);
      server.listen(path, resolve5);
    });
  } catch (error) {
    close();
    throw error;
  }
  const until = (done, timeoutMs) => new Promise((resolve5) => {
    const finish = () => {
      clearTimeout(timer);
      waiting.delete(check2);
      resolve5();
    };
    const check2 = () => {
      if (done()) finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    waiting.add(check2);
    check2();
  });
  return {
    path,
    async next(timeoutMs) {
      if (receipts.length === 0 && timeoutMs === void 0) {
        const seen = fences;
        if (await sendLine(path, FENCE)) await until(() => receipts.length > 0 || fences > seen && open.size === 0, SEND_TIMEOUT_MS);
      } else if (receipts.length === 0) {
        await until(() => receipts.length > 0, timeoutMs ?? 0);
      }
      return receipts.shift() ?? null;
    },
    close
  };
}
function sendReceipt(path, receipt) {
  const { source, sender, target } = receipt;
  return sendLine(path, `${JSON.stringify({ source, sender, target })}
`);
}
function sendLine(path, line) {
  return new Promise((resolve5) => {
    const socket = connect(path);
    const done = (sent) => {
      clearTimeout(timer);
      socket.destroy();
      resolve5(sent);
    };
    const timer = setTimeout(done, SEND_TIMEOUT_MS, false);
    socket.once("error", () => done(false));
    socket.end(line, () => done(true));
  });
}
function readLine(bytes) {
  if (bytes.length === 0 || bytes.indexOf("\n") !== bytes.length - 1) return void 0;
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return void 0;
  }
}
function parseReceipt(line) {
  let value;
  try {
    value = JSON.parse(line);
  } catch {
    return void 0;
  }
  if (typeof value !== "object" || value === null) return void 0;
  const { source, sender, target } = value;
  const isId2 = (id) => typeof id === "string" && id !== "";
  return isId2(source) && isId2(sender) && isId2(target) ? { source, sender, target } : void 0;
}

// src/switch/flow.ts
var SWITCH_GUIDANCE = "Check that Remote Control is on in Rex Settings → General. Press Esc to close, then reopen the launcher and select the running session.";
async function switchToRunning(app, { sessionId, verify }) {
  const { rex, state, hostSession } = app.context;
  const launched = app.snapshot.associations[sessionId];
  const checked = await app.wait({
    hint: `Checking running session ${sessionId}.`,
    async task(signal) {
      const found = await lookUp(rex, sessionId);
      if (verify === void 0 || found.status !== "accepted") return found;
      try {
        await verify(signal);
        return found;
      } catch (error2) {
        return { status: "failed", lines: ["Couldn't switch to the selected directory.", errorText(error2)] };
      }
    }
  });
  if (checked.dismissed) return app.dismiss();
  if (decide("lookup", checked.value.status) !== "proceed") return app.fail(checked.value.lines);
  const payload = {
    rex,
    sessionId,
    hostSession,
    state,
    ...launched !== void 0 && { launch: { origin: launched.origin, root: launched.root } }
  };
  const answer = await app.wait({
    hint: `Waiting for app switch to ${sessionId}.`,
    task: (signal) => requestSwitch(app, payload, signal)
  });
  if (answer.dismissed) return app.dismiss();
  const { status, notice, damaged, error, leftover } = answer.value;
  if (damaged) app.notifyDamage();
  switch (decide("running-switch", status)) {
    case "proceed":
      return completeHandoff(app, sessionId, notice === void 0 && leftover === void 0 ? [] : [`Switch request accepted for ${sessionId}.`, notice, leftover]);
    case "unsaved":
      return completeHandoff(
        app,
        sessionId,
        [`Switch request accepted for ${sessionId}; history could not be saved.`, notice, error, leftover]
      );
    default:
      return app.fail([`Couldn't switch to session ${sessionId}.`, error, SWITCH_GUIDANCE, leftover]);
  }
}
async function requestSwitch(app, payload, signal) {
  let leftover;
  try {
    const { resultPath } = startJob("switch", payload, app.context.jobs);
    app.releaseFocus();
    const result = await waitJob(resultPath, signal, (warning) => void (leftover = warning));
    return { ...result, leftover };
  } catch (error) {
    return { status: "unconfirmed", error: errorText(error) };
  }
}
async function lookUp(rex, sessionId) {
  const listed = await listSessions(rex);
  if (!listed.ok) return { status: "failed", lines: [`Couldn't check session ${sessionId}.`, listed.message] };
  if (listed.sessions.some(({ session_id }) => session_id === sessionId)) return { status: "accepted", lines: [] };
  return { status: "gone", lines: [`That session is no longer running (${sessionId}).`, "Nothing was recreated or substituted."] };
}
async function completeHandoff(app, target, retained = []) {
  const { startup, hostSession: source, launcherBlock: sender } = app.context;
  const socket = target === source ? void 0 : startup?.notifySocket;
  if (socket !== void 0) {
    const sent = sender !== void 0 && await sendReceipt(socket, { source, sender, target });
    if (!sent) return app.fail(["Switch accepted; could not notify the startup host. It will stay open.", ...retained]);
  }
  if (retained.length > 0) return app.fail(retained, { exitCode: socket === void 0 ? 1 : 0 });
  return app.exit();
}
var errorText = (error) => error instanceof Error ? error.message : String(error);

// src/launch/flow.ts
var RETRY_BLOCKED = "Retry unavailable: the earlier request may still be running.";
var UNKNOWN_CREATION = ["New session state unknown; Retry if needed.", RETRY_BLOCKED];
async function launchSession(app, request) {
  if (request.kind === "project" || !request.created) return (await untilSettled(app, request))();
  const notice = `Directory created: ${displayPath(request.sourceDir)}`;
  const opened = pinCreatedDirectory(request.sourceDir, request.created);
  if (!opened.ok) return app.fail([request.heading, notice, opened.reason]);
  let end;
  try {
    end = await untilSettled(app, request, { notice, pin: opened.pin });
  } finally {
    opened.pin.close();
  }
  return end();
}
async function untilSettled(app, request, created) {
  const { heading } = request;
  const directory = created?.notice;
  const back = async () => "back";
  let chosen = request.destination && { choice: request.destination };
  for (; ; ) {
    const outcome2 = await attempt(app, request, chosen, created);
    if (outcome2.status === "accepted") return () => handOff(app, outcome2, directory);
    if (outcome2.status === "worktree-choice") {
      const { draft: { source, baseName, presetId }, destinations } = outcome2;
      const asked = request.kind === "adhoc" ? request.asked : void 0;
      const choice = await app.hooks.chooseWorktree(app, { source, baseName, presetId, asked, destinations });
      if (typeof choice === "string") return async () => choice;
      chosen = { choice, source };
      continue;
    }
    const { status, reason } = outcome2;
    switch (decide("create", status)) {
      case "revalidate":
        if (await app.error([heading, directory, reason], ["back", "retry"]) === "back") return back;
        break;
      case "retry-create":
        await app.error([directory, reason], ["retry"]);
        break;
      case "blocked":
        return () => app.fail([...UNKNOWN_CREATION, directory, reason]);
      case "stop":
        return () => app.dismiss();
      default:
        return () => app.fail([heading, directory, reason]);
    }
  }
}
async function attempt(app, request, chosen, created) {
  const { context } = app;
  const checked = await app.wait({
    hint: "Checking the directory and the running sessions. No session has been requested yet.",
    task: (signal) => check(context, request, chosen, created?.pin, signal)
  });
  if (checked.dismissed) return { status: "dismissed" };
  if (checked.value.status !== "ready") return checked.value;
  const { draft, root, name, release: release4 } = checked.value;
  try {
    const payload = {
      kind: "create",
      rex: context.rex,
      state: context.state,
      root,
      origin: draft.origin,
      presetId: draft.presetId,
      request: sessionCreateRequest(name, context.definitions.presets[draft.presetId], root)
    };
    const leftovers = [];
    const reply = await app.wait({
      hint: [...created ? [created.notice] : [], ...UNKNOWN_CREATION],
      task: (signal) => create2(context, payload, signal, leftovers)
    });
    if (reply.dismissed) return { status: "dismissed" };
    if (reply.value.kind === "created") return { status: "accepted", draft, root, session: reply.value, leftovers };
    return { status: CREATE_STATUS[reply.value.kind], reason: [reply.value.message, ...leftovers].join("\n") };
  } finally {
    await release4();
  }
}
async function create2({ jobs: jobs2 }, payload, signal, leftovers) {
  let job;
  try {
    job = startJob("launch", payload, jobs2);
  } catch (error) {
    return { kind: "not-sent", message: errorText2(error) };
  }
  try {
    return await waitJob(job.resultPath, signal, (warning) => void leftovers.push(warning));
  } catch (error) {
    return { kind: "unknown", message: errorText2(error) };
  }
}
var LostDirectory2 = class extends Refusal {
};
async function check(context, request, chosen, pin, signal) {
  let release4;
  try {
    const draft = resolveDraft(context, request, pin);
    release4 = await takeCreationLock(context, signal);
    signal.throwIfAborted();
    const listed = await unlessAborted(listSessions(context.rex, { requireLabels: true }), signal);
    if (!listed.ok) throw new Refusal(listed.message);
    if (resolveDraft(context, request, pin).source !== draft.source) {
      throw new Refusal(`Directory changed during launch: ${displayPath(draft.source)}`);
    }
    const target = await launchTarget(draft, request, chosen, signal);
    signal.throwIfAborted();
    if ("destinations" in target) {
      await release4();
      return { status: "worktree-choice", draft, ...target };
    }
    refuseTakenName(target.name, listed.sessions, draft.origin);
    return { status: "ready", draft, ...target, release: release4 };
  } catch (error) {
    await release4?.();
    return { status: error instanceof LostDirectory2 ? "failed" : "not-sent", reason: errorText2(error) };
  }
}
function resolveDraft({ definitions: { presets, projects }, home }, request, pin) {
  if (request.kind === "project") {
    const { projectId } = request;
    if (!Object.hasOwn(projects, projectId)) throw new Refusal(`Unknown project: ${projectId}`);
    const project2 = projects[projectId];
    const { preset: presetId2, name: baseName } = project2;
    if (!Object.hasOwn(presets, presetId2)) throw new Refusal(`Project ${projectId} uses a missing layout: ${presetId2}`);
    const root = projectRoot(project2, presets[presetId2], home);
    if (!root.ok) throw new Refusal(root.reason);
    return { presetId: presetId2, baseName, source: root.path, origin: { kind: "project", project_id: projectId }, layoutChosen: false };
  }
  const { presetId, sourceDir, layoutChosen } = request;
  const name = validateName(request.baseName);
  if (!name.ok) throw new Refusal(name.reason);
  if (!Object.hasOwn(presets, presetId)) throw new Refusal(`Unknown layout: ${presetId}`);
  const same = pin?.verify();
  if (same?.ok === false) throw new LostDirectory2(same.reason);
  const source = unchangedDirectory(sourceDir);
  if (!source.ok) throw new Refusal(source.reason);
  return {
    presetId,
    baseName: name.value,
    source: source.path,
    origin: { kind: "adhoc", preset_id: presetId, source_dir: sourceDir, base_name: name.value },
    layoutChosen
  };
}
async function launchTarget({ source, baseName }, request, chosen, signal) {
  const repository = request.kind === "adhoc" ? request.repository : void 0;
  if (repository !== void 0) await verifiedBare(source, repository, signal);
  if (chosen) {
    if (chosen.source !== void 0 && chosen.source !== source) {
      throw new Refusal(`Source changed since worktree selection: ${displayPath(chosen.source)}`);
    }
    const { choice } = chosen;
    if (choice.kind === "checkout") {
      const { path, target } = await verifySelectedCheckout(source, choice.snapshot, { verifyBare: verifiedBare, signal });
      const name = validateName(finalSessionName(baseName, basename14(path)), "Final session name");
      if (!name.ok) throw new Refusal(name.reason);
      return { root: target, name: name.value };
    }
    await revalidateEmptySource(source, choice.snapshot.identity, signal);
  } else if (repository === void 0) {
    const destinations = await discover(source, signal);
    if (destinations) return { destinations };
  }
  return { root: source, name: baseName };
}
function refuseTakenName(name, sessions, origin) {
  const key2 = nameKey(name);
  if (!sessions.some(({ label }) => nameKey(label) === key2)) return;
  const correction = origin.kind === "project" ? `change project ${origin.project_id}'s name` : "enter a different session base name";
  throw new Refusal(`A session named "${name}" is already running; no session was created.
To switch, use the native session picker. To launch, rename that session or ${correction}.`);
}
function takeCreationLock({ rex }, signal) {
  return new Promise((resolve5, reject) => {
    const held = withCreationLock(rex.server, () => new Promise((free) => {
      resolve5(async () => {
        free();
        await held;
      });
    }), { signal });
    held.then((lock) => {
      if (!lock.ok) reject(new Refusal(lock.message));
    }, reject);
  });
}
async function unlessAborted(work, signal) {
  let stop = () => {
  };
  const aborted = new Promise((_resolve, reject) => {
    stop = () => reject(signal.reason);
    signal.addEventListener("abort", stop);
  });
  try {
    return await Promise.race([work, aborted]);
  } finally {
    signal.removeEventListener("abort", stop);
  }
}
var errorText2 = (error) => error instanceof Error ? error.message : String(error);
async function handOff(app, { draft: { presetId, origin, layoutChosen }, root, session, leftovers }, directory) {
  const { session_id: id, first_block: block, saved } = session;
  const at = displayPath(root);
  const created = `Session created (${id} at ${at})`;
  const warning = directory === void 0 ? [] : [directory];
  if (saved.error !== void 0) {
    const launched = origin.kind === "project" ? `Project: ${origin.project_id}` : `Ad-hoc launch: ${origin.base_name} from ${displayPath(origin.source_dir)}`;
    warning.push(
      "Session created; history could not be saved.",
      "Its session metadata could not be saved either.",
      launched,
      `Layout: ${presetId}`,
      saved.error
    );
  }
  let retain = saved.error !== void 0;
  if (saved.notice !== void 0) {
    const told = saved.damaged === true && app.notifyDamage();
    if (told || saved.damaged !== true || saved.otherNotice === true) retain = true;
    warning.push(saved.notice);
  }
  const saidBefore = warning.length;
  warning.push(...leftovers);
  if (block === void 0) return app.fail([`${created}; no first pane ID returned for focus.`, ...warning]);
  app.releaseFocus();
  await handOffStep(app, { step: "focus", args: focusArgs(id, block), id, created, warning });
  const arrival = { sessionId: id, launch: { origin, root }, ...layoutChosen && { presetId } };
  await handOffStep(app, { step: "switch", args: switchArgs(id), arrival, id, created, warning });
  if (warning.length > saidBefore) retain = true;
  return completeHandoff(app, id, retain ? [...warning, `Focus and app-switch requests accepted for ${id} at ${at}.`] : []);
}
var STEPS2 = {
  focus: { waiting: "Waiting for first-pane focus.", failed: "couldn't focus its first pane." },
  switch: { waiting: "Waiting for app switch.", failed: "couldn't switch to it." }
};
async function handOffStep(app, { step: step2, args, arrival, id, created, warning }) {
  const failure = `${created}; ${STEPS2[step2].failed}`;
  for (; ; ) {
    const reply = await app.wait({
      hint: [`${created}.`, STEPS2[step2].waiting, ...warning, RETRY_BLOCKED],
      task: (signal) => sendHandoff(app.context, { args, arrival }, signal, warning)
    });
    const { status, diagnostic } = reply.dismissed ? { status: "dismissed" } : { status: handoffStatus(reply.value), diagnostic: reply.value.stderr };
    switch (decide(step2, status)) {
      case "proceed":
        return;
      case "stop":
        return app.exit();
      case "gone":
        return app.fail([failure, `That session is no longer running (${id}). Nothing was recreated or substituted.`, ...warning]);
      case "retry-focus":
        await app.error([failure, diagnostic, ...warning], ["retry"]);
        break;
      case "reopen":
        return app.fail([`${created}; switch request not confirmed.`, diagnostic, SWITCH_GUIDANCE, ...warning]);
      default:
        return app.fail([`${created}; ${step2} request acceptance unconfirmed.`, diagnostic, RETRY_BLOCKED, ...warning]);
    }
    await requireRunning(app, id, failure, warning);
  }
}
async function sendHandoff({ rex, state, hostSession, jobs: jobs2 }, { args, arrival }, signal, leftovers) {
  try {
    const payload = { kind: "handoff", rex, state, hostSession, args, ...arrival !== void 0 && { arrival } };
    const { resultPath } = startJob("launch", payload, jobs2);
    return await waitJob(resultPath, signal, (warning) => void leftovers.push(warning));
  } catch (error) {
    return { code: -1, stdout: "", stderr: errorText2(error) };
  }
}
async function requireRunning(app, id, failure, warning) {
  const reply = await app.wait({ hint: `Checking running session ${id}.`, task: () => lookUp(app.context.rex, id) });
  const { status, lines } = reply.dismissed ? { status: "dismissed", lines: [] } : reply.value;
  switch (decide("lookup", status)) {
    case "proceed":
      return;
    case "stop":
      return app.exit();
    default:
      return app.fail([failure, ...lines, ...warning]);
  }
}

// src/app/hooks/launch.ts
async function launch(app, request) {
  return launchSession(app, request);
}

// src/app/hooks/worktree.ts
async function chooseWorktree(app, { destinations, ...draft }) {
  const { associations, running } = app.snapshot;
  const { source, baseName } = draft;
  const chooser = createWorktreeChooser(app, draft, chooserRows(destinations, baseName, associations, running, source));
  for (; ; ) {
    const row = await app.show(chooser);
    if (typeof row === "string") return row;
    if (row.kind === "open-directly") return { kind: "source", snapshot: row.snapshot };
    if (row.kind === "create") {
      const created = await app.hooks.createWorktree(app, draft);
      if (created !== "back") return created;
    } else if (row.unavailable !== void 0) {
      await app.explain(row.unavailable);
    } else if (row.runningSessionId !== void 0) {
      return app.hooks.switchToRunning(app, {
        sessionId: row.runningSessionId,
        verify: async (signal) => void await verifySelectedCheckout(source, row.snapshot, { signal })
      });
    } else {
      return { kind: "checkout", snapshot: row.snapshot };
    }
  }
}

// src/app/hooks/index.ts
var hooks = { switchToRunning, launch, startAdhoc, chooseWorktree, createWorktree, startClone };

// src/app/controller.ts
var DAMAGED = "Ignoring damaged or incompatible session state; origins are unknown.";
var UNREADABLE = "Couldn't read or verify session state; origins are unknown.";
var FOCUS_TIMEOUT_MS = 5e3;
function createController(context, options = {}) {
  let returnBlock = context.returnBlock;
  let finish;
  const finished = new Promise((resolve5) => finish = resolve5);
  function end(code2, restoreFocus) {
    if (display2.end()) {
      const block = restoreFocus ? returnBlock : void 0;
      void (async () => {
        await display2.unwound();
        if (block !== void 0) await runRex(context.rex, ["focus", "-s", context.hostSession, block], { timeoutMs: FOCUS_TIMEOUT_MS });
        finish(code2);
      })();
    }
    return new Promise(() => {
    });
  }
  const dismiss = (code2 = 0) => end(code2, true);
  const display2 = new Display(() => void dismiss());
  async function message2(lines, actions, exitCode = 1) {
    const result = await display2.show(createMessage(lines, actions));
    if (result === "dismiss") await dismiss(exitCode);
    return result;
  }
  async function fail2(lines, exitCode) {
    await message2(lines, [], exitCode);
    return dismiss(exitCode);
  }
  let sessions = [];
  let rows = { home: [], history: [] };
  let warning = [];
  let finder = createFinder(context);
  let damageNotified = false;
  const snapshot = { running: [], associations: {}, labels: [] };
  function notifyDamage() {
    if (damageNotified) return false;
    damageNotified = true;
    options.terminal?.(`\x1B]9;${TITLE}: ${DAMAGED}\x07`);
    return true;
  }
  async function buildRows(notice) {
    const state = readState(context.state.path);
    const running = sessions.filter(({ session_id }) => session_id !== context.hostSession);
    const built = await loadCatalog(context.definitions, running, state, context);
    rows = built;
    finder = createFinder(context);
    snapshot.running = running;
    snapshot.labels = sessions.map(({ label }) => label);
    snapshot.associations = Object.fromEntries(
      running.filter(({ session_id }) => Object.hasOwn(state.doc.sessions, session_id)).map(({ session_id }) => [session_id, state.doc.sessions[session_id]])
    );
    if (state.status === "damaged") notifyDamage();
    else damageNotified = false;
    warning = messageText([...stateWarning(state), notice]);
  }
  function reload(load3) {
    for (const list2 of [home, history]) list2.setBusy(true);
    load3().then(() => {
      for (const list2 of [home, history]) {
        list2.refresh();
        list2.setBusy(false);
      }
    }).catch((error) => fail2(["Couldn't prepare Home.", errorText3(error)]));
  }
  const refresh = () => reload(async () => {
    const listed = await listSessions(context.rex);
    if (!listed.ok) throw new Error(listed.message);
    sessions = listed.sessions;
    await buildRows();
  });
  async function editHistory(op, removed) {
    const saved = saveOp(context.state.path, op);
    if (saved.damaged) notifyDamage();
    if (!saved.ok) return fail2(["Launch history could not be saved.", saved.notice, saved.error]);
    if (removed) {
      history.stepAside();
      rows = { ...rows, history: rows.history.filter(({ key: key2 }) => key2 !== removed.key) };
      history.refresh();
    }
    reload(() => buildRows(saved.notice));
  }
  const shortPath = (path) => finder.show(path);
  const lists = {
    warning: () => warning,
    definitions: context.definitions,
    preview: (source, root, signal) => preview(source, root, signal, shortPath),
    git: (folder) => finder.git(folder),
    shortPath,
    redraw: () => display2.redraw()
  };
  const home = createHome({ ...lists, rows: () => rows.home, ...context.startup !== void 0 && { startup: context.startup } });
  const history = createHistory({ ...lists, rows: () => rows.history });
  let draft = { choice: "", slot: {} };
  function slotFor(choice) {
    if (draft.choice !== choice) draft = { choice, slot: {} };
    return draft.slot;
  }
  async function choose({ selection }) {
    const slot = slotFor(JSON.stringify(selection));
    switch (selection.kind) {
      case "running":
        return app.hooks.switchToRunning(app, { sessionId: selection.session_id });
      case "project":
      case "history-project": {
        const projectId = selection.kind === "project" ? selection.project_id : selection.origin.project_id;
        return app.hooks.launch(app, { kind: "project", projectId, heading: `Couldn't launch project ${projectId}.` });
      }
      case "preset":
        return app.hooks.startAdhoc(app, { route: "preset", presetId: selection.preset_id, slot });
      case "adhoc": {
        const { preset_id: presetId, source_dir: sourceDir, base_name: baseName } = selection.origin;
        const heading = `Couldn't replay ${baseName} from ${displayPath(sourceDir)} with layout ${presetId}.`;
        return app.hooks.launch(app, { kind: "adhoc", presetId, sourceDir, baseName, layoutChosen: false, heading });
      }
      case "unavailable":
        return app.error([`Unavailable: ${selection.name}: ${selection.reason}`], ["back"]);
    }
  }
  async function mainLoop() {
    recordArrivals(context.state.path, Date.now() / 1e3, context.hostSession);
    refresh();
    let list2 = home;
    for (; ; ) {
      const { key: key2, row } = await display2.show(list2);
      switch (key2) {
        case "enter":
          if (row) await choose(row);
          break;
        case "escape":
          if (list2 === home) return dismiss();
          list2 = home;
          break;
        case "ctrl+r":
          refresh();
          break;
        case "alt+m":
          history.setQuery("");
          list2 = history;
          break;
        case "alt+g":
          slotFor("clone");
          await app.hooks.startClone(app);
          break;
        case "alt+f":
          await app.hooks.startAdhoc(app, { route: "directory-first", slot: slotFor("directory-first") });
          break;
        case "ctrl+d":
          if (row?.origin) await editHistory({ op: "remove", origin: row.origin }, row);
          break;
        case "ctrl+x":
          if (await display2.show(confirmClear()) === "clear") await editHistory({ op: "clear" });
          break;
      }
    }
  }
  const app = new AppApi(display2, {
    context,
    snapshot,
    hooks: { ...hooks, ...options.hooks },
    async explain(lines) {
      const result = await display2.show(createMessage(lines, [], { explains: true }));
      if (result === "dismiss") await dismiss();
    },
    message: (lines, actions) => message2(lines, actions),
    fail: fail2,
    releaseFocus() {
      returnBlock = void 0;
    },
    end,
    notifyDamage
  });
  return {
    view: (frame) => display2.view(frame),
    keys: (key2) => display2.keys(key2),
    run() {
      mainLoop().catch((error) => fail2(["The launcher failed.", errorText3(error)]));
      return finished;
    },
    hangUp: () => display2.hangUp()
  };
}
var errorText3 = (error) => error instanceof Error ? error.message : String(error);
function stateWarning({ status, path }) {
  if (status === "damaged") {
    return [DAMAGED, displayPath(path), `Before replacement, a backup is saved beside it as ${basename15(path)}.damaged.*.`];
  }
  return status === "unreadable" ? [UNREADABLE, displayPath(path)] : [];
}
async function loadCatalog(definitions, running, state, { home, hostSession, state: { path } }) {
  const { order: recent, uses } = readUses(path);
  const frecency = sumUses(uses, state.doc.sessions);
  const roots = /* @__PURE__ */ new Map();
  const fs5 = {
    projectRoot(project2, preset2) {
      const found = projectRoot(project2, preset2, home);
      if (found.ok) roots.set(project2, found.path);
      return found;
    },
    sourceUsable: unchangedDirectory,
    presetBaseUsable: ({ base_dir }) => base_dir !== void 0 && isDirectory2(base_dir)
  };
  const build = (isWorktreeSource) => catalogRows({
    definitions,
    sessions: running,
    hostSessionId: hostSession,
    recent,
    frecency,
    state: state.doc,
    home,
    fs: { ...fs5, isWorktreeSource }
  });
  const asked = /* @__PURE__ */ new Set();
  const first = build((root) => {
    asked.add(root);
    return false;
  });
  if (asked.size === 0) return first;
  const sources = new HomeWorktreeSources();
  const answers = /* @__PURE__ */ new Map();
  await Promise.all([...asked].map(async (root) => {
    answers.set(root, await sources.includes(root).catch((error) => {
      if (error instanceof Refusal) return error;
      throw error;
    }));
  }));
  const built = build((root) => answers.get(root) === true);
  for (const row of built.history) {
    if (row.unavailable !== void 0 || row.origin === void 0) continue;
    const { origin } = row;
    const source = origin.kind === "adhoc" ? origin.source_dir : roots.get(definitions.projects[origin.project_id]);
    const answer = source === void 0 ? void 0 : answers.get(source);
    if (answer instanceof Refusal) markUnavailable(row, messageText([answer.message]).join(" "));
  }
  return built;
}
function markUnavailable(row, reason) {
  row.mark = true;
  row.unavailable = reason;
  row.selection = { kind: "unavailable", name: row.name, reason };
  delete row.worktree;
  delete row.folder;
}

// src/app/version.ts
import { lstatSync as lstatSync8 } from "node:fs";
import { resolve as resolve3 } from "node:path";
var MOST_BYTES = 1 << 20;
function readVersion(root, home) {
  const disk = createDisk(home);
  disk.open(root);
  const read = (...path) => disk.read(resolve3(...path), MOST_BYTES)?.trimEnd() ?? "";
  const link = /^gitdir: *(.+)/.exec(read(root, ".git"))?.[1];
  const gitDir = resolve3(root, link ?? ".git");
  const head = read(gitDir, "HEAD");
  const ref = /^ref: *(.+)/.exec(head)?.[1];
  if (ref === void 0) return versionOf(head);
  const repository = resolve3(gitDir, read(gitDir, "commondir"));
  const packed = () => read(repository, "packed-refs").split("\n").find((line) => line.endsWith(` ${ref}`)) ?? "";
  const commit = isMissing(resolve3(repository, ref)) ? packed() : read(repository, ref);
  return versionOf(commit, safe(ref.replace("refs/heads/", "")));
}
function isMissing(path) {
  try {
    return lstatSync8(path, { throwIfNoEntry: false }) === void 0;
  } catch {
    return false;
  }
}
function versionOf(commit, branch) {
  const [, start] = /^([0-9a-f]{7})[0-9a-f]{33}/.exec(commit) ?? [];
  return start === void 0 ? void 0 : { ...branch !== void 0 && { branch }, commit: start };
}
function cueOf(version) {
  if (version?.branch === void 0 || version.branch === "main") return void 0;
  return { branch: version.branch, commit: version.commit };
}

// src/launch/job.ts
async function runLaunchJob(payload) {
  const job = payload;
  return job.kind === "create" ? create3(job) : handOff2(job);
}
async function handOff2({ rex, args, hostSession, arrival, state }) {
  const reply = await runRex(rex, args);
  if (arrival !== void 0 && handoffStatus(reply) === "accepted") recordArrivals(state.path, Date.now() / 1e3, hostSession, arrival);
  return reply;
}
async function create3({ rex, request, origin, presetId, root, state }) {
  const reply = classifyCreateReply(await runRex(rex, createArgs(request)), { name: request.label, root });
  if (reply.kind !== "created") return reply;
  const launch2 = { op: "launch", session_id: reply.session_id, origin, preset_id: presetId, root };
  const { error, notice, damaged, otherNotice } = saveOp(state.path, launch2);
  return { ...reply, saved: { error, notice, damaged, otherNotice } };
}

// src/switch/job.ts
async function runSwitchJob(payload) {
  const { rex, sessionId, hostSession, launch: launch2, state } = payload;
  const reply = await runRex(rex, switchArgs(sessionId));
  const status = handoffStatus(reply);
  if (status !== "accepted") {
    const ended = reply.code < 0 ? `signal ${-reply.code}` : `exit ${reply.code}`;
    return { status, error: `${reply.stderr.trim()}
rex ${ended}; the switch was not retried.`.trim() };
  }
  recordArrivals(state.path, Date.now() / 1e3, hostSession, { sessionId, launch: launch2 });
  if (launch2 === void 0) return { status };
  const { ok, doc: _, ...said } = saveOp(state.path, { op: "switch", session_id: sessionId, origin: launch2.origin });
  return { status: ok ? "accepted" : "history-unsaved", ...said };
}

// src/jobs/registry.ts
var JOBS = { launch: runLaunchJob, switch: runSwitchJob };
async function runJob(kind, payloadPath, jobs2 = JOBS) {
  try {
    if (!Object.hasOwn(jobs2, kind)) throw new Error(`Unknown job: ${kind}`);
    const { payload, resultPath } = openJob(payloadPath);
    writeJobResult(resultPath, await jobs2[kind](payload));
    return 0;
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}
`);
    return 1;
  }
}

// src/startup/input.ts
import { spawnSync as spawnSync4 } from "node:child_process";
function ignoringInterrupts(argv) {
  return ["/bin/sh", "-c", `trap '' INT; exec "$@"`, "sh", ...argv];
}
function terminalSize() {
  const [file = "", ...args] = ignoringInterrupts(["/bin/stty", "size"]);
  const stty = spawnSync4(file, args, { stdio: ["inherit", "pipe", "ignore"], encoding: "utf8" });
  const size = stty.status === 0 ? /^(\d+) (\d+)\n$/.exec(stty.stdout) : null;
  return size ? { rows: Number(size[1]), columns: Number(size[2]) } : void 0;
}
var PERL2 = String.raw`
use strict;
use POSIX ();
exit 1 unless $ARGV[0] == getpgrp(0) && $ARGV[0] == POSIX::tcgetpgrp(0);
my ($saved, $cbreak) = (POSIX::Termios->new, POSIX::Termios->new);
$saved->getattr(0) && $cbreak->getattr(0) or exit 1;
$cbreak->setlflag($cbreak->getlflag & ~(POSIX::ICANON() | POSIX::ECHO()));
$cbreak->setcc(POSIX::VMIN(), 1);
$cbreak->setcc(POSIX::VTIME(), 0);
$cbreak->setattr(0, POSIX::TCSANOW()) or exit 1;
vec(my $stdin = "", 0, 1) = 1;
my $typed = select($stdin, undef, undef, 0);
$saved->setattr(0, POSIX::TCSANOW()) or exit 1;
exit($typed == 0 ? 0 : 1);
`;
var PYTHON = `
import os, select, sys, termios, tty
if not int(sys.argv[1]) == os.getpgrp() == os.tcgetpgrp(0):
    sys.exit(1)
saved = termios.tcgetattr(0)
try:
    tty.setcbreak(0, termios.TCSANOW)
    typed = select.select([0], [], [], 0)[0]
finally:
    termios.tcsetattr(0, termios.TCSANOW, saved)
sys.exit(1 if typed else 0)
`;
var BUSY2 = 1;
var PERL_PROBE = ["/usr/bin/perl", "-e", PERL2];
var PYTHON_PROBE = ["python3", "-I", "-c", PYTHON];
function starterIsIdle(foreground, probes = [PERL_PROBE, PYTHON_PROBE]) {
  for (const probe of probes) {
    const [file = "", ...args] = ignoringInterrupts([...probe, String(foreground)]);
    const status = spawnSync4(file, args, { stdio: ["inherit", "ignore", "ignore"] }).status;
    if (status === 0 || status === BUSY2) return status === 0;
  }
  return false;
}

// src/startup/session.ts
var ACTION = "sesessionist";
var HOST_KEPT = "Startup host kept; its work or session state changed.";
async function offerLauncher(starter, io) {
  const text2 = async (...args) => {
    const result = await io.rex(args);
    if (result.code !== 0) throw new Error(`Rex request failed (exit ${result.code}).`);
    if (result.undecodable) throw new Error(`Rex sent invalid text for ${args.slice(0, 3).join(" ")}.`);
    return result.stdout;
  };
  const json = async (...args) => {
    const reply = await text2(...args);
    try {
      return JSON.parse(reply);
    } catch {
      throw new Error(`Rex sent invalid JSON for ${args.slice(0, 3).join(" ")}.`);
    }
  };
  const apiArgs = (method, args = {}) => ["api", "call", method, JSON.stringify(args)];
  const api = (method, args) => json(...apiArgs(method, args));
  const sessions = async () => parseSessionList(await text2(...apiArgs("session.list"))).map((s) => s.session_id);
  const instance = async () => field(await api("server.status"), "instance_id");
  const session = field(await json("session", "inspect", starter, "--json"), "session_id");
  if (!isId(session, "session:")) throw new Error("Rex did not identify the session containing the starter pane.");
  const askStarter = (...args) => json("block", "call", "-s", session, "-b", starter, ...args);
  const quietWindow = async (launcher) => {
    const view = await api("session.view", { session_id: session });
    const windows = list(view, "windows");
    if (field(view, "session_id") !== session || windows.length !== 1) return void 0;
    const window2 = field(windows[0], "window_id");
    if (typeof window2 !== "string" || window2 === "") return void 0;
    const blocks = list(await api("session.list_blocks", { session_id: session }), "blocks");
    const ids = blocks.map((block) => field(block, "block_id"));
    if (!ids.includes(starter) || ids.some((id) => id !== starter && id !== launcher)) return void 0;
    if (!blocks.every((block) => field(block, "placement") === "placed" && field(block, "window_id") === window2)) return void 0;
    if (list(await askStarter("program_status"), "records").length !== 0) return void 0;
    const foreground = field(await askStarter("process"), "foreground");
    if (!foreground) return void 0;
    const pid = field(foreground, "pid");
    return typeof pid === "number" && io.starterIsIdle(pid) ? window2 : void 0;
  };
  const noScrollback = async () => {
    try {
      if (field(await askStarter("modes"), "screen") !== "primary") return false;
      const before2 = io.size();
      const format = { format: "vt", trim: false, unwrap: false, max_bytes: 65536 };
      const capture = await askStarter("format", JSON.stringify(format));
      const { id, content } = capture;
      if (id || typeof content !== "string" || before2 === void 0 || before2.rows <= 1) return false;
      const breaks = before2.rows - 1;
      if (count(content, "\n") !== breaks || count(content, "\r\n") !== breaks) return false;
      const after2 = io.size();
      return after2?.rows === before2.rows && after2.columns === before2.columns;
    } catch {
      return false;
    }
  };
  const offer = async (socket) => {
    const args = ["startup=true", ...socket ? [`startup_notify_socket=${socket}`] : []];
    const pane2 = field(await json("do", "-s", session, "-b", starter, ACTION, ...args, "--json"), "block_id");
    if (!isId(pane2, "block:") || pane2 === starter) throw new Error("Rex did not identify the startup launcher pane.");
    return pane2;
  };
  const wait = async (pane2) => (await io.rex(["wait", "-s", session, pane2])).code;
  const only = await sessions();
  if (only.length !== 1 || only[0] !== session) return;
  const window = await quietWindow();
  if (window === void 0) return;
  if (!await noScrollback()) {
    await wait(await offer());
    return;
  }
  const server = await instance();
  if (typeof server !== "string" || server === "") throw new Error("Cannot identify the local Rex server instance.");
  const listener = await io.listen();
  let pane, receipt;
  try {
    pane = await offer(listener.path);
    if (await wait(pane) !== 0) return;
    receipt = await listener.next();
  } finally {
    listener.close();
  }
  if (!receipt) return;
  const { source, sender, target } = receipt;
  const handedOff = source === session && sender === pane && isId(target, "session:") && target !== source;
  const remain = async () => {
    const now = new Set(await sessions());
    return now.size === 2 && now.has(source) && now.has(target);
  };
  if (handedOff && await remain() && await instance() === server && await noScrollback() && await quietWindow(pane) === window) {
    await api("session.destroy", { session_id: session });
  } else {
    io.warn(HOST_KEPT);
  }
}
function isId(value, prefix) {
  return typeof value === "string" && value.startsWith(prefix) && value !== prefix;
}
function field(value, name) {
  if (typeof value !== "object" || value === null || !Object.hasOwn(value, name)) {
    throw new Error(`Rex's reply has no ${name}.`);
  }
  return value[name];
}
function list(value, name) {
  const items = field(value, name);
  if (!Array.isArray(items)) throw new Error(`Rex's reply has no list of ${name}.`);
  return items;
}
var count = (text2, part) => text2.split(part).length - 1;

// src/startup/main.ts
async function runStartup(_argv, env) {
  process.on("SIGINT", () => {
  });
  try {
    const checked = checkServer(env.REX_SERVER);
    if (!checked.ok) throw new Error(checked.message);
    if (!env.REX_BLOCK) throw new Error("REX_BLOCK must name the starter pane.");
    const { server } = checked;
    await offerLauncher(env.REX_BLOCK, {
      async rex(args) {
        const result = await runArgv(ignoringInterrupts(rexServerArgv({ server, bin: "rex" }, args)));
        process.stderr.write(result.stderr);
        return result;
      },
      size: terminalSize,
      starterIsIdle,
      listen,
      warn: say
    });
    return 0;
  } catch (error) {
    say(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
var say = (message2) => void process.stderr.write(`SE/SESSION/IST: ${message2}
`);
async function listen() {
  const listener = await createReceiptListener("/tmp");
  for (const signal of ["SIGHUP", "SIGTERM"]) {
    const end = () => {
      listener.close();
      process.off(signal, end);
      process.kill(process.pid, signal);
    };
    process.on(signal, end);
  }
  return listener;
}

// src/main.ts
var keyDelays = { escapeDelay: 50 };
var mouse = { motion: false };
var NATIVE = process.argv[0] === "scriptc";
var ITSELF = NATIVE ? [process.execPath] : [process.execPath, process.argv[1]];
var ROOT = resolve4(ITSELF.at(-1), "../..");
async function main(argv) {
  const command = parseArgs(argv);
  switch (command.kind) {
    case "help":
      process.stdout.write(USAGE);
      break;
    case "version":
      process.stdout.write(versionText());
      break;
    case "job":
      process.exitCode = await runJob(command.job, command.payloadPath);
      break;
    case "startup":
      process.exitCode = await runStartup(command.argv, process.env);
      break;
    // The pane must close now, even if an abandoned request is still open.
    case "refused":
      return process.exit(await refuse([command.message]));
    case "launcher":
      return process.exit(await runLauncher(command.args));
  }
}
var checkedOut = () => readVersion(ROOT, process.env.HOME || homedir3());
function versionText() {
  const version = checkedOut();
  const name = ["sesessionist", version?.branch, version?.commit].filter((part) => part !== void 0).join(" ");
  return `${name}, ${NATIVE ? "native build" : "bundle"}
${ROOT}
`;
}
async function runLauncher(args) {
  showCue(cueOf(checkedOut()));
  process.env.PATH = toolPath(process.env);
  const created = createContext(args, process.env, ITSELF);
  if (!created.ok) return refuse(created.lines);
  process.env.REX_SERVER = created.context.rex.server;
  if (!hasTerminal()) return refuse(["The launcher needs a terminal."]);
  const controller = createController(created.context, { terminal: (sequence) => void process.stdout.write(sequence) });
  const stopWatching = cancelAtInputEnd(process.stdin, controller.keys);
  const finished = controller.run();
  const app = runApp({
    view: controller.view,
    keys: controller.keys,
    keyDelays,
    mouse,
    onSignal: controller.hangUp
  });
  const code2 = await finished;
  stopWatching();
  app.stop();
  return code2;
}
var hasTerminal = () => process.stdin.isTTY && process.stdout.isTTY;
async function refuse(lines) {
  if (!hasTerminal()) {
    process.stderr.write(`${lines.join("\n")}
`);
    return 1;
  }
  const message2 = createMessage(lines, []);
  await new Promise((resolve5) => {
    const stopWatching = cancelAtInputEnd(process.stdin, message2.keys);
    const app = runApp({ view: message2.view, keys: message2.keys, keyDelays, mouse });
    message2.open(() => {
      stopWatching();
      app.stop();
      resolve5();
    });
  });
  return 1;
}
await main(process.argv.slice(2));
