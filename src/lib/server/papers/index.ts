// Server-only: KaTeX, the abstracts and the paper sources never reach the browser, only rendered HTML.
import katex from 'katex';

const FILES = 'https://papers.miki.et';

type Entry = {
	slug: string;
	/** LaTeX, as in the paper's \title (line breaks removed) */
	title: string;
	/** YYYY-MM-DD of the submission bundle; used for ordering, shown as month and year */
	date: string;
	draft?: boolean;
	/** One short plain-text sentence (about 90 characters) for the card and the meta description */
	summary: string;
	pages: number;
	/** Public-domain artwork shown as the paper's picture, from Wikimedia Commons */
	art: Art;
};

export type Art = {
	title: string;
	artist: string;
	year: string;
	/** The file's page on Wikimedia Commons */
	source: string;
};

// Shown in this order (most interesting first, not by date). pages: page count of the PDF on papers.miki.et.
const entries: Entry[] = [
	{
		slug: 'sequence-reconstruction-counterexample',
		title:
			'The Wang--Fang--Li--Fu conjecture on sequence reconstruction from three-apart deletion balls is false',
		date: '2026-12-13',
		draft: true,
		summary:
			'Word pairs that share more t-deletions than the conjectured maximum, for every t ≥ 5.',
		pages: 9,
		art: {
			title: 'The Tower of Babel',
			artist: 'Pieter Bruegel the Elder',
			year: '1563',
			source:
				'https://commons.wikimedia.org/wiki/File:Pieter_Bruegel_the_Elder_-_The_Tower_of_Babel_(Vienna)_-_Google_Art_Project_-_edited.jpg'
		}
	},
	{
		slug: 'distance-k-games',
		title:
			'Distance-$k$ games of Karde\\c{s} and Rossman: expansion settles the high-girth conjecture, and a third round helps only nonlinear protocols',
		date: '2026-12-10',
		summary:
			'Expanders settle the high-girth conjecture; a third round helps only nonlinear protocols.',
		pages: 26,
		art: {
			title: 'The Card Players',
			artist: 'Paul Cézanne',
			year: '1892–96',
			source:
				'https://commons.wikimedia.org/wiki/File:Paul_C%C3%A9zanne,_1892-95,_Les_joueurs_de_carte_(The_Card_Players),_60_x_73_cm,_oil_on_canvas,_Courtauld_Institute_of_Art,_London.jpg'
		}
	},
	{
		slug: 'alpha-permanent-zeros',
		title:
			'The determinant is a zero attractor: zeros of random $\\alpha$-permanents in the cycle weight',
		date: '2026-12-12',
		summary:
			'Zeros of random α-permanents gather at the determinant point, not the permanent point.',
		pages: 15,
		art: {
			title: 'Starry Night Over the Rhône',
			artist: 'Vincent van Gogh',
			year: '1888',
			source:
				'https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg'
		}
	},
	{
		slug: 'pinwheel-free-days',
		title: 'Forced free days in pinwheel scheduling above density $5/6$',
		date: '2026-12-10',
		summary: 'Pinwheel instances that push free days ever further apart, below density 0.8685.',
		pages: 8,
		art: {
			title: 'The Harvesters',
			artist: 'Pieter Bruegel the Elder',
			year: '1565',
			source:
				'https://commons.wikimedia.org/wiki/File:Pieter_Bruegel_the_Elder-_The_Harvesters_-_Google_Art_Project.jpg'
		}
	},
	{
		slug: 'random-subset-sum-proof-complexity',
		title: 'The proof complexity of random subset sum',
		date: '2026-12-10',
		summary: 'How hard it is to prove that a random subset-sum instance has no solution.',
		pages: 154,
		art: {
			title: 'Portrait of Luca Pacioli and an unknown young man',
			artist: "Jacopo de' Barbari (attributed)",
			year: 'c. 1495',
			source:
				"https://commons.wikimedia.org/wiki/File:Jacopo_de'_Barbari_(attributed_to)_Portrait_of_Luca_Pacioli_(1445_1517)_with_a_student_(Guidobaldo_da_Montefeltro)_(2).jpg"
		}
	}
];

// Macros from the papers' preambles (none conflict between papers).
const macros: Record<string, string> = {
	'\\E': '\\mathbb{E}',
	'\\R': '\\mathbb{R}',
	'\\C': '\\mathbb{C}',
	'\\Q': '\\mathbb{Q}',
	'\\Z': '\\mathbb{Z}',
	'\\N': '\\mathbb{N}',
	'\\F': '\\mathbb{F}',
	'\\per': '\\operatorname{per}',
	'\\cyc': '\\operatorname{cyc}',
	'\\wt': '\\operatorname{wt}',
	'\\supp': '\\operatorname{supp}',
	'\\poly': '\\mathrm{poly}',
	'\\eps': '\\varepsilon',
	'\\Dn': 'D',
	'\\Gp': '\\mathrm{G}',
	'\\fl': '\\lfloor #1\\rfloor',
	'\\Dt': '\\mathcal{D}'
};

