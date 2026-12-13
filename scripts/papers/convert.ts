// Converts a paper's LaTeX source to the HTML body shown on its page.
//
//   bun scripts/papers/convert.ts <slug> <dir containing paper.tex>
//
// Writes src/lib/server/papers/content/<slug>.html. Maths stays as TeX in
// <span class="math ..."> and is rendered with KaTeX when the site is built.
// Needs pandoc (3.x) on PATH.
import katex from 'katex';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [slug, dir] = process.argv.slice(2);
if (!slug || !dir) {
	console.error('usage: bun scripts/papers/convert.ts <slug> <source dir>');
	process.exit(1);
}

const here = import.meta.dir;
const outDir = join(here, '../../src/lib/server/papers/content');
let tex = await Bun.file(join(dir, 'paper.tex')).text();

// Theorem-like environments: one shared counter, numbered within sections.
const numbered = [...tex.matchAll(/\\newtheorem\{(\w+)\}/g)].map((m) => m[1]);
const unnumbered = [...tex.matchAll(/\\newtheorem\*\{(\w+)\}/g)].map((m) => m[1]);

// Comments, keeping escaped percent signs.
tex = tex.replace(/(^|[^\\])%.*$/gm, '$1');

// Pandoc cannot parse \qedhere inside display maths, and the proof's end mark is added anyway.
tex = tex.replace(/\\qedhere/g, '');

// KaTeX has no multline; a multline is one expression broken over lines, which gathered shows.
tex = tex.replace(
	/\\begin\{multline\*\}([\s\S]*?)\\end\{multline\*\}/g,
	(_, body) => `\\[\\begin{gathered}${body}\\end{gathered}\\]`
);

// Number equations in document order, as LaTeX would, with a \tag KaTeX can show.
let equation = 0;
tex = tex.replace(/\\begin\{(equation|multline)\}([\s\S]*?)\\end\{\1\}/g, (_, env, body) => {
	const inner = env === 'multline' ? `\\begin{gathered}${body}\\end{gathered}` : body;
	// An equation with its own \tag doesn't use up a number.
	if (/\\tag\{/.test(body)) return `\\begin{equation}${inner}\\end{equation}`;
	equation++;
	return `\\begin{equation}${inner}\\tag{${equation}}\\end{equation}`;
});

// Labels pandoc loses: tables and figures (numbered here in document order) and list items.
const labels: Record<string, string> = {};
for (const env of ['table', 'figure']) {
	let n = 0;
	for (const m of tex.matchAll(
		new RegExp(`\\\\begin\\{${env}\\}([\\s\\S]*?)\\\\end\\{${env}\\}`, 'g')
	)) {
		n++;
		for (const l of m[1].matchAll(/\\label\{([^}]+)\}/g)) labels[l[1]] = String(n);
	}
}

// Enumerate labels from enumitem's label=..., or LaTeX's defaults by depth. Each item gets
// \label{itemlabel:...}, which the filter shows; a \label right after \item refers to it.
// (Pandoc drops unknown commands but keeps \label as an anchor, so markers are labels.)
const roman = (n: number) =>
	[
		[10, 'x'],
		[9, 'ix'],
		[5, 'v'],
		[4, 'iv'],
		[1, 'i']
	].reduce((s, [v, r]) => {
		let out = s;
		while (n >= (v as number)) {
			out += r;
			n -= v as number;
		}
		return out;
	}, '');
const formatLabel = (format: string, n: number) =>
	format
		.replace(/\\text(?:bf|it|rm|sc|normal|up)\s*\{([^}]*)\}/g, '$1')
		.replace(/\\arabic\*/g, String(n))
		.replace(/\\alph\*/g, String.fromCharCode(96 + n))
		.replace(/\\Alph\*/g, String.fromCharCode(64 + n))
		.replace(/\\roman\*/g, roman(n))
		.replace(/\\Roman\*/g, roman(n).toUpperCase())
		.replace(/\$\^\*\$/g, '*')
		.replace(/[{}]/g, '');
