<script lang="ts">
	import 'katex/dist/katex.min.css';
	import SiteHeader from '$lib/components/site-header.svelte';
	import { formatMonth } from '$lib/format';

	let { data } = $props();
</script>

<svelte:head>
	<title>miki | Papers</title>
	<meta name="description" content="Papers by Mikiyas Ayele." />
</svelte:head>

<SiteHeader />

<main class="papers">
	<h1 class="visually-hidden">Papers</h1>
	<ul class="paper-grid">
		{#each data.papers as paper, index (paper.slug)}
			<li>
				<a class="paper-card" href="/papers/{paper.slug}">
					<img
						class="paper-art"
						src={paper.image}
						width="1000"
						height="667"
						alt=""
						loading={index < 2 ? 'eager' : 'lazy'}
					/>
					<span class="card-title">{@html paper.titleHtml}</span>
					<span class="card-meta"
						>{formatMonth(paper.date)} · {paper.pages} pages{#if paper.draft}&nbsp;· Draft{/if}</span
					>
					<span class="card-summary">{paper.summary}</span>
				</a>
			</li>
		{/each}
	</ul>
</main>
