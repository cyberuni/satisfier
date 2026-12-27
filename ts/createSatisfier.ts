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
const noop = () => {}

/**
 * A check is synchronous, so the answer of an async predicate can never be read.
 * Returning `false` instead would let `none()` pass, so it is an error.
 */
function rejectAsyncPredicate(promise: PromiseLike<unknown>, path: Diff['path']): never {
	// The promise is dropped here, so its rejection must not surface as an unhandled one.
	promise.then(noop, noop)
	const at = path.length ? ` at '${path.join('.')}'` : ''
	throw new TypeError(`satisfier does not support async predicates, but the predicate${at} returned a promise`)
}

/** Recognizes built-ins created in another realm, which fail `instanceof`. */
function isTagged(value: unknown, tag: string) {
	return Object.prototype.toString.call(value) === `[object ${tag}]`
}

function isError(value: unknown) {
	return value instanceof Error || isTagged(value, 'Error')
}

/** A value that only an identical value can match. */
function isLiteral(expected: unknown) {
	return (
		expected !== anything && (expected === null || (typeof expected !== 'object' && typeof expected !== 'function'))
	)
}

/** Own enumerable string and symbol keys. */
function enumerableKeys(value: any): (string | symbol)[] {
	const symbols = Object.getOwnPropertySymbols(value).filter((s) =>
		Object.prototype.propertyIsEnumerable.call(value, s),
	)
	return [...Object.keys(value), ...symbols]
}

function diffKeys(expected: any, actual: any, path: Diff['path'], keys: (string | symbol)[]) {
	return keys.reduce((p, key: any) => {
		// `Diff['path']` holds no symbols, and `formatDiffs` could not join one.
		p.push(...diff(expected[key], actual[key], path.concat([String(key)])))
		return p
	}, [] as Diff[])
}

function diffError(expected: any, actual: any, path: Diff['path']): Diff[] {
	if (!isError(actual)) return [{ path, expected, actual }]

	// `name` and `message` are not enumerable, and neither are `cause` and `errors` when the constructor sets them.
	const hidden = ['cause', 'errors'].filter((key) => Object.getOwnPropertyDescriptor(expected, key) !== undefined)
	const keys = new Set<string | symbol>(['name', 'message', ...hidden, ...enumerableKeys(expected)])
	return diffKeys(expected, actual, path, Array.from(keys))
}

/**
 * Whether each expected item can be paired with its own actual item.
 * A loose expectation can match several items, so earlier pairs are reassigned when needed.
 */
function canPair<E, A>(expected: E[], actual: A[], matches: (e: E, a: A) => boolean) {
	const owners: (number | undefined)[] = []
	const assign = (i: number, seen: Set<number>): boolean =>
		actual.some((a, j) => {
			if (seen.has(j) || !matches(expected[i]!, a)) return false
			seen.add(j)
			const owner = owners[j]
			if (owner !== undefined && !assign(owner, seen)) return false
			owners[j] = i
			return true
		})
	return expected.every((_, i) => assign(i, new Set()))
}

function diffSet(expected: Set<any>, actual: any, path: Diff['path']): Diff[] {
	const mismatch = [{ path, expected, actual }]
	if (!(actual instanceof Set || isTagged(actual, 'Set')) || actual.size !== expected.size) return mismatch

	const rest = new Set<any>(actual)
	const loose: any[] = []
	for (const e of Array.from(expected)) {
		if (!isLiteral(e)) loose.push(e)
		else if (!rest.delete(e)) return mismatch
	}

	return canPair(loose, Array.from(rest), (e, a) => !diff(e, a, path).length) ? noDiff : mismatch
}

function diffMap(expected: Map<any, any>, actual: any, path: Diff['path']): Diff[] {
	const mismatch = [{ path, expected, actual }]
	if (!(actual instanceof Map || isTagged(actual, 'Map')) || actual.size !== expected.size) return mismatch

	const rest = new Map<any, any>(actual)
	const loose: [any, any][] = []
	const diffs: Diff[] = []
	for (const [key, value] of Array.from(expected)) {
		if (rest.has(key)) {
			const d = diff(value, rest.get(key), path.concat([String(key)]))
			if (d.length) {
				// A path can only name a string or number key. Report the whole map for other keys.
				if (typeof key !== 'string' && typeof key !== 'number') return mismatch
				diffs.push(...d)
			}
			rest.delete(key)
		} else if (isLiteral(key)) {
			return mismatch
		} else {
			loose.push([key, value])
		}
	}

	const paired = canPair(
		loose,
		Array.from(rest),
		([ek, ev], [ak, av]) => !diff(ek, ak, path).length && !diff(ev, av, path).length,
	)
	return paired ? diffs : mismatch
}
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

		// `Object.is` so that an invalid date (`NaN` time) matches another invalid date, as `NaN` matches `NaN`.
		return Object.is(expected.getTime(), actual.getTime()) ? noDiff : [{ path, expected, actual }]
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
		const r: any = (expected as Predicate)(actual, path)
		if (r === true) return noDiff
		if (typeof r?.then === 'function') rejectAsyncPredicate(r, path)
		return r ? r : [{ path, expected, actual }]
	}

	// These keep their content out of own enumerable properties, so `diffObject` cannot see it.
	if (expected instanceof Map || isTagged(expected, 'Map')) {
		return diffMap(expected as Map<any, any>, actual, path)
	}
	if (expected instanceof Set || isTagged(expected, 'Set')) {
		return diffSet(expected as Set<any>, actual, path)
	}
	if (isError(expected)) {
		return diffError(expected, actual, path)
	}
	if (isTagged(expected, 'URL')) {
		return isTagged(actual, 'URL') && expected.href === actual.href ? noDiff : [{ path, expected, actual }]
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

	return diffKeys(expected, actual, path, enumerableKeys(expected))
}
