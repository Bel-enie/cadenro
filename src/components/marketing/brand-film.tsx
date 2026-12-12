import type { CSSProperties, ReactNode } from "react";
import { formatNaira } from "@/lib/money";
import { FilmViewport } from "./film-viewport";

/**
 * The homepage "brand film": a rounded, glowing frame with a looping golden-hour scene of a campus food stall and the
 * Cadenro mark assembling stage by stage (demand, preparation, collection, then the handover dot).
 *
 * It is an original animated illustration (inline SVG + CSS, no media download). If a real clip is produced later,
 * put it in public/media and set FILM_VIDEO; the illustration stays underneath as the poster and as the reduced-motion
 * and no-video fallback. All motion stops under prefers-reduced-motion and pauses while the film is off screen.
 */
const FILM_VIDEO: string | null = null;

const WORDMARK = {
  transform: "translate(60 36.000) scale(0.03380)",
  d: "M375.3995361328125 16.0Q277.9996337890625 16.0 202.69976806640625 -28.20001220703125Q127.39990234375 -72.4000244140625 84.70001220703125 -155.10003662109375Q42.0001220703125 -237.800048828125 42.0001220703125 -354.0Q42.0001220703125 -467.2000732421875 83.2000732421875 -550.7000732421875Q124.4000244140625 -634.2000732421875 199.9998779296875 -680.1000366210938Q275.5997314453125 -726.0 377.7994384765625 -726.0Q516.9990234375 -726.0 594.2987670898438 -657.400146484375Q671.5985107421875 -588.80029296875 694.198486328125 -462.40087890625L536.001220703125 -455.8009033203125Q524.0010986328125 -522.80126953125 484.000732421875 -560.5015258789062Q444.0003662109375 -598.2017822265625 377.7994384765625 -598.2017822265625Q321.198974609375 -598.2017822265625 281.0985107421875 -567.901611328125Q240.998046875 -537.6014404296875 219.7977294921875 -482.7010498046875Q198.597412109375 -427.8006591796875 198.597412109375 -354.0Q198.597412109375 -278.9993896484375 220.397705078125 -224.5989990234375Q242.197998046875 -170.1986083984375 282.2984619140625 -140.9984130859375Q322.39892578125 -111.7982177734375 376.5994873046875 -111.7982177734375Q448.600341796875 -111.7982177734375 488.2008056640625 -152.49853515625Q527.80126953125 -193.1988525390625 538.4013671875 -265.3992919921875L697.1986083984375 -258.79931640625Q682.9986572265625 -172.19970703125 641.998779296875 -110.89984130859375Q600.9989013671875 -49.5999755859375 534.299072265625 -16.79998779296875Q467.5992431640625 16.0 375.3995361328125 16.0Z M924.39990234375 12.0Q840.5999755859375 12.0 788.2001342773438 -26.5999755859375Q735.80029296875 -65.199951171875 735.80029296875 -134.39990234375Q735.80029296875 -204.7998046875 780.3001098632812 -243.49981689453125Q824.7999267578125 -282.1998291015625 912.39990234375 -299.999755859375L1084.800537109375 -334.3997802734375Q1084.800537109375 -386.400390625 1061.4002075195312 -412.8006591796875Q1037.9998779296875 -439.200927734375 993.59912109375 -439.200927734375Q951.1986083984375 -439.200927734375 927.2982788085938 -419.500732421875Q903.39794921875 -399.800537109375 895.5977783203125 -362.2001953125L744.80029296875 -368.6002197265625Q760.4002685546875 -457.399658203125 824.7999877929688 -502.69970703125Q889.19970703125 -547.999755859375 993.59912109375 -547.999755859375Q1113.598388671875 -547.999755859375 1174.1981201171875 -490.79974365234375Q1234.7978515625 -433.5997314453125 1234.7978515625 -323.60009765625V-141.1986083984375Q1234.7978515625 -118.3988037109375 1242.497802734375 -110.59881591796875Q1250.19775390625 -102.798828125 1265.19775390625 -102.798828125H1280.197998046875V0.0Q1273.1981201171875 2.199951171875 1257.598388671875 3.89990234375Q1241.9986572265625 5.599853515625 1226.598876953125 5.599853515625Q1194.7987060546875 5.599853515625 1167.1989135742188 -5.00018310546875Q1139.59912109375 -15.6002197265625 1122.9993896484375 -42.5001220703125Q1106.399658203125 -69.4000244140625 1106.399658203125 -118.399658203125L1118.799560546875 -108.0Q1109.399658203125 -72.2000732421875 1083.599609375 -45.00006103515625Q1057.799560546875 -17.800048828125 1017.4995727539062 -2.9000244140625Q977.1995849609375 12.0 924.39990234375 12.0ZM959.998779296875 -90.798828125Q997.3994140625 -90.798828125 1025.2998046875 -105.59906005859375Q1053.2001953125 -120.3992919921875 1069.0003662109375 -148.099609375Q1084.800537109375 -175.7999267578125 1084.800537109375 -214.400146484375V-240.400634765625L963.198486328125 -214.400390625Q926.5977783203125 -206.80029296875 908.4976806640625 -190.5001220703125Q890.3975830078125 -174.199951171875 890.3975830078125 -148.399658203125Q890.3975830078125 -120.999267578125 908.1979370117188 -105.8990478515625Q925.998291015625 -90.798828125 959.998779296875 -90.798828125Z M1514.6004638671875 12.0Q1446.8004150390625 12.0 1397.5003662109375 -22.29998779296875Q1348.2003173828125 -56.5999755859375 1321.5003051757812 -119.49993896484375Q1294.80029296875 -182.39990234375 1294.80029296875 -267.9998779296875Q1294.80029296875 -353.599853515625 1321.80029296875 -416.49981689453125Q1348.80029296875 -479.3997802734375 1398.4003295898438 -513.6997680664062Q1448.0003662109375 -547.999755859375 1514.6004638671875 -547.999755859375Q1571.80029296875 -547.999755859375 1613.400390625 -524.5997924804688Q1655.00048828125 -501.1998291015625 1676.4005126953125 -459.599853515625V-710.0H1826.3978271484375V0.0H1682.6005859375L1679.6005859375 -78.800048828125Q1657.6005859375 -35.800048828125 1614.1005249023438 -11.9000244140625Q1570.6004638671875 12.0 1514.6004638671875 12.0ZM1563.9991455078125 -103.3985595703125Q1600.1995849609375 -103.3985595703125 1625.1998901367188 -121.998779296875Q1650.2001953125 -140.5989990234375 1663.3003540039062 -177.29931640625Q1676.4005126953125 -213.9996337890625 1676.4005126953125 -267.9998779296875Q1676.4005126953125 -322.8001708984375 1663.3003540039062 -359.30047607421875Q1650.2001953125 -395.80078125 1625.1998901367188 -414.20098876953125Q1600.1995849609375 -432.6011962890625 1563.9991455078125 -432.6011962890625Q1511.3984375 -432.6011962890625 1480.3980102539062 -388.5008544921875Q1449.3975830078125 -344.4005126953125 1449.3975830078125 -267.9998779296875Q1449.3975830078125 -193.19921875 1480.697998046875 -148.29888916015625Q1511.9984130859375 -103.3985595703125 1563.9991455078125 -103.3985595703125Z M2164.399169921875 12.0Q2082.199462890625 12.0 2021.3997192382812 -22.5999755859375Q1960.5999755859375 -57.199951171875 1927.2001342773438 -120.2999267578125Q1893.80029296875 -183.39990234375 1893.80029296875 -267.9998779296875Q1893.80029296875 -352.599853515625 1927.2001342773438 -415.1998291015625Q1960.5999755859375 -477.7998046875 2020.9996948242188 -512.8997802734375Q2081.3994140625 -547.999755859375 2162.799072265625 -547.999755859375Q2242.5986328125 -547.999755859375 2301.8983764648438 -513.099853515625Q2361.1981201171875 -478.199951171875 2393.3980102539062 -413.2000732421875Q2425.597900390625 -348.2001953125 2425.597900390625 -258.000244140625V-227.6004638671875H2048.99755859375Q2052.1976318359375 -164.1995849609375 2083.697998046875 -132.89910888671875Q2115.1983642578125 -101.5986328125 2166.799072265625 -101.5986328125Q2204.9996337890625 -101.5986328125 2230.699951171875 -117.99896240234375Q2256.4002685546875 -134.3992919921875 2267.0003662109375 -167.1995849609375L2418.1978759765625 -158.399658203125Q2396.597900390625 -77.800048828125 2328.7982788085938 -32.9000244140625Q2260.9986572265625 12.0 2164.399169921875 12.0ZM2048.99755859375 -319.5997314453125H2272.400390625Q2269.4002685546875 -378.6004638671875 2239.5999145507812 -407.70074462890625Q2209.799560546875 -436.801025390625 2162.799072265625 -436.801025390625Q2116.198486328125 -436.801025390625 2085.6981201171875 -406.20074462890625Q2055.19775390625 -375.6004638671875 2048.99755859375 -319.5997314453125Z M2492.6005859375 0.0V-535.999755859375H2627.7982177734375L2633.798095703125 -378.8006591796875L2615.3984375 -383.600830078125Q2622.99853515625 -443.80029296875 2647.6985473632812 -479.7000732421875Q2672.3985595703125 -515.599853515625 2709.0985107421875 -531.7998046875Q2745.7984619140625 -547.999755859375 2789.79833984375 -547.999755859375Q2847.7984619140625 -547.999755859375 2888.4984130859375 -522.7996826171875Q2929.1983642578125 -497.599609375 2950.7982788085938 -452.099609375Q2972.398193359375 -406.599609375 2972.398193359375 -344.599853515625V0.0H2822.40087890625V-294.8009033203125Q2822.40087890625 -337.8011474609375 2815.1007080078125 -367.7012939453125Q2807.800537109375 -397.6014404296875 2789.7002563476562 -413.301513671875Q2771.5999755859375 -429.0015869140625 2739.9996337890625 -429.0015869140625Q2693.3990478515625 -429.0015869140625 2667.9984741210938 -394.40142822265625Q2642.597900390625 -359.80126953125 2642.597900390625 -294.8009033203125V0.0Z M3068.6005859375 0.0V-535.999755859375H3210.997802734375L3216.19775390625 -380.400634765625L3204.597900390625 -382.8006591796875Q3217.5977783203125 -464.0001220703125 3250.7977905273438 -499.99993896484375Q3283.997802734375 -535.999755859375 3342.397705078125 -535.999755859375H3390.7978515625V-411.6015625H3341.5977783203125Q3299.7978515625 -411.6015625 3272.6978759765625 -400.701416015625Q3245.597900390625 -389.80126953125 3232.097900390625 -365.80108642578125Q3218.597900390625 -341.8009033203125 3218.597900390625 -301.4007568359375V0.0Z M3702.1990966796875 12.0Q3620.199462890625 12.0 3558.8997192382812 -22.5999755859375Q3497.5999755859375 -57.199951171875 3463.7001342773438 -120.2999267578125Q3429.80029296875 -183.39990234375 3429.80029296875 -267.9998779296875Q3429.80029296875 -352.9998779296875 3463.7001342773438 -415.599853515625Q3497.5999755859375 -478.1998291015625 3558.8997192382812 -513.0997924804688Q3620.199462890625 -547.999755859375 3702.1990966796875 -547.999755859375Q3784.19873046875 -547.999755859375 3845.2984619140625 -513.0997924804688Q3906.398193359375 -478.1998291015625 3940.2980346679688 -415.599853515625Q3974.1978759765625 -352.9998779296875 3974.1978759765625 -267.9998779296875Q3974.1978759765625 -183.39990234375 3940.2980346679688 -120.2999267578125Q3906.398193359375 -57.199951171875 3845.2984619140625 -22.5999755859375Q3784.19873046875 12.0 3702.1990966796875 12.0ZM3702.1990966796875 -103.3985595703125Q3758.3997802734375 -103.3985595703125 3789.0001831054688 -146.59893798828125Q3819.6005859375 -189.79931640625 3819.6005859375 -267.9998779296875Q3819.6005859375 -345.6004638671875 3789.0001831054688 -389.100830078125Q3758.3997802734375 -432.6011962890625 3702.1990966796875 -432.6011962890625Q3645.9984130859375 -432.6011962890625 3615.197998046875 -389.100830078125Q3584.3975830078125 -345.6004638671875 3584.3975830078125 -267.9998779296875Q3584.3975830078125 -189.79931640625 3615.197998046875 -146.59893798828125Q3645.9984130859375 -103.3985595703125 3702.1990966796875 -103.3985595703125Z",
};

