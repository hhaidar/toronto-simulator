/**
 * What lies level down in Riverdale Park East, on the map of the Don Valley: the outdoor pool, two sheets of ice and seven tennis courts. Outlines after OpenStreetMap (© contributors, ODbL).
 * tools/valley/ledges.ts grades the land for them, tools/valley/courts.ts sets their nets and fences, src/models/landmarks/riverdale-park.ts draws them.
 */
import { riseAt } from './rise.ts';

/** Level ground: its outline, and the height of the land at one place of it, metres above the street. */
export interface Level { ring: readonly number[]; x: number; z: number; y: number }
/** Heights count from the streets above, and those fall to the south: in these numbers level ground climbs against them. */
export const levelAt = (l: Level, x: number, z: number): number => l.y + riseAt(l.x, l.z) - riseAt(x, z);

/** The deck around the pool; its northern edge lies below the change house. */
const DECK = [-1642.2, 2168.8, -1655.4, 2172.6, -1653.9, 2178.4, -1652.8, 2181.6, -1661.4, 2184, -1662, 2182.2, -1665.6, 2183.2, -1667.5, 2176.3, -1679.6, 2179.4, -1679.2, 2181.4, -1676.3, 2180.5, -1674.4, 2187.1, -1675, 2188.6, -1668, 2212, -1666.2, 2218.1, -1668.2, 2221, -1665.6, 2224.3, -1665.3, 2222.9, -1653.1, 2243.9, -1639.1, 2237.8, -1637.2, 2241.2, -1629.4, 2236.2, -1627.6, 2238.6, -1623.4, 2237.3, -1626, 2228.1, -1641.9, 2171.5];
/** The water: shallow in the north, 25 metres with lanes in the south. */
export const BASIN = [-1646.1, 2181.9, -1658.7, 2188.1, -1665.7, 2188.5, -1667.9, 2194, -1662.9, 2195.9, -1664.6, 2200.2, -1664.5, 2207.4, -1658.2, 2207.3, -1655.5, 2206.4, -1647.8, 2206.7, -1647.5, 2207.7, -1659.8, 2211, -1652.9, 2236.3, -1636.8, 2232, -1644.3, 2204.2, -1644.1, 2201.6, -1645.2, 2198.8, -1652.5, 2200.9, -1653.3, 2200, -1653.8, 2198.4, -1642.2, 2195];
/** The ground of the lanes: two corners of the southern end, then two of the northern one. */
export const LANES = [-1636.8, 2232, -1652.9, 2236.3, -1659.8, 2211, -1643.4, 2206.8] as const;
/** The sheet for hockey, and the winding one for everybody. */
const RINK = [-1607.5, 2156, -1596.3, 2148.2, -1593.1, 2148.3, -1589.9, 2150.2, -1564.3, 2186.9, -1563.3, 2190.9, -1564.9, 2194.7, -1576, 2202.6, -1580.1, 2202.8, -1583.4, 2201, -1590.9, 2190, -1593.8, 2185.8, -1603.6, 2171.6, -1609.2, 2163.4, -1609.8, 2159.4];
const TRAIL = [-1615.5, 2165.8, -1611.4, 2171.8, -1610.1, 2174.6, -1607.9, 2179.2, -1604.4, 2183, -1601.4, 2188.2, -1602.1, 2191.8, -1604.3, 2194.4, -1611, 2196.8, -1615.2, 2196.2, -1618.4, 2193, -1620.2, 2186.1, -1624.4, 2170.4, -1623.3, 2167.8, -1621.2, 2166.1, -1618.3, 2165.1];
const TENNIS = [-1550.5, 2201.7, -1542.7, 2237.6, -1534.5, 2274.2, -1577.3, 2283.6, -1584.6, 2251.2, -1585.5, 2246.8, -1593.5, 2248.5, -1599.8, 2249.9, -1603.8, 2231.2, -1607.6, 2214];
/** Four corners each: along one end, then up the side. */
export const COURTS: readonly (readonly number[])[] = [
  [-1552, 2208.9, -1563.1, 2211.3, -1557.9, 2234.5, -1546.9, 2232], [-1565.4, 2211.7, -1576.4, 2214.1, -1571.3, 2237.2, -1560.2, 2234.8], [-1578.9, 2214.6, -1589.9, 2217, -1584.8, 2240.1, -1573.7, 2237.7], [-1592.4, 2217.8, -1603.5, 2220.2, -1598.3, 2243.4, -1587.3, 2240.9],
  [-1570.4, 2250.5, -1581.5, 2252.9, -1576.3, 2276, -1565.3, 2273.6], [-1557.3, 2247.7, -1568.4, 2250.1, -1563.2, 2273.2, -1552.1, 2270.8], [-1544.2, 2244.7, -1555.2, 2247.2, -1550.1, 2270.3, -1539, 2267.9]];

const ICE = { x: -1600, z: 2178, y: -7.38 };
export const PARK = { deck: { ring: DECK, x: -1655, z: 2200, y: -6.95 }, rink: { ring: RINK, ...ICE }, trail: { ring: TRAIL, ...ICE }, tennis: { ring: TENNIS, x: -1570, z: 2245, y: -5.05 } } as const satisfies Record<string, Level>;
export const LEVELS: readonly Level[] = Object.values(PARK);
/** Chain-link: how high, and along which line. At the gates a leaf's width stays open. */
export const FENCED: readonly (readonly [height: number, line: readonly number[]])[] = [
  [1.8, [-1680.4, 2177.6, -1679.2, 2181.4, -1670, 2212.6, -1668, 2212, -1666.2, 2218.1, -1668.2, 2221, -1662.4, 2244.2, -1664.4, 2245.9, -1662.1, 2254.4, -1660.3, 2252.6, -1651.8, 2254.8, -1639.8, 2244.5, -1631.9, 2246, -1622.7, 2240, -1623.4, 2237.3, -1626, 2228.1, -1641.9, 2171.5, -1642.5, 2169.4, -1643.1, 2167.5]],
  [3, [-1607.6, 2214, -1550.5, 2201.7, -1542.7, 2237.6, -1576.2, 2244.8, -1585.5, 2246.8, -1593.5, 2248.5, -1599.8, 2249.9, -1603.3, 2233.8, -1603.5, 2232.7, -1603.8, 2231.2, -1607.6, 2214]], [3, [-1585.5, 2246.8, -1584.6, 2251.2, -1577.3, 2283.6, -1534.5, 2274.2, -1542.7, 2237.6]]];
export const GATES = [-1642.5, 2169.4, -1603.5, 2232.7, -1576.2, 2244.8] as const, GATE = 0.7;
