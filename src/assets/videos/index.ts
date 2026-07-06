import privateLoungeMp4 from './private-lounge-720.mp4';
import privateLoungePoster from './private-lounge-poster.webp';
import poolHallMp4 from './pool-hall-720.mp4';
import poolHallPoster from './pool-hall-poster.webp';

/** A short muted ambience clip with its poster frame. */
export interface VenueClip {
  mp4: string;
  poster: string;
  width: number;
  height: number;
  alt: string;
}

export const CLIPS = {
  privateLounge: {
    mp4: privateLoungeMp4,
    poster: privateLoungePoster,
    width: 720,
    height: 540,
    alt: 'A football match projected on the big screen in the private lounge, friends watching from the couch',
  },
  poolHall: {
    mp4: poolHallMp4,
    poster: poolHallPoster,
    width: 720,
    height: 540,
    alt: 'Games in progress across the pool tables under the pendant lamps',
  },
} as const satisfies Record<string, VenueClip>;
