import { PROP_IDS, type PropId } from '../../shared/prop-ids.ts';
import { toModel, type PropSpec } from './kit.ts';
import * as life from './animals.ts';
import * as site from './construction.ts';
import { FOOD_TRUCKS } from './food-trucks.ts';
import { hotdog_cart } from './hotdog-cart.ts';
import * as bins from './bins.ts';
import * as furn from './furniture.ts';
import * as play from './play.ts';
import * as roof from './rooftop.ts';
import * as bikes from './station.ts';
import * as street from './street.ts';
import * as deck from './terrace.ts';
import * as transit from './transit.ts';
import * as tubs from './tubs.ts';
import type { PropModel } from './types.ts';
import * as vend from './vendors.ts';
import * as lake from './waterfront.ts';

export type { PropLight, PropModel } from './types.ts';
export { HOARDING_LENGTH, SCAFFOLD_BAY } from './construction.ts';

const specs: Record<PropId, PropSpec> = {
  lamp_cobra: street.lamp_cobra, lamp_globe: street.lamp_globe, park_lamp: street.park_lamp, signal_mast: street.signal_mast, signal_short: street.signal_short, signal_pole: street.signal_pole, signal_ped: street.signal_ped, street_sign_pole: street.street_sign_pole, traffic_post: street.traffic_post, stop_pole: street.stop_pole,
  hydrant: furn.hydrant, bin: bins.bin, bin_steel: bins.bin_steel, bin_pedal: bins.bin_pedal, bin_park: bins.bin_park, bench: furn.bench, quay_bench: lake.quay_bench, stone_bench: lake.stone_bench, bike_ring: furn.bike_ring, bike_parked: furn.bike_parked, news_box: furn.news_box, mailbox: furn.mailbox, parking_meter: furn.parking_meter,
  utility_box: furn.utility_box, manhole: furn.manhole, bollard: furn.bollard, planter: tubs.planter, info_kiosk: furn.info_kiosk, flagpole: furn.flagpole,
  transit_shelter: transit.transit_shelter, subway_entrance: transit.subway_entrance, subway_pole: transit.subway_pole,
  hotdog_cart, food_truck: FOOD_TRUCKS.truck_poutine, ...FOOD_TRUCKS, patio_set: vend.patio_set, patio_umbrella: vend.patio_umbrella, sandwich_board: vend.sandwich_board,
  cone: site.cone, barrier: site.barrier, hoarding: site.hoarding, scaffold: site.scaffold, tower_crane: site.tower_crane,
  muskoka_chair: lake.muskoka_chair, umbrella_yellow: lake.umbrella_yellow, umbrella_pink: lake.umbrella_pink, picnic_table: lake.picnic_table, play_tower: play.play_tower, play_swings: play.play_swings, ball_hoop: play.ball_hoop, bollard_dock: lake.bollard_dock, lifebuoy: lake.lifebuoy,
  ac_unit: roof.ac_unit, ac_large: roof.ac_large, vent: roof.vent, cooling_tower: roof.cooling_tower, water_tank: roof.water_tank, antenna: roof.antenna, dish: roof.dish, stair_bulkhead: roof.stair_bulkhead, billboard: roof.billboard,
  bike_share: bikes.bike_share, bike_ebike: bikes.bike_ebike, bike_dock: bikes.bike_dock, bike_kiosk: bikes.bike_kiosk, bike_map: bikes.bike_map, bike_smart: bikes.bike_smart,
  roof_pool: deck.roof_pool, roof_bed: deck.roof_bed, pergola: deck.pergola, roof_crane: deck.roof_crane, roof_light: deck.roof_light, helipad: deck.helipad,
  pigeon: life.pigeon, gull: life.gull, dog: life.dog,
};

/** One model, for previews. */
export const buildProp = (id: PropId): PropModel => toModel(id, specs[id]);
/** One model for every id in src/shared/prop-ids.ts. */
export function buildProps(): Record<PropId, PropModel> {
  return Object.fromEntries(PROP_IDS.map((id) => [id, buildProp(id)])) as Record<PropId, PropModel>;
}
/** A gliding gull for birds in the air: `parts[0]` is the wing on -X, `parts[1]` the one on +X, both hinged at the shoulder. */
export const buildGullFlying = (): PropModel => toModel('gull_flying', life.gull_flying);