function escapeHtml(s: string) {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** The handful of text-mode LaTeX constructs the abstracts and titles use. */
function textToHtml(s: string) {
	return escapeHtml(s)
		.replace(/\\c\{s\}/g, 'ş')
		.replace(/\\'a/g, 'á')
		.replace(/\\'\{a\}/g, 'á')
		.replace(/\\#/g, '#')
		.replace(/\\%/g, '%')
		.replace(/---/g, '—')
		.replace(/--/g, '–')
		.replace(/``/g, '“')
		.replace(/''/g, '”')
		.replace(/'/g, '’')
		.replace(/~/g, '&nbsp;')
		.replace(/\\emph\{([^{}]*)\}/g, '<em>$1</em>')
		.replace(/\s+/g, ' ');
}

/** Turns LaTeX text with $…$ and \[…\] maths into HTML paragraphs. */
export function texToHtml(tex: string, { block = true } = {}) {
	const render = (src: string) => {
		let html = '';
		const re = /\\\[([\s\S]*?)\\\]|\$([^$]+)\$/g;
		let last = 0;
		for (let m = re.exec(src); m; m = re.exec(src)) {
			html += textToHtml(src.slice(last, m.index));
			const display = m[1] !== undefined;
			html += katex.renderToString((display ? m[1] : m[2]).trim(), {
				displayMode: display,
				macros: { ...macros },
				throwOnError: true,
				output: 'html'
			});
			last = re.lastIndex;
		}
		return html + textToHtml(src.slice(last));
	};
	if (!block) return render(tex).trim();
	return tex
		.split(/\n\s*\n/)
		.map((p) => p.trim())
		.filter(Boolean)
		.map((p) => {
			const html = render(p).trim();
			// A display equation on its own is not a paragraph.
			return html.startsWith('<span class="katex-display">') ? html : `<p>${html}</p>`;
		})
		.join('\n');
}

/** Plain-text title for <title> and meta tags. */
function plainTitle(tex: string) {
	return tex
		.replace(/\$\\alpha\$/g, 'α')
		.replace(/\$([^$]*)\$/g, '$1')
		.replace(/\\c\{s\}/g, 'ş')
		.replace(/--/g, '–');
}

const abstracts = import.meta.glob<string>('./abstracts/*.tex', {
	query: '?raw',
	import: 'default',
	eager: true
});

// Paper bodies converted from LaTeX by scripts/papers/convert.ts, with maths still as TeX.
const bodies = import.meta.glob<string>('./content/*.html', {
	query: '?raw',
	import: 'default',
	eager: true
});

function unescapeHtml(s: string) {
	return s
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&');
}

/** Renders the TeX in pandoc's <span class="math ..."> elements. Macros were expanded by pandoc. */
function renderBodyMath(html: string) {
	return html.replace(
		/<span class="math (inline|display)">([\s\S]*?)<\/span>/g,
		(_, kind: string, tex: string) =>
			katex.renderToString(unescapeHtml(tex), {
				displayMode: kind === 'display',
				throwOnError: true
			})
	);
}

export type TocEntry = { id: string; html: string; part: boolean };

/** Top-level sections (and parts) for the contents list. */
function tableOfContents(html: string): TocEntry[] {
	return [
		...html.matchAll(/<section id="([^"]+)" class="level2([^"]*)">\s*<h2[^>]*>([\s\S]*?)<\/h2>/g)
	].map(([, id, classes, heading]) => ({ id, html: heading, part: classes.includes('part') }));
}

export type PaperSummary = {
	slug: string;
	title: string;
	titleHtml: string;
	abstractHtml: string;
	date: string;
	draft: boolean;
	summary: string;
	pages: number;
	pdf: string;
	zip: string;
	/** Picture for the card and the paper's header, cropped to 3:2, in /static */
	image: string;
	art: Art;
};

export const papers: PaperSummary[] = entries.map((e) => ({
	slug: e.slug,
	title: plainTitle(e.title),
	titleHtml: texToHtml(e.title, { block: false }),
	abstractHtml: texToHtml(abstracts[`./abstracts/${e.slug}.tex`] ?? ''),
	date: e.date,
	draft: e.draft ?? false,
	summary: e.summary,
	pages: e.pages,
	pdf: `${FILES}/${e.slug}.pdf`,
	zip: `${FILES}/${e.slug}-source.zip`,
	image: `/papers/art/${e.slug}.jpg`,
	art: e.art
}));

export function getPaper(slug: string) {
	const paper = papers.find((p) => p.slug === slug);
	const body = bodies[`./content/${slug}.html`];
	if (!paper || body === undefined) return undefined;
	const bodyHtml = renderBodyMath(body);
	return {
		...paper,
		bodyHtml,
		toc: tableOfContents(body).map((entry) => ({ ...entry, html: renderBodyMath(entry.html) }))
	};
}
