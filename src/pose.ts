/// How a Xomu stands in a picture (the Studio): the whole body turned or tilted, same beast.
/// 'stand' is the usual three-quarter view every other screen shows.
export const POSES = ['stand', 'front', 'side', 'leap', 'charge', 'proud'] as const;
export type PoseId = (typeof POSES)[number];
export const POSE_NAME: Record<PoseId, string> = { stand: 'Stand', front: 'Facing you', side: 'Side on', leap: 'Leap', charge: 'Charge', proud: 'Proud' };
export const isPose = (v: unknown): v is PoseId => typeof v === 'string' && (POSES as readonly string[]).includes(v);
