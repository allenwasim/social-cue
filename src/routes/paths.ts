/**
 * The staff floor. It has its own path, not `/`, because on socialcue.in `/`
 * belongs to the website (Hosting redirects it to /home), so reloading the
 * floor at `/` there, as the installed app does, would land on the website.
 * The admin site still opens the floor at `/`, which forwards here.
 */
export const FLOOR_PATH = '/floor';
