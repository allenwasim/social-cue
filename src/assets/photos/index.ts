import poolHallWebp from './pool-hall-1920.webp';
import poolHallJpg from './pool-hall-1920.jpg';
import catanTableWebp from './catan-table-1600.webp';
import catanTableJpg from './catan-table-1600.jpg';
import catanTableSmWebp from './catan-table-800.webp';
import poolBallsWebp from './pool-balls-1600.webp';
import poolBallsJpg from './pool-balls-1600.jpg';
import poolBallsSmWebp from './pool-balls-800.webp';
import matchNightWebp from './match-night-1600.webp';
import matchNightJpg from './match-night-1600.jpg';
import matchNightSmWebp from './match-night-800.webp';
import loungeGatheringWebp from './lounge-gathering-1600.webp';
import loungeGatheringJpg from './lounge-gathering-1600.jpg';
import loungeGatheringSmWebp from './lounge-gathering-800.webp';
import carromWindowWebp from './carrom-window-1600.webp';
import carromWindowJpg from './carrom-window-1600.jpg';
import carromWindowSmWebp from './carrom-window-800.webp';
import carromFriendsWebp from './carrom-friends-1600.webp';
import carromFriendsJpg from './carrom-friends-1600.jpg';
import carromFriendsSmWebp from './carrom-friends-800.webp';
import chessFocusWebp from './chess-focus-1600.webp';
import chessFocusJpg from './chess-focus-1600.jpg';
import chessFocusSmWebp from './chess-focus-800.webp';
import boardGameTableWebp from './board-game-table-1600.webp';
import boardGameTableJpg from './board-game-table-1600.jpg';
import boardGameTableSmWebp from './board-game-table-800.webp';
import loungeTableWebp from './lounge-table-1600.webp';
import loungeTableJpg from './lounge-table-1600.jpg';
import loungeTableSmWebp from './lounge-table-800.webp';
import snookerNightWebp from './snooker-night-1600.webp';
import snookerNightJpg from './snooker-night-1600.jpg';
import snookerNightSmWebp from './snooker-night-800.webp';

/** One processed venue photograph with WebP primary and JPEG fallback. */
export interface VenuePhoto {
  webp: string;
  jpg: string;
  /** 800px WebP variant for small layouts; absent on the hero. */
  smallWebp?: string;
  /** Intrinsic pixel width of the small variant. */
  smallWidth?: number;
  width: number;
  height: number;
  alt: string;
}

export const PHOTOS = {
  poolHall: {
    webp: poolHallWebp,
    jpg: poolHallJpg,
    width: 1920,
    height: 1440,
    alt: 'The snooker hall at The Social Cue: three full-size tables under pendant lamps, framed art on the walls',
  },
  catanTable: {
    webp: catanTableWebp,
    jpg: catanTableJpg,
    smallWebp: catanTableSmWebp,
    smallWidth: 600,
    width: 1200,
    height: 1600,
    alt: 'Friends playing Catan on a wooden table, seen from above mid-game',
  },
  poolBalls: {
    webp: poolBallsWebp,
    jpg: poolBallsJpg,
    smallWebp: poolBallsSmWebp,
    smallWidth: 600,
    width: 1200,
    height: 1600,
    alt: 'Pool balls racked on green felt, ready to break',
  },
  matchNight: {
    webp: matchNightWebp,
    jpg: matchNightJpg,
    smallWebp: matchNightSmWebp,
    smallWidth: 600,
    width: 1200,
    height: 1600,
    alt: 'Guests watching a football match on the big screen beside the snack counter',
  },
  loungeGathering: {
    webp: loungeGatheringWebp,
    jpg: loungeGatheringJpg,
    smallWebp: loungeGatheringSmWebp,
    smallWidth: 600,
    width: 1200,
    height: 1600,
    alt: 'A group of friends around the long lounge table under terracotta pendant lamps',
  },
  carromWindow: {
    webp: carromWindowWebp,
    jpg: carromWindowJpg,
    smallWebp: carromWindowSmWebp,
    smallWidth: 600,
    width: 1200,
    height: 1600,
    alt: 'A carrom board by the window at night with the street lights outside',
  },
  carromFriends: {
    webp: carromFriendsWebp,
    jpg: carromFriendsJpg,
    smallWebp: carromFriendsSmWebp,
    smallWidth: 600,
    width: 1200,
    height: 1600,
    alt: 'Four friends leaning over a carrom board mid-strike',
  },
  chessFocus: {
    webp: chessFocusWebp,
    jpg: chessFocusJpg,
    smallWebp: chessFocusSmWebp,
    smallWidth: 600,
    width: 1200,
    height: 1600,
    alt: 'A player studying the chess board, framed playing-card art behind him',
  },
  boardGameTable: {
    webp: boardGameTableWebp,
    jpg: boardGameTableJpg,
    smallWebp: boardGameTableSmWebp,
    smallWidth: 600,
    width: 1200,
    height: 1600,
    alt: 'A guest setting up a board game at a wooden table in the lounge',
  },
  loungeTable: {
    webp: loungeTableWebp,
    jpg: loungeTableJpg,
    smallWebp: loungeTableSmWebp,
    smallWidth: 600,
    width: 1200,
    height: 1600,
    alt: 'Friends gathered around the lounge table for a game night',
  },
  snookerNight: {
    webp: snookerNightWebp,
    jpg: snookerNightJpg,
    smallWebp: snookerNightSmWebp,
    smallWidth: 800,
    width: 1600,
    height: 1200,
    alt: 'A snooker game in progress while a match plays on the TV above',
  },
} as const satisfies Record<string, VenuePhoto>;

export type PhotoKey = keyof typeof PHOTOS;