// The mark's three stages, as named in public/brand/cadenro-logo.svg.
const STAGES = [
  "M41.321 34A20 20 0 0 1 11.871 39.902L17.329 32.746A11 11 0 0 0 33.526 29.5Z",
  "M10.791 39.018A20 20 0 0 1 10.791 8.982L16.735 15.74A11 11 0 0 0 16.735 32.26Z",
  "M11.871 8.098A20 20 0 0 1 41.321 14L33.526 18.5A11 11 0 0 0 17.329 15.254Z",
];

const PALMS: Array<{ trunk: string; fronds: string[] }> = [
  { trunk: "M167.0 476.0 Q173.6 371.5 197.5 286.0 L206.5 286.0 Q186.2 371.5 185.0 476.0 Z", fronds: ["M202.0 286.0 Q139.1 245.8 85.1 310.9 Q137.2 259.7 202.0 286.0 Z", "M202.0 286.0 Q150.1 214.4 97.1 257.4 Q142.0 225.9 202.0 286.0 Z", "M202.0 286.0 Q189.8 210.5 163.0 226.0 Q176.9 215.7 202.0 286.0 Z", "M202.0 286.0 Q231.7 214.2 238.9 222.3 Q218.6 209.4 202.0 286.0 Z", "M202.0 286.0 Q266.3 229.8 308.5 256.9 Q258.3 218.3 202.0 286.0 Z", "M202.0 286.0 Q266.6 266.1 316.9 310.5 Q264.6 252.3 202.0 286.0 Z", "M202.0 286.0 Q163.7 284.0 141.4 345.5 Q170.7 296.1 202.0 286.0 Z", "M202.0 286.0 Q232.2 301.7 266.1 348.9 Q239.2 289.6 202.0 286.0 Z"] },
  { trunk: "M1178.1 470.0 Q1176.6 352.3 1153.0 256.0 L1163.0 256.0 Q1190.4 352.3 1197.9 470.0 Z", fronds: ["M1158.0 256.0 Q1088.8 211.8 1029.5 283.4 Q1086.7 227.1 1158.0 256.0 Z", "M1158.0 256.0 Q1100.9 177.2 1042.7 224.5 Q1092.0 189.8 1158.0 256.0 Z", "M1158.0 256.0 Q1144.6 172.9 1115.1 190.0 Q1130.4 178.7 1158.0 256.0 Z", "M1158.0 256.0 Q1190.7 177.0 1198.6 185.9 Q1176.2 171.7 1158.0 256.0 Z", "M1158.0 256.0 Q1228.7 194.2 1275.1 224.0 Q1219.9 181.5 1158.0 256.0 Z", "M1158.0 256.0 Q1229.0 234.2 1284.4 282.9 Q1226.9 218.9 1158.0 256.0 Z", "M1158.0 256.0 Q1115.8 253.8 1091.3 321.4 Q1123.5 267.1 1158.0 256.0 Z", "M1158.0 256.0 Q1191.3 273.3 1228.5 325.2 Q1199.0 259.9 1158.0 256.0 Z"] },
  { trunk: "M1070.8 462.0 Q1075.7 379.5 1092.4 312.0 L1099.6 312.0 Q1085.7 379.5 1085.2 462.0 Z", fronds: ["M1096.0 312.0 Q1045.7 279.9 1002.5 331.9 Q1044.1 291.0 1096.0 312.0 Z", "M1096.0 312.0 Q1054.5 254.7 1012.1 289.1 Q1048.0 263.9 1096.0 312.0 Z", "M1096.0 312.0 Q1086.3 251.6 1064.8 264.0 Q1075.9 255.8 1096.0 312.0 Z", "M1096.0 312.0 Q1119.8 254.5 1125.6 261.1 Q1109.2 250.7 1096.0 312.0 Z", "M1096.0 312.0 Q1147.4 267.0 1181.2 288.7 Q1141.0 257.9 1096.0 312.0 Z", "M1096.0 312.0 Q1147.7 296.1 1187.9 331.6 Q1146.1 285.0 1096.0 312.0 Z", "M1096.0 312.0 Q1065.3 310.4 1047.5 359.6 Q1070.9 320.1 1096.0 312.0 Z", "M1096.0 312.0 Q1120.2 324.6 1147.3 362.3 Q1125.8 314.9 1096.0 312.0 Z"] },
];

