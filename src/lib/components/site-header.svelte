<script lang="ts">
	import { page } from '$app/state';
	import ArticleIcon from 'phosphor-svelte/lib/ArticleIcon';
	import SquaresFourIcon from 'phosphor-svelte/lib/SquaresFourIcon';

	const home = $derived(page.url.pathname === '/');
	const inPapers = $derived(page.url.pathname.startsWith('/papers'));
</script>

<header class="site-header">
	{#if home}
		<h1 class="brand">miki ⋆｡°✩</h1>
	{:else}
		<p class="brand"><a href="/">miki ⋆｡°✩</a></p>
	{/if}
	<nav aria-label="Site">
		<a href="/" aria-current={home ? 'page' : undefined}
			><SquaresFourIcon size={20} aria-hidden="true" />Projects</a
		>
		<a href="/papers" aria-current={inPapers ? 'page' : undefined}
			><ArticleIcon size={20} aria-hidden="true" />Papers</a
		>
	</nav>
</header>
