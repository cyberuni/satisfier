import { tersible, tersify } from 'tersify'
import { createSatisfier } from './createSatisfier.js'

/**
 * Check if an array has entries satisfy the expectations in order.
 */
export function has(...expectations: any[]) {
	return tersible(
		(arr: any) => {
			if (!Array.isArray(arr)) return false
			let index = 0
			return expectations.every((e) => {
				const s = createSatisfier(e)
				// Each entry is used up, so it meets at most one expectation.
				while (index < arr.length) {
					if (s.test(arr[index++])) return true
				}
				return false
			})
		},
		() => `has(${expectations.map((e) => tersify(e)).join(', ')})`,
	)
}
