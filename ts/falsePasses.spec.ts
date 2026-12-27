import { runInNewContext } from 'node:vm'
import { describe, expect, test } from 'vitest'
import { anything, createSatisfier, every, formatDiffs, has, hasAll, none, satisfies, some } from './index.js'

// https://github.com/cyberuni/satisfier/issues/573
const check = (actual: unknown, expected: unknown) => satisfies<any>(actual, expected as any)

describe('Map', () => {
	test('fails when the content differs', () => {
		expect(check(new Map([['a', 1]]), new Map([['a', 2]]))).toBe(false)
		expect(check(new Map([['a', 1]]), new Map([['b', 1]]))).toBe(false)
		expect(
			check(
				new Map([
					['a', 1],
					['b', 2],
				]),
				new Map([['a', 1]]),
			),
		).toBe(false)
		expect(check({}, new Map())).toBe(false)
		expect(check(new Set(), new Map())).toBe(false)
		expect(check(new Map([[1, 'x']]), new Map([['1', 'x']]))).toBe(false)
		expect(check(new Map([[{ id: 1 }, 'x']]), new Map([[{ id: 2 }, 'x']]))).toBe(false)
	})

	test('passes when the content matches', () => {
		expect(check(new Map(), new Map())).toBe(true)
		expect(
			check(
				new Map([
					['b', 2],
					['a', 1],
				]),
				new Map([
					['a', 1],
					['b', 2],
				]),
			),
		).toBe(true)
		expect(check(new Map([[{ id: 1 }, 'x']]), new Map([[{ id: 1 }, 'x']]))).toBe(true)
		expect(check(new Map([['a', { b: 1, c: 2 }]]), new Map([['a', { b: 1 }]]))).toBe(true)
		expect(check(new Map([['a', 'foo']]), new Map([['a', /foo/]]))).toBe(true)
	})

	test('names the key of a mismatched value', () => {
		const actual = new Map([['a', 1]])
		expect(createSatisfier(new Map([['a', 2]]) as any).exec(actual)).toEqual([{ path: ['a'], expected: 2, actual: 1 }])
	})

	test('reports the whole map when the key cannot be a path', () => {
		const key = {}
		const expected = new Map([[key, 2]])
		const actual = new Map([[key, 1]])
		expect(createSatisfier(expected as any).exec(actual)).toEqual([{ path: [], expected, actual }])
	})
})

describe('Set', () => {
	test('fails when the content differs', () => {
		expect(check(new Set([1]), new Set([2]))).toBe(false)
		expect(check(new Set([1, 2]), new Set([1]))).toBe(false)
		expect(check([1], new Set([1]))).toBe(false)
		expect(check(new Set([{ a: 1 }]), new Set([{ a: 2 }]))).toBe(false)
		expect(check(new Set([{ a: 1 }, { a: 2 }]), new Set([{ a: 1 }, { a: 1 }]))).toBe(false)
	})

	test('passes when the content matches in any order', () => {
		expect(check(new Set(), new Set())).toBe(true)
		expect(check(new Set([2, 1, Number.NaN]), new Set([Number.NaN, 1, 2]))).toBe(true)
		expect(check(new Set([{ a: 2 }, { a: 1 }]), new Set([{ a: 1 }, { a: 2 }]))).toBe(true)
		expect(check(new Set([1, 2]), new Set([anything, 1]))).toBe(true)
	})

	test('pairs a loose entry with what is left over', () => {
		expect(check(new Set([{ a: 1, b: 2 }, { a: 1 }]), new Set([{ a: 1 }, { b: 2 }]))).toBe(true)
	})
})

describe('symbol keys', () => {
	const key = Symbol('key')

	test('fails when the values differ', () => {
		expect(check({ [key]: 1 }, { [key]: 2 })).toBe(false)
		expect(check({}, { [key]: 1 })).toBe(false)
	})

	test('passes when the values match', () => {
		expect(check({ [key]: 1, other: 2 }, { [key]: 1 })).toBe(true)
	})

	test('names the symbol in the path', () => {
		const diffs = createSatisfier({ [key]: 1 } as any).exec({ [key]: 2 })
		expect(formatDiffs(diffs)).toBe("expect 'Symbol(key)' to satisfy 1, but received 2")
	})
})

