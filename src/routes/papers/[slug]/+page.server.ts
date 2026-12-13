import { error } from '@sveltejs/kit';
import { getPaper, papers } from '$lib/server/papers';
import type { EntryGenerator } from './$types';

export const prerender = true;
// A paper page is a static document: no JavaScript, and its long HTML isn't sent a second time
// as hydration data.
export const csr = false;

export const entries: EntryGenerator = () => papers.map(({ slug }) => ({ slug }));

export const load = ({ params }) => {
	const paper = getPaper(params.slug);
	if (!paper) error(404, 'Paper not found');
	return { paper };
};
