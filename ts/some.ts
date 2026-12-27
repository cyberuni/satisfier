import { tersible, tersify } from 'tersify'
import { createSatisfier, type Expectation, type ValueExpectation } from './createSatisfier.js'

/**
 * Check if an array have at least one entry satisfying the expectation.
 * @param expectation expectation
 */
export function some<E = never>(expectation: Expectation | (E & ValueExpectation<E>)) {
	const s = createSatisfier(expectation as Expectation)
	return tersible(
		(e: any) => e && Array.isArray(e) && e.some((v) => s.test(v)),
		() => `some(${tersify(expectation)})`,
	)
}
