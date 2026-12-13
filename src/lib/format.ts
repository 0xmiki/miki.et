/** "December 2026": the papers are dated by month. */
export function formatMonth(date: string) {
	return new Date(`${date.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString('en-US', {
		year: 'numeric',
		month: 'long',
		timeZone: 'UTC'
	});
}