// Light motes drifting up through the low sun: [x, y, r, seconds, delay, drift].
const MOTES: Array<[number, number, number, number, number, number]> = [
  [120, 420, 3, 11, 0, 18], [230, 560, 2.5, 13, 2.2, -14], [330, 380, 2, 12, 4.1, 22], [450, 600, 3.5, 14, 1.1, 16],
  [560, 340, 2, 10, 6.3, -10], [700, 610, 3, 15, 3.4, 20], [790, 400, 2.5, 12, 0.7, -18], [880, 560, 2, 11, 5.2, 12],
  [960, 330, 3.5, 13, 2.9, 24], [1040, 600, 2.5, 12, 7.4, -16], [1150, 410, 3, 14, 1.8, 14], [1230, 560, 2, 10, 4.7, -12],
  [610, 470, 2, 16, 8.1, 10], [380, 470, 2.5, 13, 9.2, -20],
];

// Grass tufts at the edges of the yard, swaying: [x, y, height, lean].
const TUFTS: Array<[number, number, number, number]> = [
  [36, 690, 120, -10], [70, 690, 150, 8], [104, 690, 96, 14], [1180, 690, 130, -12], [1214, 690, 160, 6], [1250, 690, 104, 16],
];

function tuft(x: number, y: number, h: number, lean: number): string {
  return [-14, -5, 4, 13]
    .map((dx, i) => {
      const top = x + dx + lean + i * 2;
      const hh = h * (0.7 + 0.1 * ((i * 7) % 4));
      return `M${x + dx - 3} ${y} Q${x + dx + lean * 0.3} ${y - hh * 0.5} ${top} ${y - hh} Q${x + dx + lean * 0.3 + 4} ${y - hh * 0.5} ${x + dx + 3} ${y} Z`;
    })
    .join(" ");
}

