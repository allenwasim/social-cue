/**
 * The SSR build's entry point: everything scripts/prerender.ts needs to write
 * the build-time pages into dist.
 */
export { renderHomePage } from './home';
export { renderStaffPage } from './staff';
export { findUnstyledClasses } from './shell';