describe('async predicate', () => {
	const no: any = async () => false
	const message = 'satisfier does not support async predicates'

	test.each([
		['top level', () => check(1, no)],
		['property', () => check({ x: 1 }, { x: no })],
		['function property', () => check({ x: no }, { x: no })],
		['array entry', () => check([1], [no])],
		['every', () => check([1], every(no))],
		['some', () => check([1], some(no))],
		['none', () => check([1], none(no))],
		['has', () => check([1], has(no))],
		['hasAll', () => check([1], hasAll(no))],
		['Set entry', () => check(new Set([1]), new Set([no]))],
	])('throws at %s', (_, run) => {
		expect(run).toThrow(message)
	})

	test('names the path', () => {
		expect(() => check({ a: { b: 1 } }, { a: { b: no } })).toThrow("at 'a.b'")
	})

	test('does not leave a rejection unhandled', () => {
		const reject: any = () => Promise.reject(new Error('boom'))
		expect(() => check(1, reject)).toThrow(message)
	})
})

describe('has()', () => {
	test('uses each entry once', () => {
		expect(check([1], has(1, 1))).toBe(false)
		expect(check([1, 2], has(1, 1))).toBe(false)
		expect(check([1, 2, 1], has(1, 1))).toBe(true)
	})
})

describe('Error', () => {
	// The `cause` option is newer than the `lib` the project compiles against.
	const ErrorWithCause: any = Error
	const TypeErrorWithCause: any = TypeError

	test('fails when the actual value is not a matching error', () => {
		expect(check({ a: 1 }, new Error('x'))).toBe(false)
		expect(check({ name: 'Error', message: 'x' }, new Error('x'))).toBe(false)
		expect(check(new Error('y'), new Error('x'))).toBe(false)
		expect(check(new Error('x'), new TypeError('x'))).toBe(false)
		expect(check(new ErrorWithCause('x', { cause: 1 }), new ErrorWithCause('x', { cause: 2 }))).toBe(false)
		expect(check(new Error('x'), Object.assign(new Error('x'), { code: 'E' }))).toBe(false)
		expect(check(new AggregateError([new Error('a')]), new AggregateError([new Error('b')]))).toBe(false)
	})

	test('passes when the errors match', () => {
		expect(check(new Error('x'), new Error('x'))).toBe(true)
		expect(check(new TypeErrorWithCause('x', { cause: 1 }), new TypeError('x'))).toBe(true)
		expect(check(Object.assign(new Error('x'), { code: 'E' }), new Error('x'))).toBe(true)
		expect(check(runInNewContext('new Error("x")'), new Error('x'))).toBe(true)
	})

	test('a plain object expectation still matches an error', () => {
		expect(check(new Error('x'), { message: 'x' })).toBe(true)
	})
})

describe('URL', () => {
	test('fails when the actual value is not the same URL', () => {
		expect(check({ a: 1 }, new URL('http://a.b'))).toBe(false)
		expect(check('http://a.b/', new URL('http://a.b'))).toBe(false)
		expect(check(new URL('http://c.d'), new URL('http://a.b'))).toBe(false)
	})

	test('passes for the same URL', () => {
		expect(check(new URL('http://a.b'), new URL('http://a.b'))).toBe(true)
	})
})

describe('built-ins from another realm', () => {
	test('are compared by content', () => {
		expect(check(new Map([['a', 1]]), runInNewContext('new Map([["a", 2]])'))).toBe(false)
		expect(check(runInNewContext('new Set([1])'), new Set([1]))).toBe(true)
	})
})

describe('invalid Date', () => {
	const invalid = () => new Date(Number.NaN)

	test('matches an invalid Date', () => {
		expect(check(invalid(), invalid())).toBe(true)
	})

	test('does not match a valid Date, either way round', () => {
		expect(check(invalid(), new Date(0))).toBe(false)
		expect(check(new Date(0), invalid())).toBe(false)
	})

	test('can be formatted', () => {
		expect(formatDiffs(createSatisfier(invalid() as any).exec(new Date(0)))).toContain('expect subject to satisfy')
	})

	test('can be formatted when nested', () => {
		expect(formatDiffs(createSatisfier(1).exec({ at: invalid() }))).toBe(
			'expect subject to satisfy 1, but received [object Object]',
		)
	})
})
