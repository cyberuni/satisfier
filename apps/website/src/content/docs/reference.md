---
title: API reference
description: Every export of satisfier, with its signature, return value and an example.
---

Each example imports from `satisfier`. A `// =>` comment shows what the line prints or throws.

## Check a value

### `createSatisfier`

```text
createSatisfier<T = any>(expected: Expectation | TargetedExpectation<T>): Satisfier<T>
```

Returns a [`Satisfier`](#types) with three members:

- `expected`: the expectation you passed.
- `test(actual)`: `true` when `actual` satisfies the expectation, otherwise `false`.
- `exec(actual)`: `undefined` when it does, otherwise a list of [`Diff`](#types).

```ts
import { createSatisfier } from 'satisfier'

const satisfier = createSatisfier({ a: 1, b: { c: 'x' } })

console.log(satisfier.test({ a: 1, b: { c: 'x' }, d: true })) // => true
console.log(satisfier.exec({ a: 1, b: { c: 'x' } })) // => undefined
console.log(satisfier.exec({ a: 1, b: { c: 'y' } })) // => [ { path: [ 'b', 'c' ], expected: 'x', actual: 'y' } ]
```

Without `T`, `expected` is any [`Expectation`](#types), or a value typed by your own `interface`.
With `T`, TypeScript checks `expected` against it, as `satisfies` does.

```ts
import { createSatisfier } from 'satisfier'

interface User {
	name: string
	born: Date
}

const user: User = { name: 'ann', born: new Date(0) }

console.log(createSatisfier(user).test(user)) // => true
console.log(createSatisfier<User>({ name: /^a/ }).test(user)) // => true
// createSatisfier<User>({ nmae: 'ann' }) does not compile
```

`test` calls `this.exec`, so call it on the satisfier. Passed around on its own, it throws.

```ts
import { createSatisfier } from 'satisfier'

const { test } = createSatisfier(1)

test(1) // => throws TypeError
```

### `satisfies`

```text
satisfies<T = any>(actual: T, expected: TargetedExpectation<T>): boolean
```

Returns `createSatisfier(expected).test(actual)`. The type of `expected` follows the type of `actual`.

```ts
import { satisfies } from 'satisfier'

console.log(satisfies({ a: 1, b: 2 }, { a: 1 })) // => true
console.log(satisfies({ a: 1 }, { a: (a) => a > 1 })) // => false
```

A property can also be `anything`, a predicate, or, where `actual` is a string, a `RegExp`.

```ts
import { anything, satisfies } from 'satisfier'

console.log(satisfies({ a: 'xyz', b: 2 }, { a: /^x/, b: anything })) // => true
```

### `anything`

```text
const anything: unique symbol
```

An expectation that every value satisfies, including `undefined`.

```ts
import { anything, createSatisfier } from 'satisfier'

console.log(createSatisfier(anything).test(undefined)) // => true
console.log(createSatisfier([anything, 1]).test(['x', 1])) // => true
console.log(createSatisfier({ a: anything }).test({})) // => true
```

## Report differences

### `formatDiffs`

```text
formatDiffs(diffs: Diff[] | undefined): string
```

Returns one line for each difference, joined with newlines. Returns `''` for `undefined` or an empty list.

```ts
import { createSatisfier, formatDiffs } from 'satisfier'

console.log(formatDiffs(createSatisfier(1).exec(2))) // => 'expect subject to satisfy 1, but received 2'
console.log(formatDiffs(createSatisfier({ a: [{ b: 1 }] }).exec({ a: [{ b: 2 }] }))) // => "expect 'a.[0].b' to satisfy 1, but received 2"
console.log(formatDiffs(createSatisfier({ a: 1, b: 2 }).exec({ a: 0, b: 0 }))) // => "expect 'a' to satisfy 1, but received 0\nexpect 'b' to satisfy 2, but received 0"
console.log(formatDiffs(undefined)) // => ''
```

## Array predicates

Each function returns a predicate to use as an expectation. A value that is not an array fails.
The items you pass to them are expectations too, so they can be values, objects, `RegExp`s or predicates.

### `every`

```text
every(expectation: any): Tersible<(e: any) => any>
```

Every entry satisfies the expectation. An empty array passes. Differences point to the entries that fail.

```ts
import { createSatisfier, every } from 'satisfier'

const satisfier = createSatisfier({ list: every({ id: (id: number) => id > 0 }) })

console.log(satisfier.test({ list: [] })) // => true
console.log(satisfier.exec({ list: [{ id: 1 }, { id: 2 }] })) // => undefined
console.log(createSatisfier(every(1)).exec([1, 2])) // => [ { path: [ 1 ], expected: 1, actual: 2 } ]
```

### `some`

```text
some<E = never>(expectation: Expectation | (E & ValueExpectation<E>)): Tersible<(e: any) => any>
```

At least one entry satisfies the expectation. An empty array fails.

```ts
import { createSatisfier, some } from 'satisfier'

console.log(createSatisfier(some(2)).test([1, 2])) // => true
console.log(createSatisfier(some(2)).test([])) // => false
```

### `none`

```text
none(expectation: any): Tersible<(e: any) => any>
```

No entry satisfies the expectation. An empty array passes.

```ts
import { createSatisfier, none } from 'satisfier'

console.log(createSatisfier(none(3)).test([1, 2])) // => true
console.log(createSatisfier(none(/a/)).test(['abc'])) // => false
```

### `has`

```text
has(...expectations: any[]): Tersible<(arr: any) => boolean>
```

The expectations are met in order. Other entries may sit between them.

```ts
import { createSatisfier, has } from 'satisfier'

console.log(createSatisfier(has(1, 3)).test([1, 2, 3])) // => true
console.log(createSatisfier(has(3, 1)).test([1, 2, 3])) // => false
```

One entry can meet several expectations in a row, so `has` does not count entries.

```ts
import { createSatisfier, has } from 'satisfier'

console.log(createSatisfier(has(1, 1)).test([1])) // => true
```

### `hasAll`

```text
hasAll(...expectations: any[]): Tersible<(arr: any) => boolean>
```

Each expectation is met by some entry, in any order. One entry can meet several of them.

```ts
import { createSatisfier, hasAll } from 'satisfier'

console.log(createSatisfier(hasAll(1, 3)).test([3, 2, 1])) // => true
console.log(createSatisfier(hasAll(1, 1)).test([1])) // => true
console.log(createSatisfier(hasAll(4)).test([1])) // => false
```

### `startsWith`

```text
startsWith(expectations: any[]): Tersible<(value: any) => boolean>
```

The first entries satisfy the expectations, position by position. It takes one array, not a list of arguments.

```ts
import { createSatisfier, startsWith } from 'satisfier'

console.log(createSatisfier(startsWith([1, 2])).test([1, 2, 3])) // => true
console.log(createSatisfier(startsWith([2])).test([1, 2])) // => false
```

A missing entry counts as `undefined`.

```ts
import { anything, createSatisfier, startsWith } from 'satisfier'

console.log(createSatisfier(startsWith([1, undefined])).test([1])) // => true
console.log(createSatisfier(startsWith([anything])).test([])) // => true
```

## Number and type predicates

The interval functions compare with `<`, `<=`, `>` and `>=`. They do not check that the value is a number,
so JavaScript coercion applies.

```ts
import { createSatisfier, isInRange } from 'satisfier'

console.log(createSatisfier(isInRange(1, 3)).test('2')) // => true
console.log(createSatisfier(isInRange(0, 1)).test(null)) // => true
console.log(createSatisfier(isInRange(0, 1)).test(undefined)) // => false
```

With `start` greater than `end`, no value passes.

### `isInRange`

```text
isInRange(start: number, end: number): Tersible<(a: any) => boolean>
```

`start <= value <= end`. The same check as `isInClosedInterval`.

```ts
import { createSatisfier, formatDiffs, isInRange } from 'satisfier'

console.log(createSatisfier(isInRange(1, 3)).test(3)) // => true
console.log(formatDiffs(createSatisfier(isInRange(1, 3)).exec(0))) // => 'expect subject to satisfy [1...3], but received 0'
```

### `isInClosedInterval`

```text
isInClosedInterval(start: number, end: number): Tersible<(a: any) => boolean>
```

`start <= value <= end`.

```ts
import { createSatisfier, isInClosedInterval } from 'satisfier'

const satisfier = createSatisfier(isInClosedInterval(1, 3))

console.log([1, 3].map((n) => satisfier.test(n))) // => [ true, true ]
```

### `isInOpenInterval`

```text
isInOpenInterval(start: number, end: number): Tersible<(a: any) => boolean>
```

`start < value < end`.

```ts
import { createSatisfier, isInOpenInterval } from 'satisfier'

const satisfier = createSatisfier(isInOpenInterval(1, 3))

console.log([1, 2, 3].map((n) => satisfier.test(n))) // => [ false, true, false ]
```

### `isInLeftClosedInterval`

```text
isInLeftClosedInterval(start: number, end: number): Tersible<(a: any) => boolean>
```

`start <= value < end`.

```ts
import { createSatisfier, isInLeftClosedInterval } from 'satisfier'

const satisfier = createSatisfier(isInLeftClosedInterval(1, 3))

console.log([1, 3].map((n) => satisfier.test(n))) // => [ true, false ]
```

### `isInRightClosedInterval`

```text
isInRightClosedInterval(start: number, end: number): Tersible<(a: any) => boolean>
```

`start < value <= end`.

```ts
import { createSatisfier, isInRightClosedInterval } from 'satisfier'

const satisfier = createSatisfier(isInRightClosedInterval(1, 3))

console.log([1, 3].map((n) => satisfier.test(n))) // => [ false, true ]
```

### `isTypeOf`

```text
isTypeOf(x: 'number' | 'boolean' | 'string'): Tersible<(a: any) => boolean>
```

`typeof value === x`. `NaN` is a `'number'`.

```ts
import { createSatisfier, isTypeOf } from 'satisfier'

console.log(createSatisfier(isTypeOf('string')).test('a')) // => true
console.log(createSatisfier(isTypeOf('number')).test('1')) // => false
console.log(createSatisfier(isTypeOf('number')).test(Number.NaN)) // => true
```

## Types

```text
interface Satisfier<T = any> {
	expected: any
	test: (actual: T) => boolean
	exec: (actual: T) => Diff[] | undefined
}

interface Diff {
	path: (string | number)[]
	expected: any
	actual: any
}

type Predicate<V = any> = (value: V, path: (string | number)[]) => boolean | Diff[]

type TersiblePredicate = Tersible<Predicate>

type Expectation =
	| symbol | undefined | null | boolean | number | bigint | string | RegExp | Date
	| Array<Expectation> | { [key: string]: Expectation } | Predicate

// `V` itself, unless it holds a function that is not a predicate. Accepts `interface` values.
type ValueExpectation<V>

type TargetedExpectation<T = any> =
	| (T extends Array<infer R>
			? Array<TargetedExpectation<R>>
			: T extends string
				? T | RegExp
				: T extends RegExp
					? RegExp
					: T extends object
						? { [k in keyof T]?: TargetedExpectation<T[k]> }
						: T)
	| typeof anything
	| Predicate<T>
```

`Tersible` comes from [`tersify`](https://github.com/unional/tersify): the predicates built by this package have a
`tersify()` method, which returns a short description of the predicate.

```ts
import { every, isInOpenInterval, some, startsWith } from 'satisfier'

console.log(isInOpenInterval(1, 3).tersify()) // => '(1...3)'
console.log(every(1).tersify()) // => 'every(1)'
console.log(some({ a: 'x' }).tersify()) // => "some({ a: 'x' })"
console.log(startsWith([1, 2]).tersify()) // => 'startsWith([1, 2])'
```
