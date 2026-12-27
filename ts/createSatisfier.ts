import { anything } from './anything.js'
import type { Diff, Predicate, Satisfier } from './interfaces.js'
import type { TargetedExpectation } from './satisfies.js'

export type Expectation =
	| symbol
	| undefined
	| null
	| boolean
	| number
	| bigint
	| string
	| RegExp
	| Date
	| Array<Expectation>
	| { [key: string]: Expectation }
	| Predicate

/**
 * A value of type `V` used as an expectation.
 * Unlike `Expectation`, it accepts values typed by an `interface`,
 * which TypeScript does not allow to match an index signature.
 */
export type ValueExpectation<V> = V extends Expectation
	? V
	: V extends (...args: any[]) => any
		? never
		: V extends object
			? { [K in keyof V]: ValueExpectation<V[K]> }
			: V

/**
 * Create a satisfier for `expected`.
 * When `T` is specified, `expected` is checked against it.
 */
export function createSatisfier<T = any, V = never>(
	expected: (0 extends 1 & T ? Expectation : TargetedExpectation<NoInfer<T>>) | (V & ValueExpectation<V>),
): Satisfier<T> {
	return {
		expected,
		test(actual: T) {
			return this.exec(actual) === undefined
		},
		exec(actual: T) {
			const d = diff(expected, actual)
			return d.length ? d : undefined
		},
	}
}

const noDiff: Diff[] = []
function diff(expected: any, actual: any, path: Diff['path'] = []): Diff[] {
	if (expected === anything) {
		return noDiff
	}

	if (expected === undefined || expected === null) {
		return actual === expected ? noDiff : [{ path, expected, actual }]
	}

	if (typeof expected === 'bigint') {
		return actual === expected ? noDiff : [{ path, expected, actual }]
	}

	const expectedType = typeof expected

	if (expectedType === 'number') {
		if (Number.isNaN(expected)) {
			return typeof actual === 'number' && Number.isNaN(actual) ? noDiff : [{ path, expected, actual }]
		}

		return actual === expected ? noDiff : [{ path, expected, actual }]
	}

	if (expectedType === 'boolean' || expectedType === 'string' || expectedType === 'symbol') {
		return actual === expected ? noDiff : [{ path, expected, actual }]
	}

	if (expected instanceof RegExp) {
		const value = actual instanceof RegExp ? String(actual) : actual
		// Global and sticky expressions update lastIndex on each test.
		const pattern = expected.global || expected.sticky ? new RegExp(expected) : expected
		return typeof value === 'string' && pattern.test(value) ? noDiff : [{ path, expected, actual }]
	}

	if (expected instanceof Date) {
		if (!(actual instanceof Date)) {
			return [{ path, expected, actual }]
		}

		return expected.toISOString() === actual.toISOString() ? noDiff : [{ path, expected, actual }]
	}

	if (Array.isArray(expected)) {
		if (!Array.isArray(actual)) {
			return [{ path, expected, actual }]
		}

		const max = Math.max(expected.length, actual.length)
		const diffs: Diff[] = []
		for (let i = 0; i < max; i++) {
			const e = expected[i]
			const a = actual[i]
			diffs.push(...diff(e, a, path.concat([i])))
		}

		return diffs
	}

	if (expectedType === 'function') {
		const r = (expected as Predicate)(actual, path)
		if (r === true) return noDiff
		return r ? r : [{ path, expected, actual }]
	}

	// expected is an object
	return diffObject(expected, actual, path)
}

function diffObject(expected: any, actual: any, path: Diff['path']): Diff[] {
	if (actual === undefined || actual === null) {
		return [{ path, expected, actual }]
	}
	const actualType = typeof actual
	if (
		actualType === 'boolean' ||
		actualType === 'string' ||
		actualType === 'number' ||
		actualType === 'bigint' ||
		actualType === 'symbol' ||
		actual instanceof RegExp
	) {
		return [{ path, expected, actual }]
	}
	if (Array.isArray(actual)) {
		return [{ path, expected, actual }]
		// return actual.reduce((p, v, i) => {
		//   p.push(...diff(expected, v, path.concat([i])))
		//   return p
		// }, [] as Diff[])
	}

	// if (Object.keys(expected).length > 0) {
	//   const ro = diffObject(expected, actual, path)
	//   if (ro.length === 0) return ro
	// }
	return Object.keys(expected).reduce((p, key: string) => {
		p.push(...diff(expected[key], actual[key], path.concat([key])))
		return p
	}, [] as Diff[])
}