const vars = (v: Record<string, string>) => v as CSSProperties;

// QR-like module pattern for the pickup screen (decorative; it encodes nothing).
const QR_CELLS = [
  "11100101", "10101110", "11100011", "00011010", "10110111", "01001100", "11101001", "10110110",
];

function Float({ x0, y0, r0, x1, y1, r1, delay = "0s", children }: { x0: number; y0: number; r0: number; x1: number; y1: number; r1: number; delay?: string; children: ReactNode }) {
  return (
    <g
      className="film-float"
      style={vars({ "--x0": `${x0}px`, "--y0": `${y0}px`, "--r0": `${r0}deg`, "--x1": `${x1}px`, "--y1": `${y1}px`, "--r1": `${r1}deg`, animationDelay: delay })}
    >
      {children}
    </g>
  );
}

/** Scene B: ordering on a phone. A pickup time is chosen, the order is reserved and the screen turns into the pickup code. */
/** The dish shown on the film's phone, taken from a published menu so its price matches the marketplace. */
export type FilmDish = { name: string; priceKobo: string; prepMinutes: number };

function SceneOrder({ dish }: { dish?: FilmDish }) {
  return (
    <g className="film-b">
      <rect width="1280" height="800" fill="url(#film-night)" />
      <ellipse cx="640" cy="420" rx="420" ry="330" fill="url(#film-ember)" />

      {/* Ingredients drifting past, behind the phone */}
      <Float x0={-140} y0={180} r0={-30} x1={170} y1={130} r1={20}>
        <rect x="-44" y="-20" width="88" height="40" rx="20" fill="#f3b628" />
        <rect x="-30" y="-10" width="60" height="20" rx="10" fill="#fbd36b" />
      </Float>
      <Float x0={1400} y0={240} r0={40} x1={1090} y1={290} r1={-10} delay="-0.4s">
        <path d="M-50 0C-30 -30 20 -34 52 -8C58 -2 52 8 44 4C16 -10 -14 -6 -40 14C-48 20 -56 8 -50 0Z" fill="#d8321c" />
        <path d="M50 -6C58 -14 66 -16 72 -12" stroke="#4f7a30" strokeWidth="6" strokeLinecap="round" fill="none" />
      </Float>
      <Float x0={1180} y0={900} r0={-20} x1={1010} y1={620} r1={30} delay="-0.8s">
        <path d="M0 -46C30 -30 34 20 0 46C-34 20 -30 -30 0 -46Z" fill="#4f7a30" />
        <path d="M0 -40V40" stroke="#7aa34f" strokeWidth="3" />
      </Float>
      <Float x0={180} y0={900} r0={0} x1={250} y1={600} r1={50} delay="-0.2s">
        <circle r="34" fill="#c8441c" />
        <circle cx="-10" cy="-12" r="9" fill="#fff" opacity="0.3" />
        <path d="M0 -34C-4 -44 4 -48 10 -52" stroke="#4f7a30" strokeWidth="5" strokeLinecap="round" fill="none" />
      </Float>

      {/* The phone */}
      <ellipse cx="640" cy="742" rx="180" ry="22" fill="#000" opacity="0.35" />
      <g className="film-phone">
        <rect x="496" y="64" width="288" height="656" rx="46" fill="#120a05" />
        <rect x="496" y="64" width="288" height="656" rx="46" fill="none" stroke="#4a3426" strokeWidth="3" />
        <rect x="508" y="76" width="264" height="632" rx="36" fill="#fffaf0" />
        <rect x="600" y="86" width="80" height="20" rx="10" fill="#120a05" />
        <text x="530" y="102" fontSize="14" fontWeight="600" fill="#2b1a10" style={{ fontFamily: "var(--font-sans)" }}>
          11:42
        </text>
        <g transform="translate(528 120) scale(0.62)">
          {STAGES.map((d) => (
            <path key={d} d={d} fill="#c8441c" />
          ))}
          <circle cx="39.5" cy="24" r="5" fill="#f3b628" />
        </g>
        <text x="562" y="143" fontSize="20" fontWeight="700" fill="#2b1a10" letterSpacing="-0.5" style={{ fontFamily: "var(--font-sans)" }}>
          Cadenro
        </text>

        <g className="film-screen-order" style={{ fontFamily: "var(--font-sans)" }}>
          <text x="530" y="182" fontSize="13" fill="#6e5a4b">
            Campus kitchen · open now
          </text>
          <rect x="524" y="196" width="232" height="196" rx="18" fill="#fbe6dc" />
          <ellipse cx="640" cy="276" rx="78" ry="42" fill="#fff7ea" />
          <path d="M576 276C584 244 620 232 646 234C672 236 694 252 698 276Z" fill="#e0702c" />
          <circle cx="612" cy="258" r="3" fill="#f6a067" />
          <circle cx="640" cy="248" r="3" fill="#f6a067" />
          <path d="M664 262C676 246 700 248 704 266C706 276 690 280 676 278Z" fill="#a0522d" />
          <rect x="590" y="282" width="34" height="14" rx="7" fill="#f3b628" transform="rotate(-10 607 289)" />
          <text x="538" y="356" fontSize="17" fontWeight="700" fill="#2b1a10">
            {dish?.name ?? "Jollof rice & chicken"}
          </text>
          <text x="538" y="378" fontSize="13" fill="#6e5a4b">
            {dish ? `${formatNaira(dish.priceKobo)} · ready in ${dish.prepMinutes} min` : "Pick a pickup time"}
          </text>
          <text x="530" y="424" fontSize="14" fontWeight="700" fill="#2b1a10">
            Pickup time
          </text>
          {[
            [528, "12:00"],
            [604, "12:15"],
            [680, "12:30"],
          ].map(([x, label]) => (
            <g key={label}>
              <rect x={x} y="436" width="72" height="40" rx="20" className={label === "12:15" ? "film-chip-bg" : undefined} fill="#fffaf0" stroke="#ecdfca" strokeWidth="2" />
              <text x={Number(x) + 36} y="461" textAnchor="middle" fontSize="15" fontWeight="600" className={label === "12:15" ? "film-chip-text" : undefined} fill="#2b1a10">
                {label}
              </text>
            </g>
          ))}
          <text x="640" y="498" textAnchor="middle" fontSize="12" fontWeight="600" fill="#c8441c">
            Recommended
          </text>
          <g className="film-press">
            <rect x="528" y="620" width="224" height="54" rx="27" fill="#c8441c" />
            <text x="640" y="653" textAnchor="middle" fontSize="18" fontWeight="700" fill="#fffaf0">
              Reserve pickup
            </text>
          </g>
        </g>

        <g className="film-screen-ready" style={{ fontFamily: "var(--font-sans)" }}>
          <text x="640" y="206" textAnchor="middle" fontSize="22" fontWeight="700" fill="#2b1a10">
            Ready for pickup
          </text>
          <text x="640" y="234" textAnchor="middle" fontSize="14" fill="#6e5a4b">
            Counter 2 · 12:15
          </text>
          <rect x="556" y="256" width="168" height="168" rx="16" fill="#ffffff" stroke="#ecdfca" strokeWidth="2" />
          {QR_CELLS.map((row, r) =>
            row.split("").map((c, k) =>
              c === "1" ? <rect key={`${r}-${k}`} x={572 + k * 17} y={272 + r * 17} width="15" height="15" rx="2" fill="#2b1a10" /> : null,
            ),
          )}
          <text x="640" y="462" textAnchor="middle" fontSize="19" fontWeight="700" letterSpacing="2" fill="#2b1a10" style={{ fontFamily: "var(--font-mono)" }}>
            K7M2Q-8XWD
          </text>
          <text x="640" y="488" textAnchor="middle" fontSize="13" fill="#6e5a4b">
            One scan at the counter
          </text>
          <path d="M564 560H716" stroke="#ecdfca" strokeWidth="4" strokeLinecap="round" />
          <path d="M564 560H666" stroke="#c8441c" strokeWidth="4" strokeLinecap="round" />
          {[
            [564, "Ordered"],
            [615, "Cooking"],
            [666, "Ready"],
            [716, "Collected"],
          ].map(([x, label], i) => (
            <g key={label}>
              <circle cx={x} cy="560" r="9" fill={i < 3 ? "#c8441c" : "#fffaf0"} stroke={i < 3 ? "#c8441c" : "#d9c7ad"} strokeWidth="3" />
              <text x={x} y="588" textAnchor="middle" fontSize="10.5" fill="#6e5a4b">
                {label}
              </text>
            </g>
          ))}
        </g>
      </g>

      {/* Ingredients in front of the phone, and the ready toast */}
      <Float x0={1060} y0={-80} r0={0} x1={910} y1={150} r1={70} delay="-0.6s">
        <rect x="-30" y="-14" width="60" height="28" rx="14" fill="#e9a21a" />
      </Float>
      <g className="film-toast" style={{ fontFamily: "var(--font-sans)" }}>
        <rect x="740" y="170" width="300" height="66" rx="20" fill="#fffaf0" />
        <rect x="740" y="170" width="300" height="66" rx="20" fill="none" stroke="#ecdfca" strokeWidth="2" />
        <circle cx="772" cy="203" r="12" fill="#f3b628" />
        <text x="796" y="198" fontSize="16" fontWeight="700" fill="#2b1a10">
          Your jollof is ready
        </text>
        <text x="796" y="220" fontSize="13" fill="#6e5a4b">
          Counter 2 · show your code
        </text>
      </g>
    </g>
  );
}

