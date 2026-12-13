<script lang="ts">
	import 'katex/dist/katex.min.css';
	import ArrowLeftIcon from 'phosphor-svelte/lib/ArrowLeftIcon';
	import DownloadSimpleIcon from 'phosphor-svelte/lib/DownloadSimpleIcon';
	import FileZipIcon from 'phosphor-svelte/lib/FileZipIcon';
	import SiteHeader from '$lib/components/site-header.svelte';
	import { formatMonth } from '$lib/format';

	let { data } = $props();
	const paper = $derived(data.paper);
</script>

<svelte:head>
	<title>{paper.title} | miki</title>
	<meta name="description" content={paper.summary} />
</svelte:head>

<SiteHeader />

<main class="paper">
	<a class="back-link" href="/papers"><ArrowLeftIcon size={16} aria-hidden="true" />All papers</a>

	<figure class="paper-banner">
		<img src={paper.image} width="1000" height="667" alt="" />
		<figcaption>
			{paper.art.artist}, <a href={paper.art.source}><cite>{paper.art.title}</cite></a> ({paper.art
				.year}). Public domain.
		</figcaption>
	</figure>

	<header class="paper-head">
		<h1 class="paper-title">{@html paper.titleHtml}</h1>
		<p class="paper-meta">
			Mikiyas Ayele · <time datetime={paper.date}>{formatMonth(paper.date)}</time> · {paper.pages}
			pages{#if paper.draft}&nbsp;· Draft{/if}
		</p>
		<div class="paper-actions">
			<a class="button" href={paper.pdf} download
				><DownloadSimpleIcon size={18} aria-hidden="true" />Download PDF</a
			>
			<a class="button button-quiet" href={paper.zip} download
				><FileZipIcon size={18} aria-hidden="true" />Source and code (.zip)</a
			>
		</div>
	</header>

	<section class="abstract" aria-labelledby="abstract-heading">
		<h2 id="abstract-heading">Abstract</h2>
		{@html paper.abstractHtml}
	</section>

	{#if paper.toc.length > 3}
		<details class="toc">
			<summary>Contents</summary>
			<ol>
				{#each paper.toc as entry (entry.id)}
					<li class:part={entry.part}><a href="#{entry.id}">{@html entry.html}</a></li>
				{/each}
			</ol>
		</details>
	{/if}

	<div class="paper-body">
		{@html paper.bodyHtml}
	</div>

	<footer class="paper-end">
		<a class="button" href={paper.pdf} download
			><DownloadSimpleIcon size={18} aria-hidden="true" />Download PDF</a
		>
		<a class="button button-quiet" href={paper.zip} download
			><FileZipIcon size={18} aria-hidden="true" />Source and code (.zip)</a
		>
	</footer>
</main>
