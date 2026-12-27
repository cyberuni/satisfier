---
title: How values match
description: How each kind of expectation compares, and which differences go unnoticed.
---

## Primitive values

A boolean, number, string, bigint, symbol, `null` or `undefined` expectation matches only itself.
`NaN` matches `NaN`, and `0` matches `-0`.

```ts
import { createSatisfier } from 'satisfier'

console.log(createSatisfier(1).test('1')) // => false
console.log(createSatisfier(null).test(undefined)) // => false
console.log(createSatisfier(Number.NaN).test(Number.NaN)) // => true
console.log(createSatisfier(0).test(-0)) // => true
```

A primitive expectation is not applied to each entry of an array. Use [`every`](/satisfier/reference/#every) for that.

```ts
import { createSatisfier, every } from 'satisfier'

console.log(createSatisfier(1).test([1, 1])) // => false
console.log(createSatisfier(every(1)).test([1, 1])) // => true
```

## Objects

Only the properties named by the expectation are checked. The actual value can be a class instance or a function,
and an inherited property counts. An array, a primitive, a `RegExp`, `null` or `undefined` never matches an object expectation.

```ts
import { createSatisfier } from 'satisfier'

class User {
	get name() {
		return 'ann'
	}
}

console.log(createSatisfier({ name: 'ann' }).test(new User())) // => true
console.log(createSatisfier({}).test(() => {})) // => true
console.log(createSatisfier({}).test([])) // => false
```

A property expected to be `undefined` matches a missing one.

```ts
import { createSatisfier } from 'satisfier'

console.log(createSatisfier({ a: undefined }).test({})) // => true
```

## Arrays

An array expectation is checked position by position over the longer of the two arrays.
An extra actual entry differs, unless it is `undefined`.

```ts
import { createSatisfier } from 'satisfier'

console.log(createSatisfier([1]).exec([1, 2])) // => [ { path: [ 1 ], expected: undefined, actual: 2 } ]
console.log(createSatisfier([1]).test([1, undefined])) // => true
console.log(createSatisfier([1, undefined]).test([1])) // => true
```

## Regular expressions

A `RegExp` expectation matches a string that it tests. A number does not match. An actual `RegExp` is converted
to its source text, such as `/ab/`, and tested the same way.

```ts
import { createSatisfier } from 'satisfier'

console.log(createSatisfier(/1/).test('a1')) // => true
console.log(createSatisfier(/1/).test(1)) // => false
console.log(createSatisfier(/a/).test(/ab/)) // => true
```

Every check starts at the beginning of the string, also with the `g` or `y` flag. A `lastIndex` you set on the
`RegExp` is ignored and left as it was.

```ts
import { createSatisfier } from 'satisfier'

const satisfier = createSatisfier(/a/g)

console.log(satisfier.test('a')) // => true
console.log(satisfier.test('a')) // => true
```

## Dates

A `Date` expectation matches a `Date` with the same time. An invalid date matches an invalid date.


```ts
import { satisfies } from 'satisfier'

console.log(satisfies(new Date(0), new Date(0))) // => true
console.log(satisfies(new Date(1), new Date(0))) // => false
console.log(satisfies(new Date(Number.NaN), new Date(Number.NaN))) // => true
console.log(satisfies(new Date(Number.NaN), new Date(0))) // => false
```

## Predicates

A function in the expectation is always called as a predicate, with the actual value and its path.
It is never compared with a function by identity.

```ts
import { createSatisfier } from 'satisfier'

const fn = () => false

console.log(createSatisfier(fn).test(fn)) // => false
```

Return `true` or `false`. A predicate may also return a list of `Diff`: an empty list passes,
and a non-empty list is reported as it is.

```ts
import { createSatisfier } from 'satisfier'

const even = createSatisfier({
	n: (n, path) => n % 2 === 0 || [{ path, expected: 'even', actual: n }]
})

console.log(even.exec({ n: 3 })) // => [ { path: [ 'n' ], expected: 'even', actual: 3 } ]
```

Do not return anything else. Inside an object or an array, a truthy value such as a number throws.

```ts
import { createSatisfier } from 'satisfier'

const length: any = (s: string) => s.length

console.log(createSatisfier(length).test('ab')) // => true
createSatisfier({ a: length }).test({ a: 'ab' }) // => throws TypeError
```

An error thrown by a predicate is not caught.

A predicate runs even when the property is missing, so it receives `undefined`.

```ts
import { createSatisfier } from 'satisfier'

createSatisfier({ a: { b: (b) => b.length > 0 } }).test({ a: {} }) // => throws TypeError
```

A check is synchronous, so **an asynchronous predicate cannot be used.** A predicate that returns a promise throws
a `TypeError`, also inside `every`, `some`, `none`, `has` and `hasAll`. TypeScript rejects an `async` predicate,
so this reaches plain JavaScript and code that casts.

```ts
import { createSatisfier, none } from 'satisfier'

const no: any = async () => false

createSatisfier(no).test(1) // => throws TypeError
createSatisfier(none(no)).test([1]) // => throws TypeError
```

## Maps and Sets

A `Map` or `Set` expectation matches the same kind of collection with the same size. Order does not matter.
A primitive key or `Set` entry has to be present as it is. Everything else is an expectation: a `Map` value,
an object key or an object entry matches loosely, and can be a `RegExp` or a predicate. Each actual entry is used once.

```ts
import { satisfies } from 'satisfier'

console.log(satisfies(new Map([['a', 1]]), new Map([['a', 2]]))) // => false
console.log(satisfies(new Set([1, 2]), new Set([2, 1]))) // => true
console.log(satisfies(new Set([{ a: 1, b: 2 }]), new Set([{ a: 1 }]))) // => true
console.log(satisfies(new Set([1, 2]), new Set([1]))) // => false
```

## Errors and URLs

An `Error` expectation matches an `Error` with the same `name` and `message`. Its `cause`, the `errors` of an
`AggregateError` and its own enumerable properties are checked when it has them. The `stack` is not compared.
A plain object never matches. A `URL` expectation matches a `URL` with the same `href`.

```ts
import { satisfies } from 'satisfier'

console.log(satisfies(new Error('actual'), new Error('expected'))) // => false
console.log(satisfies(new TypeError('x'), new Error('x'))) // => false
console.log(satisfies(new URL('http://a.test'), new URL('http://a.test'))) // => true
console.log(satisfies({} as any, new URL('http://a.test'))) // => false
```

An object expectation still matches an `Error` by its properties.

```ts
import { satisfies } from 'satisfier'

console.log(satisfies(new Error('x'), { message: 'x' })) // => true
```

## What is not compared

An object expectation is compared through its own enumerable string and symbol keys. A value that keeps its content
elsewhere, such as a `WeakMap`, a `Promise` or a `URLSearchParams`, has none, so as an expectation it matches any
object that is not an array or a `RegExp`. To check one of these, write a predicate:

```ts
import { createSatisfier } from 'satisfier'

const hasA = createSatisfier((params) => params instanceof URLSearchParams && params.get('a') === '2')

console.log(hasA.test(new URLSearchParams('a=1'))) // => false
console.log(hasA.test(new URLSearchParams('a=2'))) // => true
```

A symbol key appears in a `Diff` path as its string form, such as `'Symbol(id)'`.

A value that contains itself throws when the expectation follows the cycle.

```ts
import { satisfies } from 'satisfier'

const loop: any = {}
loop.self = loop

satisfies(loop, loop) // => throws RangeError
```

## Changes in version 5

Code written for version 4 meets these differences:

- An array expectation is checked position by position, and is no longer spread over the entries. Use
  `has`, `some` or `every`.
- `undefined` matches only `undefined`. Use `anything` for a placeholder.
