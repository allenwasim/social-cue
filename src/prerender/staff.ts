import { buildStaffHead } from './head';
import { injectIntoShell } from './shell';

/**
 * The staff panel's page shell: the built index.html with the staff head and
 * an empty #root. The app itself is the same; the difference is what link
 * previews and search engines read.
 */
export function renderStaffPage(template: string): string {
  return injectIntoShell(template, { head: buildStaffHead(), body: '' });
}
