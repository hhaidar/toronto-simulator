import { TRUCK_IDS } from './food-trucks.ts';

/** Names shared by the streets data (placement), the props models (geometry) and the runtime. */
export const PROP_IDS = [
  // street
  'lamp_cobra', 'lamp_globe', 'signal_mast', 'signal_ped', 'street_sign_pole', 'traffic_post', 'hydrant', 'bin', 'bench', 'bike_ring',
  'bike_parked', 'news_box', 'mailbox', 'transit_shelter', 'stop_pole', 'subway_entrance', 'subway_pole', 'hotdog_cart', 'food_truck',
  'planter', 'bollard', 'parking_meter', 'bike_share', 'utility_box', 'manhole', 'patio_set', 'patio_umbrella',
  'sandwich_board', 'cone', 'barrier', 'hoarding', 'scaffold', 'flagpole', 'info_kiosk',
  // waterfront & parks
  'muskoka_chair', 'umbrella_yellow', 'umbrella_pink', 'picnic_table', 'bollard_dock', 'lifebuoy', 'park_lamp', 'play_tower', 'play_swings', 'ball_hoop',
  // rooftops & sky
  'ac_unit', 'ac_large', 'vent', 'cooling_tower', 'water_tank', 'antenna', 'dish', 'stair_bulkhead', 'tower_crane', 'billboard',
  'roof_pool', 'roof_bed', 'pergola', 'roof_crane', 'roof_light', 'helipad',
  // small life
  'pigeon', 'gull', 'dog',
  // signals beside the streetcars, see `signals` in city-types.ts
  'signal_short', 'signal_pole',
  // bike share stations: docks without a bike and with an electric one, the ends of the row
  'bike_dock', 'bike_ebike', 'bike_kiosk', 'bike_map', 'bike_smart',
  // the food trucks themselves; `food_truck` in the data is a place for one of them, see food-trucks.ts
  ...TRUCK_IDS,
  // the other bins of the City beside `bin`, see bin-looks.ts
  'bin_steel', 'bin_pedal', 'bin_park',
  // the long bench of Queens Quay West: `bench` in the data with a look of 1
  'quay_bench',
  // a block of stone without a back: `bench` with a look of 2
  'stone_bench',
] as const;
export type PropId = (typeof PROP_IDS)[number];