const defaults = ['\\arabic*.', '(\\alph*)', '\\roman*.', '\\Alph*.'];
type ListContext = { enumerate: boolean; format: string; ref: string; count: number };
const stack: ListContext[] = [];
tex = tex.replace(
	/\\begin\{(enumerate|itemize|description)\}(\[[^\]]*\])?|\\end\{(enumerate|itemize|description)\}|\\item\b(\s*\\label\{([^}]+)\})?/g,
	(match, beginEnv, options, endEnv, labelPart, label) => {
		if (beginEnv) {
			const depth = stack.filter((c) => c.enumerate).length;
			const custom = options?.match(/label=([^,\]]+(?:\{[^}]*\})?[^,\]]*)/)?.[1];
			const format = custom ?? defaults[Math.min(depth, 3)];
			stack.push({ enumerate: beginEnv === 'enumerate', format, ref: '', count: 0 });
			return `\\begin{${beginEnv}}`;
		}
		if (endEnv) {
			stack.pop();
			return match;
		}
		const list = stack.at(-1);
		if (!list?.enumerate) return match;
		list.count++;
		const shown = formatLabel(list.format, list.count);
		// LaTeX's \ref drops the trailing dot of the default "1." style.
		const ref = shown.replace(/\.$/, '');
		if (label) labels[label] = ref;
		return `\\item \\label{itemlabel:${shown}}${labelPart ?? ''}`;
	}
);

// \part in an article doesn't affect section numbers, but pandoc would push every section down a
// level for it, so it becomes an unnumbered "Part I. Title" heading.
let part = 0;
tex = tex.replace(/\\part\{([^}]*)\}/g, (_, title) => {
	part++;
	return `\\begin{partheading}Part ${roman(part).toUpperCase()}. ${title}\\end{partheading}`;
});

// KaTeX lacks mathtools' psmallmatrix; this is its definition.
tex = tex
	.replace(/\\begin\{psmallmatrix\}/g, '\\left(\\begin{smallmatrix}')
	.replace(/\\end\{psmallmatrix\}/g, '\\end{smallmatrix}\\right)');

// Appendix sections are lettered; pandoc ignores \appendix, so leave a marker for the filter.
tex = tex.replace(/\\appendix\b/, '\\begin{appendixstart}x\\end{appendixstart}');

// Pandoc drops the text of \bibitem, so turn the bibliography into a plain numbered list.
tex = tex
	.replace(
		/\\begin\{thebibliography\}\{[^}]*\}/,
		'\\section*{References}\\begin{references}\\begin{enumerate}'
	)
	.replace(/\\end\{thebibliography\}/, '\\end{enumerate}\\end{references}')
	.replace(/\\bibitem\{([^}]+)\}/g, '\\item \\label{bibkey:$1} ');

// TikZ pictures are drawn by hand as SVG in scripts/papers/figures/<slug>-<n>.svg.
let figure = 0;
tex = tex.replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, () => {
	figure++;
	return `\\label{figsvg:${slug}-${figure}}`;
});

const labelsFile = join(tmpdir(), `paper-labels-${slug}.json`);
await Bun.write(labelsFile, JSON.stringify(labels));

const pandoc = Bun.spawn(
	[
		'pandoc',
		'-f',
		'latex',
		'-t',
		'html5',
		'--katex',
		'--wrap=none',
		'--section-divs',
		'--shift-heading-level-by=1',
		'-M',
		`numbered_envs=${numbered.join(',')}`,
		'-M',
		`unnumbered_envs=${unnumbered.join(',')}`,
		'--lua-filter',
		join(here, 'filter.lua')
	],
	{
		cwd: dir,
		stdin: new TextEncoder().encode(tex),
		stdout: 'pipe',
		stderr: 'pipe',
		env: { ...process.env, PAPER_FIGURES: join(here, 'figures'), PAPER_LABELS: labelsFile }
	}
);
const [html, log, code] = await Promise.all([
	new Response(pandoc.stdout).text(),
	new Response(pandoc.stderr).text(),
	pandoc.exited
]);
const messages = log
	.split('\n')
	.filter((line) => line.trim() && !line.includes('Could not convert TeX math'));
if (code !== 0) {
	console.error(log);
	process.exit(code);
}

// Every formula must render, or the build would show raw TeX.
const unescape = (s: string) =>
	s
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&');
let formulas = 0;
const failures: string[] = [];
for (const m of html.matchAll(/<span class="math (inline|display)">([\s\S]*?)<\/span>/g)) {
	formulas++;
	try {
		katex.renderToString(unescape(m[2]), { displayMode: m[1] === 'display', throwOnError: true });
	} catch (e) {
		failures.push(
			`${(e as Error).message.split('\n')[0]}\n    in: ${unescape(m[2]).slice(0, 160)}`
		);
	}
}

mkdirSync(outDir, { recursive: true });
await Bun.write(join(outDir, `${slug}.html`), html);

console.log(
	`${slug}: ${(html.length / 1024).toFixed(0)} KB, ${formulas} formulas, ${equation} numbered equations, ${figure} figures`
);
for (const line of messages) console.log(`  pandoc: ${line}`);
for (const failure of failures) console.log(`  katex: ${failure}`);
if (failures.length) process.exitCode = 1;
