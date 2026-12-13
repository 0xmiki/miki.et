import { papers } from '$lib/server/papers';

export const prerender = true;

// Only what the cards show.
export const load = () => ({
	papers: papers.map(({ slug, title, titleHtml, date, draft, pages, summary, image }) => ({
		slug,
		title,
		titleHtml,
		date,
		draft,
		pages,
		summary,
		image
	}))
});
