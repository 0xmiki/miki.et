<script lang="ts">
	import '@fontsource-variable/inter';
	import '@fontsource-variable/newsreader/opsz.css';
	import '@fontsource-variable/jetbrains-mono';
	import '../app.css';
	import SocialLinks from '$lib/components/social-links.svelte';

	let { children } = $props();
</script>

{@render children()}
<SocialLinks />
