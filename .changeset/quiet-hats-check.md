---
"satisfier": major
---

Fix the public types ([#146](https://github.com/cyberuni/satisfier/issues/146)). Runtime behavior is unchanged.

Now accepted:

- `satisfies()` takes a `RegExp` for a string property, and `anything` for any value.
- `Expectation` includes `Date`.
- `createSatisfier()` and `some()` take values typed by an `interface`.

**BREAKING:** `createSatisfier<T>()` now checks the expectation against `T`, so these no longer compile:

- A property that `T` does not have, such as `createSatisfier<User>({ nmae: 'typo' })`.
- A value of the wrong type, such as `createSatisfier<User>({ age: 'old' })`.
- `undefined` or `null` when `T` does not include it. Add it to `T`, such as `createSatisfier<User | undefined>(undefined)`.
- An argument typed as `Expectation`, such as `createSatisfier<User>(expectation)`. Type it as `TargetedExpectation<User>`, or drop `<User>`.

The type definitions now use `NoInfer`, which needs TypeScript 5.4 or later.
