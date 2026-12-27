---
'satisfier': major
---

Fix checks that passed, or crashed, for values that do not meet the expectation ([#573](https://github.com/cyberuni/satisfier/issues/573)).

**Some checks that passed before now fail or throw:**

- A `Map` or `Set` expectation compares content. The size must be the same.
- An `Error` expectation needs an `Error` with the same `name` and `message`. A `cause` or `errors` on the expected error is compared too.
- A `URL` expectation needs a `URL` with the same `href`.
- Values under symbol keys are compared.
- An async predicate throws a `TypeError`.
- `has()` uses each entry once, so `has(1, 1)` needs two entries of `1`.

An invalid `Date` no longer throws: it matches another invalid `Date` and nothing else.
