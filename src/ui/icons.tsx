const PATHS = {
  crops: 'M12 21V9M12 13c-4 0-6-2-6-6 4 0 6 2 6 6zM12 10c0-4 2-6 6-6 0 4-2 6-6 6zM12 18c3.500 0 5-1.500 5-4.500-3.500 0-5 1.500-5 4.500z', soil: 'M3 7h18M3 7c3 3 6-1 9 1s6-1 9 0M3 13c3 2 6-1 9 1s6-1 9 0M3 20h18M7 17.500h.1M12 17.800h.1M17 17.300h.1',
  risk: 'M12 4 21 19H3zM12 10v4.500M12 16.800v.1', life: 'M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19l7-7', geology: 'M3 17l5-3 5 2 8-4M3 12l5-3 5 2 8-4M3 21h18V7', terrain: 'M3 19 10 6l4.500 7.500L17 10l4 9z', satellite: 'M9 9l6 6M7.500 7.500 4 11l3 3 3.500-3.500M13.500 13.500 10 17l3 3 3.500-3.500M14 10l2.500-2.500M17 4a4 4 0 0 1 3.500 3.500',
  port: 'M12 7.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 7.500V20M8.500 11h7M4.500 13.500c0 4 3.500 6.500 7.500 6.500s7.500-2.500 7.500-6.500',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5', close: 'M6 6l12 12M18 6 6 18',
 
  star: 'M12 4l2.4 5.1 5.6.7-4.1 3.8 1.1 5.5L12 16.4l-5 2.7 1.1-5.5L4 9.800l5.600-.700z', share: 'M9.500 14.500l5-5M8 11l-2 2a3.500 3.500 0 0 0 5 5l2-2M16 13l2-2a3.500 3.500 0 0 0-5-5l-2 2',
 
 
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  locate: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 2v4M12 18v4M2 12h4M18 12h4', tune: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400', moon: 'M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', peak: 'M3 19 10 6l4.500 7.500L17 10l4 9z',
}
export type IconName = keyof typeof PATHS
export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[name]} /></svg>
)
