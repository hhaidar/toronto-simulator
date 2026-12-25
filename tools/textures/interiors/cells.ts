/** Order and meaning of the 4×4 atlas cells (row-major): two rows of shops, one of offices, one of homes. */
export interface Cell { kind: string; room: string }
export const CELLS: Cell[] = [
  { kind: 'cafe', room: 'cafe' }, { kind: 'restaurant', room: 'restaurant' }, { kind: 'fashion', room: 'boutique' }, { kind: 'grocery', room: 'grocery' },
  { kind: 'pharmacy', room: 'pharmacy' }, { kind: 'bank', room: 'bank' }, { kind: 'electronics', room: 'electronics' }, { kind: 'bar', room: 'bar' },
  { kind: 'office_open', room: 'openplan' }, { kind: 'office_meeting', room: 'meeting' }, { kind: 'office_corner', room: 'corner' }, { kind: 'office_reception', room: 'reception' },
  { kind: 'home_living', room: 'living' }, { kind: 'home_bedroom', room: 'bedroom' }, { kind: 'home_kitchen', room: 'kitchen' }, { kind: 'home_study', room: 'study' },
];