export function BrandFilm({ className = "", dish }: { className?: string; dish?: FilmDish }) {
  return (
    <FilmViewport className={`group/film relative ${className}`}>
      <div aria-hidden className="film-glow absolute -inset-1 rounded-[30px] opacity-50 blur-lg transition-opacity duration-1000 group-hover/film:opacity-80 group-hover/film:duration-200" />
      <div className="brand-film relative overflow-hidden rounded-[26px] bg-cocoa shadow-showcase ring-1 ring-black/5">
        <svg
          viewBox="0 0 1280 800"
          className="block h-auto w-full"
          role="img"
          aria-label="Cadenro brand film, an animated illustration. A campus food stall at golden hour with steam rising from a pot of jollof while the Cadenro logo assembles; then a phone where a student picks a 12:15 pickup, reserves it, and the screen turns into a pickup code with a ready notification."
        >
          <defs>
            <linearGradient id="film-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff3dc" />
              <stop offset="0.55" stopColor="#fcd8a0" />
              <stop offset="1" stopColor="#f2a45a" />
            </linearGradient>
            <radialGradient id="film-sun-glow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fffaf0" stopOpacity="1" />
              <stop offset="0.25" stopColor="#ffe3a3" stopOpacity="0.85" />
              <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="film-ground" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#9a522b" />
              <stop offset="0.45" stopColor="#5e321b" />
              <stop offset="1" stopColor="#2e1a0f" />
            </linearGradient>
            <radialGradient id="film-sheen" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffb867" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffb867" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="film-shade" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#2b1a10" stopOpacity="0.5" />
              <stop offset="1" stopColor="#2b1a10" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="film-wood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#6b3b20" />
              <stop offset="1" stopColor="#3b2416" />
            </linearGradient>
            <radialGradient id="film-mote" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fffaf0" stopOpacity="1" />
              <stop offset="1" stopColor="#fffaf0" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="film-night" cx="0.5" cy="0.52" r="0.75">
              <stop offset="0" stopColor="#5a3420" />
              <stop offset="0.55" stopColor="#2a180e" />
              <stop offset="1" stopColor="#140b06" />
            </radialGradient>
            <radialGradient id="film-ember" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#e0702c" stopOpacity="0.45" />
              <stop offset="1" stopColor="#e0702c" stopOpacity="0" />
            </radialGradient>
            <clipPath id="film-awning">
              <path d="M0 0H1280V44C1280 62 1240 62 1240 44C1240 62 1200 62 1200 44C1200 62 1160 62 1160 44C1160 62 1120 62 1120 44C1120 62 1080 62 1080 44C1080 62 1040 62 1040 44C1040 62 1000 62 1000 44C1000 62 960 62 960 44C960 62 920 62 920 44C920 62 880 62 880 44C880 62 840 62 840 44C840 62 800 62 800 44C800 62 760 62 760 44C760 62 720 62 720 44C720 62 680 62 680 44C680 62 640 62 640 44C640 62 600 62 600 44C600 62 560 62 560 44C560 62 520 62 520 44C520 62 480 62 480 44C480 62 440 62 440 44C440 62 400 62 400 44C400 62 360 62 360 44C360 62 320 62 320 44C320 62 280 62 280 44C280 62 240 62 240 44C240 62 200 62 200 44C200 62 160 62 160 44C160 62 120 62 120 44C120 62 80 62 80 44C80 62 40 62 40 44C40 62 0 62 0 44Z" />
            </clipPath>
          </defs>

          {/* Scene A: the campus food stall at golden hour; the camera pushes in while the mark assembles. */}
          <g className="film-a">
          <g className="film-scene">
            {/* Sky and low sun */}
            <rect width="1280" height="460" fill="url(#film-sky)" />
            <g className="film-sun">
              <circle cx="1000" cy="420" r="300" fill="url(#film-sun-glow)" />
              <circle cx="1000" cy="420" r="58" fill="#fff6e0" />
            </g>
            <g className="film-rays" fill="#fff3cf">
              <path d="M1000 420 L-40 150 L-40 250 Z" opacity="0.14" />
              <path d="M1000 420 L-40 330 L-40 380 Z" opacity="0.1" />
              <path d="M1000 420 L300 -20 L420 -20 Z" opacity="0.1" />
            </g>

            {/* Far hills and a campus skyline in silhouette */}
            <path d="M0 418C150 392 290 408 420 398C560 386 700 410 830 398C960 386 1110 404 1280 392V470H0Z" fill="#dc9157" opacity="0.6" />
            <g fill="#8f4e2c">
              <rect x="60" y="356" width="84" height="104" rx="2" />
              <rect x="144" y="330" width="58" height="130" rx="2" />
              <rect x="246" y="314" width="62" height="48" rx="10" />
              <path d="M246 316 L277 294 L308 316Z" />
              <path d="M254 362 L262 460 M300 362 L292 460 M258 400 L296 420 M296 400 L258 420" stroke="#8f4e2c" strokeWidth="5" />
              <rect x="336" y="378" width="132" height="82" rx="2" />
              <rect x="486" y="396" width="70" height="64" rx="2" />
              <rect x="722" y="388" width="96" height="72" rx="2" />
              <rect x="836" y="350" width="108" height="110" rx="2" />
              <rect x="944" y="372" width="64" height="88" rx="2" />
              <rect x="1112" y="342" width="92" height="118" rx="2" />
            </g>
            <g fill="#ffd27a" opacity="0.85">
              <rect x="76" y="374" width="10" height="8" />
              <rect x="104" y="374" width="10" height="8" />
              <rect x="160" y="350" width="9" height="8" />
              <rect x="178" y="372" width="9" height="8" />
              <rect x="356" y="396" width="12" height="8" />
              <rect x="400" y="396" width="12" height="8" />
              <rect x="854" y="370" width="11" height="8" />
              <rect x="896" y="392" width="11" height="8" />
              <rect x="1130" y="362" width="10" height="8" />
              <rect x="1170" y="384" width="10" height="8" />
            </g>

            {/* The yard */}
            <rect y="440" width="1280" height="360" fill="url(#film-ground)" />
            <ellipse cx="1000" cy="452" rx="420" ry="70" fill="url(#film-sheen)" />
            <g fill="#4a2816">
              {PALMS.map((p, i) => (
                <g key={i}>
                  <path d={p.trunk} />
                  <g className="film-sway" style={vars({ animationDelay: `${-i * 1.7}s`, animationDuration: `${7 + i}s` })}>
                    {p.fronds.map((d) => (
                      <path key={d} d={d} />
                    ))}
                  </g>
                </g>
              ))}
            </g>

            {/* Soft shade so the mark reads over the scene */}
            <ellipse cx="640" cy="535" rx="430" ry="150" fill="url(#film-shade)" />

            {/* Counter, pot of jollof and a plate ready for pickup */}
            <g fill="#3a2214">
              {TUFTS.map(([x, y, h, lean], i) => (
                <path key={i} className="film-sway" d={tuft(x, y, h, lean)} style={vars({ animationDelay: `${-i * 0.9}s`, animationDuration: `${5 + (i % 3)}s` })} />
              ))}
            </g>
            <rect x="-10" y="690" width="1300" height="120" fill="url(#film-wood)" />
            <rect x="-10" y="684" width="1300" height="12" rx="4" fill="#a0603a" />

            <g>
              <rect x="64" y="646" width="20" height="14" rx="5" fill="#2b1a10" />
              <rect x="286" y="646" width="20" height="14" rx="5" fill="#2b1a10" />
              <path d="M80 600H290V662C290 678 278 688 262 688H108C92 688 80 678 80 662Z" fill="#2b1a10" />
              <path d="M92 612V662C92 672 98 678 108 678" stroke="#fffaf0" strokeOpacity="0.14" strokeWidth="5" fill="none" strokeLinecap="round" />
              <ellipse cx="185" cy="600" rx="112" ry="15" fill="#4a2c1a" />
              <ellipse cx="185" cy="602" rx="98" ry="10" fill="#d9542a" />
              <g fill="#f08a4b">
                <circle cx="150" cy="600" r="2.5" />
                <circle cx="182" cy="604" r="2.5" />
                <circle cx="214" cy="599" r="2.5" />
                <circle cx="240" cy="603" r="2.5" />
              </g>
              <g fill="none" stroke="#fffaf0" strokeLinecap="round">
                {(
                  [
                    [140, 0],
                    [186, 1.7],
                    [232, 3.4],
                  ] as const
                ).map(([x, delay]) => (
                  <g key={x} className="film-steam" style={vars({ animationDelay: `${delay}s` })}>
                    <path d={`M${x} 586C${x - 16} 556 ${x + 16} 530 ${x} 500C${x - 14} 474 ${x + 12} 452 ${x} 426`} strokeWidth="18" strokeOpacity="0.16" />
                    <path d={`M${x} 586C${x - 16} 556 ${x + 16} 530 ${x} 500C${x - 14} 474 ${x + 12} 452 ${x} 426`} strokeWidth="6" strokeOpacity="0.35" />
                  </g>
                ))}
              </g>
            </g>

            <g>
              <ellipse cx="1090" cy="684" rx="124" ry="20" fill="#2b1a10" opacity="0.35" />
              <ellipse cx="1090" cy="676" rx="118" ry="22" fill="#fff7ea" />
              <ellipse cx="1090" cy="672" rx="96" ry="15" fill="#f1e4cf" />
              <path d="M1012 668C1020 640 1060 630 1090 632C1112 633 1128 646 1124 666Z" fill="#e0702c" />
              <g fill="#f08a4b">
                <circle cx="1040" cy="652" r="2.4" />
                <circle cx="1066" cy="644" r="2.4" />
                <circle cx="1094" cy="646" r="2.4" />
              </g>
              <rect x="1118" y="650" width="30" height="13" rx="6.5" fill="#f3b628" transform="rotate(-14 1133 656)" />
              <rect x="1130" y="662" width="30" height="13" rx="6.5" fill="#e9a21a" transform="rotate(8 1145 668)" />
              <circle cx="1104" cy="664" r="5" fill="#4f7a30" />
              <circle cx="1116" cy="668" r="4" fill="#5f8f3a" />
              <path d="M1196 600H1240L1234 682C1233 688 1229 690 1224 690H1212C1207 690 1203 688 1202 682Z" fill="#7a1f45" />
              <path d="M1196 600H1240" stroke="#fff7ea" strokeOpacity="0.5" strokeWidth="3" />
              <path d="M1226 604L1240 560" stroke="#f3b628" strokeWidth="6" strokeLinecap="round" />
            </g>

            {/* Awning of the stall */}
            <g clipPath="url(#film-awning)">
              {Array.from({ length: 16 }, (_, i) => (
                <rect key={i} x={i * 80} y="0" width="80" height="64" fill={i % 2 ? "#fbf5ea" : "#c8441c"} />
              ))}
              <rect y="0" width="1280" height="64" fill="#2b1a10" opacity="0.08" />
            </g>

            {/* Drifting light */}
            {MOTES.map(([x, y, r, d, delay, dx], i) => (
              <circle
                key={i}
                className="film-mote"
                cx={x}
                cy={y}
                r={r * 2.2}
                fill="url(#film-mote)"
                style={vars({ "--d": `${d}s`, "--delay": `${-delay}s`, "--dx": `${dx}px` })}
              />
            ))}
          </g>

          {/* The mark assembles: demand, preparation, collection, then the handover */}
          <g transform="translate(327 462) scale(3.2)">
            {STAGES.map((d, i) => (
              <path key={d} d={d} fill="#fffaf0" className="film-stage" style={vars({ "--at": `${0.35 + i * 0.28}s` })} />
            ))}
            <circle cx="39.5" cy="24" r="5" fill="#f3b628" className="film-dot" style={vars({ "--at": "1.3s" })} />
            {/* The animation sets a CSS transform, which would replace the path's own transform attribute: animate a wrapper. */}
            <g className="film-word" style={vars({ "--at": "1.75s" })}>
              <path transform={WORDMARK.transform} d={WORDMARK.d} fill="#fffaf0" />
            </g>
          </g>
          </g>

          <SceneOrder dish={dish} />
        </svg>
        {FILM_VIDEO && (
          <video
            className="absolute inset-0 size-full object-cover motion-reduce:hidden"
            src={FILM_VIDEO}
            autoPlay
            muted
            loop
            playsInline
            aria-hidden
          />
        )}
      </div>
    </FilmViewport>
  );
}
