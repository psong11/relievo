const PATHS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5', close: 'M6 6l12 12M18 6 6 18', back: 'M14 5l-7 7 7 7',
  route: 'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 18h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7',
  star: 'M12 4l2.4 5.1 5.6.7-4.1 3.8 1.1 5.5L12 16.4l-5 2.7 1.1-5.5L4 9.800l5.600-.700z', share: 'M9.500 14.500l5-5M8 11l-2 2a3.500 3.500 0 0 0 5 5l2-2M16 13l2-2a3.500 3.500 0 0 0-5-5l-2 2',
  car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2M17 16v2', bike: 'M6 18a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM18 18a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM6 14.500 9.500 8h6L18 14.500M9.500 8l3 6.500M14 5h2',
  foot: 'M13 5.500a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM9 21l2.500-6L9.500 12l1-4.500L14 9l3 2M11.500 15l3 2 .5 4M10.500 7.500 7 10v3',
  swap: 'M8 4v15M8 19l-3-3M8 19l3-3M16 20V5M16 5l-3 3M16 5l3 3', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  locate: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 2v4M12 18v4M2 12h4M18 12h4', tune: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400', moon: 'M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', peak: 'M3 19 10 6l4.500 7.500L17 10l4 9z',
}
export type IconName = keyof typeof PATHS
export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[name]} /></svg>
)
const ANGLE: Record<string, number> = { straight: 0, 'slight right': 40, right: 90, 'sharp right': 135, uturn: 180, 'sharp left': 225, left: 270, 'slight left': 320 }
export const Turn = ({ turn }: { turn: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {turn === 'arrive' ? <path d="M6 21V4h11l-2.500 4L17 12H6" /> : <path d="M12 20V5M6.500 10.500 12 5l5.500 5.500" transform={`rotate(${ANGLE[turn] ?? 0} 12 12)`} />}
  </svg>
)
