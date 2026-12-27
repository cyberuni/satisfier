import { tersify } from 'tersify'
import type { Diff } from './interfaces.js'

/** `tersify` throws on an invalid date. */
function format(value: any) {
	try {
		return tersify(value)
	} catch (e) {
		if (e instanceof RangeError) return String(value)
		throw e
	}
}

export function formatDiffs(diffs: Diff[] | undefined) {
	if (!diffs) return ''
	return diffs
		.map((d) => {
			const path =
				d.path.length === 0 ? 'subject' : `'${d.path.map((p) => (typeof p === 'number' ? `[${p}]` : p)).join('.')}'`
			return `expect ${path} to satisfy ${format(d.expected)}, but received ${format(d.actual)}`
		})
		.join('\n')
}
