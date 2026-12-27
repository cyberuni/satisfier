// Type tests. `pnpm typecheck` (part of `pnpm verify`) fails when one regresses:
// a rejected expectation that starts to compile leaves its `@ts-expect-error` unused.
import { test } from 'vitest'
import { anything, createSatisfier, type Expectation, satisfies, some } from './index.js'

interface User {
	name: string
	age: number
	born: Date
}
declare const user: User
declare const users: User[]

test('satisfies() accepts a RegExp, anything and a predicate for a property', () => {
	;() => {
		satisfies(user, { name: /foo/ })
		satisfies(user, { name: anything, age: (age) => age > 1, born: new Date() })
		satisfies(users, [{ name: /foo/ }])
		satisfies(user, user)
		satisfies(/a/, /a/)
		// @ts-expect-error a RegExp never matches a number
		satisfies(user, { age: /1/ })
		// @ts-expect-error unknown property
		satisfies(user, { nmae: 'typo' })
	}
})

test('createSatisfier() accepts a Date and values typed by an interface', () => {
	;() => {
		createSatisfier({ born: new Date() })
		createSatisfier(user)
		createSatisfier(users)
		createSatisfier({ list: [user] })
		createSatisfier(some(user))
		createSatisfier({ a: (a) => a === 1, b: [(b) => b.c], d: anything, e: /e/ }).test('any actual')
		const expectation: Expectation = { born: new Date() }
		createSatisfier(expectation)
		some(expectation)
	}
})

test('createSatisfier() rejects an async predicate', () => {
	;() => {
		// @ts-expect-error async predicate
		createSatisfier(async () => false)
		// @ts-expect-error async property predicate
		createSatisfier({ a: async () => false })
	}
})

test('createSatisfier<T>() checks the expectation against T', () => {
	;() => {
		createSatisfier<User>({ name: /foo/, born: new Date() })
		createSatisfier<User>({ age: (age) => age > 1 })
		createSatisfier<User>((u) => u.age > 1)
		createSatisfier<User>(user).test(user)
		createSatisfier<User[]>(some({ name: 'a' }))
		createSatisfier<User | undefined>(undefined)
		// @ts-expect-error unknown property
		createSatisfier<User>({ nmae: 'typo' })
		// @ts-expect-error wrong type
		createSatisfier<User>({ age: 'wrong type' })
	}
})
