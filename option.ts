/**
 * Optional value type represented as plain objects for JSON serialization compatibility.
 *
 * This module provides {@link Option}<T> = {@link Some}<T> | {@link None},
 * and {@link OptionInstance}<T> with chainable methods.
 *
 * ## Plain objects and instances
 *
 * - {@link Option}<T> is the plain data: `{ some: true, value: T }` or
 *   `{ some: false }`. It has no methods. Use it for data that crosses a boundary,
 *   such as JSON.
 * - {@link OptionInstance}<T> is the same data with the methods below.
 *   {@link some}, {@link none} and `Option.*` return instances.
 * - An instance is assignable to `Option<T>`. To go the other way, call
 *   `Option(plain)`, e.g. after `JSON.parse`, which drops the methods.
 *
 * ## Methods
 *
 * | method                | on {@link Some}                         | on {@link None}      |
 * | --------------------- | --------------------------------------- | -------------------- |
 * | `.map(fn)`            | `some(fn(value))`                       | `none()`             |
 * | `.and(fn)`            | `fn(value)`, which returns an `Option`  | `none()`             |
 * | `.or(fn)`             | itself                                  | `fn()`, an `Option`  |
 * | `.filter(fn)`         | itself if `fn(value)`, or else `none()` | `none()`             |
 * | `.tee(fn)`            | calls `fn(value)`, returns itself       | itself               |
 * | `.unwrap(fn)`         | `value`                                 | `fn()`               |
 * | `.unwrap()`           | `value`                                 | throws               |
 * | `[...option]`         | `[value]`                               | `[]`                 |
 * | `.lazy()` … `.eval()` | the same methods with async callbacks   | the same             |
 *
 * To create or combine options, see {@link OptionStatic}: `Option.fromNullable`,
 * `Option.fromResult`, `Option.and`, `Option.or` and `Option.lazy`.
 *
 * Exceptions thrown in callbacks are not caught. Use `Result.try` of
 * `@askua/core/result` for code that may throw.
 *
 * ## Why Object-based?
 *
 * Object-based representation allows seamless JSON serialization between server and browser:
 *
 * ```ts
 * import { Option } from "@askua/core/option";
 *
 * const json = '{"some":true,"value":1}';
 * const option: Option<number> = JSON.parse(json);
 * if (option.some) {
 *   console.log(option.value); // 1
 * }
 *
 * Option(option).map((n) => n + 1); // some(2)
 * ```
 *
 * @example Basic usage
 * ```ts
 * import { some } from "@askua/core/option";
 *
 * const value = some(Math.random())
 *   .filter((n) => n >= 0.5)
 *   .map((n) => n.toFixed(2))
 *   .unwrap(() => "0.00");
 * ```
 *
 * @example Return an Option from a function
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { none, type OptionInstance, some } from "@askua/core/option";
 *
 * function half(n: number): OptionInstance<number> {
 *   return n % 2 === 0 ? some(n / 2) : none();
 * }
 *
 * assertEquals(half(4).and(half), some(1));
 * assertEquals(half(6).and(half), none());
 * ```
 *
 * @example From a nullable value
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { Option } from "@askua/core/option";
 *
 * const ports = new Map([["http", 80]]);
 *
 * const port = Option.fromNullable(ports.get("https")).unwrap(() => 443);
 * assertEquals(port, 443);
 * ```
 *
 * @example Iterable spread
 * ```ts
 * import { some, none } from "@askua/core/option";
 *
 * const list = [...some(1), ...none(), ...some(2)];
 * // [1, 2]
 * ```
 *
 * @example Async operations with lazy
 * ```ts
 * import { Option, some } from "@askua/core/option";
 *
 * const option = await Option.lazy(Promise.resolve(some(1)))
 *   .map((n) => n + 1)
 *   .eval();
 * ```
 *
 * @module
 */

import type * as c from "./context.ts";
import type { Err, Ok, Result } from "./result.ts";
import type {
  InferReturnTypeOr,
  NonEmptyArray,
  OrFunction,
  OrPromise,
} from "./types.ts";
import * as _ from "./internal/option.ts";

/**
 * Represents an {@link Option} that contains a value.
 *
 * @example
 * ```ts
 * import { some, type Some } from "@askua/core/option";
 *
 * const a: Some<number> = { some: true, value: 1 };
 * const b: Some<number> = some(1);
 * ```
 */
export interface Some<T> {
  /**
   * Always `true`. Discriminates {@link Some} from {@link None}.
   */
  readonly some: true;
  /**
   * The contained value.
   */
  readonly value: T;
}
/**
 * {@link Some} with {@link OptionContext} methods.
 *
 * @example
 * ```ts
 * import { some, type SomeInstance } from "@askua/core/option";
 *
 * const a: SomeInstance<number> = some(1);
 * a.map((n) => n + 1);
 * ```
 */
export type SomeInstance<T> = OptionContext<T> & Some<T>;

/**
 * Infers {@link Some} or {@link SomeInstance} based on the input {@link Option} type.
 *
 * @example
 * ```ts
 * import type { Option, OptionInstance, InferSome } from "@askua/core/option";
 *
 * type A = InferSome<Option<string>, number>;         // Some<number>
 * type B = InferSome<OptionInstance<string>, number>; // SomeInstance<number>
 * ```
 */
export type InferSome<O extends Option<unknown>, T> = O extends
  OptionContext<unknown> ? SomeInstance<T> : Some<T>;

/**
 * Creates a {@link SomeInstance} containing the given value.
 *
 * The value is not inspected: `some(null)` is still {@link Some}. Use
 * `Option.fromNullable` to turn `null` and `undefined` into {@link None}.
 *
 * ```test
 * (1): Option({ some: true, value: 1 })
 * (null): Option({ some: true, value: null })
 * ```
 *
 * @example
 * ```ts
 * import { some } from "@askua/core/option";
 *
 * const a = some(1);
 * const b = some(1).map((n) => n + 1); // some(2)
 * ```
 */
export function some<T>(value: T): SomeInstance<T> {
  return new _.Some(value);
}

/**
 * Type guard that checks if an {@link Option} is {@link Some}.
 *
 * ```test
 * (some(1)): true
 * (none()): false
 * ({ some: true, value: 1 }): true
 * ({ some: false }): false
 * ```
 *
 * @example
 * ```ts
 * import { some, isSome, type Option } from "@askua/core/option";
 *
 * const a: Option<number> = some(1);
 * if (isSome(a)) {
 *   console.log(a.value); // number
 * }
 * ```
 */
export function isSome<T>(
  option: Option<T>,
): option is InferSome<typeof option, T> {
  return option.some;
}

/**
 * Represents an {@link Option} that contains no value.
 *
 * @example
 * ```ts
 * import { none, type None } from "@askua/core/option";
 *
 * const a: None = { some: false };
 * const b: None = none();
 * ```
 */
export interface None {
  /**
   * Always `false`. Discriminates {@link None} from {@link Some}.
   */
  readonly some: false;
}

/**
 * {@link None} with {@link OptionContext} methods.
 *
 * @example
 * ```ts
 * import { none, type NoneInstance } from "@askua/core/option";
 *
 * const a: NoneInstance<number> = none();
 * a.map((n) => n + 1); // NoneInstance<number>
 * ```
 */
export type NoneInstance<T> = OptionContext<T> & None;

/**
 * Infers {@link None} or {@link NoneInstance} based on the input {@link Option} type.
 *
 * @example
 * ```ts
 * import type { Option, OptionInstance, InferNone } from "@askua/core/option";
 *
 * type A = InferNone<Option<string>, number>;         // None
 * type B = InferNone<OptionInstance<string>, number>; // NoneInstance<number>
 * ```
 */
export type InferNone<O extends Option<unknown>, T> = O extends
  OptionContext<unknown> ? NoneInstance<T> : None;

/**
 * Creates a {@link NoneInstance} representing the absence of a value.
 *
 * Give the type of the missing value, as in `none<number>()`, when it cannot be
 * inferred from the context.
 *
 * ```test
 * (): Option({ some: false })
 * ```
 *
 * @example
 * ```ts
 * import { none, some } from "@askua/core/option";
 *
 * const a = none<number>();
 * const b = none<number>().or(() => some(0)); // some(0)
 * ```
 */
export function none<T>(): InferNone<OptionInstance<T>, T> {
  return new _.None();
}

/**
 * Type guard that checks if an {@link Option} is {@link None}.
 *
 * ```test
 * (none()): true
 * (some(1)): false
 * ({ some: false }): true
 * ({ some: true, value: 1 }): false
 * ```
 *
 * @example
 * ```ts
 * import { none, isNone, type Option } from "@askua/core/option";
 *
 * const a: Option<number> = none();
 * if (isNone(a)) {
 *   console.log("No value");
 * }
 * ```
 */
export function isNone<T>(
  option: Option<T>,
): option is InferNone<typeof option, T> {
  return !option.some;
}

/**
 * Union type of {@link Some}<T> | {@link None}.
 *
 * Use {@link isSome} or {@link isNone} for type narrowing,
 * or convert to {@link OptionInstance} for chainable methods.
 *
 * @example Plain object
 * ```ts
 * import type { Option } from "@askua/core/option";
 *
 * const a: Option<number> = { some: true, value: 1 };
 * const b: Option<number> = { some: false };
 *
 * if (a.some) {
 *   console.log(a.value);
 * }
 * ```
 *
 * @example Convert to OptionInstance
 * ```ts
 * import { Option, type OptionInstance } from "@askua/core/option";
 *
 * const plain: Option<number> = { some: true, value: 1 };
 * const instance: OptionInstance<number> = Option(plain);
 * ```
 */
export type Option<T> = Some<T> | None;

/**
 * Converts a plain {@link Option} to an {@link OptionInstance}.
 *
 * Call it to get the methods back on a plain object, e.g. after `JSON.parse`. It
 * only looks at the `some` property and does not validate the object.
 *
 * It is also the namespace of the functions in {@link OptionStatic}, such as
 * `Option.fromNullable` and `Option.and`.
 *
 * ```test
 * ({ some: true, value: 1 }): some(1)
 * ({ some: false }): none()
 * ```
 */
export const Option: OptionToInstance & OptionStatic = Object.assign(
  toInstance,
  {
    some,
    none,
    and: (...options: never[]) => and(options),
    or: (...options: never[]) => or(options),
    lazy,
    fromResult,
    fromNullable,
  } as never,
);

/**
 * Infers {@link Option} or {@link OptionInstance} based on the input type.
 *
 * @example
 * ```ts
 * import type { Option, OptionInstance, InferOption } from "@askua/core/option";
 *
 * type A = InferOption<Option<string>, number>;       // Option<number>
 * type B = InferOption<OptionInstance<string>, number>; // OptionInstance<number>
 * ```
 */
export type InferOption<O extends Option<unknown>, T> = O extends
  OptionInstance<unknown> ? OptionInstance<T> : Option<T>;

/**
 * {@link Option} with chainable {@link OptionContext} methods.
 *
 * @example
 * ```ts
 * import { some, type OptionInstance } from "@askua/core/option";
 *
 * const a: OptionInstance<number> = some(1);
 * const b = a
 *   .filter((n) => n > 0)
 *   .map((n) => n * 2)
 *   .unwrap(() => 0);
 * ```
 */
export type OptionInstance<T> = Option<T> & OptionContext<T>;

/**
 * WIP: a compact serialized form of {@link Option}.
 *
 * Nothing in this package produces or accepts it yet. `JSON.stringify` on an
 * {@link Option} gives the object form.
 *
 * @example
 * ```ts
 * JSON.stringify(some(1)); // '{"value":1,"some":true}'
 * JSON.stringify(none());  // '{"some":false}'
 * JSON.stringify([1]);     // '[1]'
 * JSON.stringify(0);       // '0'
 * ```
 */
export type SerializedOption<T> = [T] | 0;

/**
 * Callable signature for converting {@link Option} to {@link OptionInstance}.
 *
 * @example
 * ```ts
 * import { Option, some, type OptionInstance } from "@askua/core/option";
 *
 * const plain = { some: true, value: 1 } as const;
 * const instance: OptionInstance<number> = Option(plain);
 * ```
 */
export type OptionToInstance = {
  <T>(option: Some<T>): SomeInstance<T>;
  <T>(option: None): NoneInstance<T>;
  <T>(option: Option<T>): OptionInstance<T>;
};

type InferT<O extends Option<unknown>, T = never> = O extends Some<infer U>
  ? T | U
  : (O extends None ? T
    : (O extends Option<infer U> ? T | U : unknown));

type AndT<O extends Option<unknown>> = InferT<O>;

type OrT<O extends Option<unknown>, T> = InferT<O, T>;

/**
 * Chainable methods for {@link Option}.
 *
 * Provides `and`, `or`, `map`, `filter`, `tee`, `unwrap`, `lazy`, and `Iterable` support.
 *
 * @example
 * ```ts
 * import { some, none } from "@askua/core/option";
 *
 * const result = some(10)
 *   .filter((n) => n > 5)
 *   .map((n) => n * 2)
 *   .unwrap(() => 0); // 20
 *
 * const list = [...some(1), ...none(), ...some(2)]; // [1, 2]
 * ```
 */
export interface OptionContext<T>
  extends
    c.Context<T>,
    c.And<T>,
    c.Or<T>,
    c.Map<T>,
    c.Filter<T>,
    c.Tee<T>,
    c.Unwrap<T>,
    Iterable<T>,
    c.Lazy<T> {
  /**
   * Calls `fn` with the value and returns the {@link Option} it returns. Returns
   * {@link None} without calling `fn` on {@link None}.
   *
   * Use it to chain functions that return an {@link Option} themselves (known as
   * `flatMap` or `andThen` elsewhere). If `fn` returns a bare value, use `map`.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = some(1).and((n) => some(n + 1));
   * assertEquals(a, some(2));
   *
   * const b = none<number>().and((n) => some(n + 1));
   * assertEquals(b, none());
   * ```
   */
  and<U, O extends Option<U> = OptionInstance<U>>(
    fn: (value: T) => O,
  ): InferOption<O, AndT<O>>;

  /**
   * Returns itself on {@link Some}. On {@link None}, calls `fn` and returns the
   * {@link Option} it returns.
   *
   * Use it for a fallback that is an {@link Option}. For a bare value, use `unwrap`.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = some(1).or(() => some(2));
   * assertEquals(a, some(1));
   *
   * const b = none().or(() => some(2));
   * assertEquals(b, some(2));
   * ```
   */
  or<U, O extends Option<U> = OptionInstance<U>>(
    fn: () => O,
  ): InferOption<O, OrT<O, T>>;

  /**
   * Transforms the value with `fn` and wraps it in {@link Some} again. Returns
   * {@link None} without calling `fn` on {@link None}.
   *
   * The result is always wrapped: `fn` returning `null` gives `some(null)`, and `fn`
   * returning an {@link Option} gives a nested one. Use `and` for the latter.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = some(1).map((n) => n + 1);
   * assertEquals(a, some(2));
   *
   * const b = none<number>().map((n) => n + 1);
   * assertEquals(b, none());
   * ```
   */
  map<U>(fn: (value: T) => U): OptionInstance<U>;

  /**
   * Returns itself if `fn` returns `true` for the value, or else {@link None}. With a
   * type guard, the type of the value is narrowed.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = some(1).filter((n) => n > 0);
   * assertEquals(a, some(1));
   *
   * const b = some(0).filter((n) => n > 0);
   * assertEquals(b, none());
   *
   * const c: Option<1> = some(0).filter((n): n is 1 => n === 1);
   * assertEquals(c, none());
   * ```
   */
  filter<U extends T>(fn: (value: T) => value is U): OptionInstance<U>;
  /**
   * Returns itself if `fn` returns `true` for the value, or else {@link None}.
   */
  filter(fn: (value: T) => boolean): OptionInstance<T>;

  /**
   * Calls `fn` with the value for a side effect such as logging, and returns itself.
   * `fn` is not called on {@link None}, and its return value is ignored.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * let count = 0;
   * const a = some(1).tee((n) => { count += n; });
   * assertEquals(a, some(1));
   * assertEquals(count, 1);
   * ```
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * let count = 0;
   * const a = none<number>().tee((n) => { count += n; });
   * assertEquals(a, none());
   * assertEquals(count, 0);
   * ```
   */
  tee(fn: (value: T) => void): OptionInstance<T>;

  /**
   * Returns the value. On {@link None}, returns the result of `fn`, or throws if `fn`
   * is omitted.
   *
   * @example
   * ```ts
   * import { assertEquals, assertThrows } from "@std/assert";
   *
   * const a = some(1);
   * assertEquals(a.unwrap(), 1);
   *
   * const b = none();
   * assertEquals(b.unwrap(() => 0), 0);
   *
   * const c = none();
   * assertThrows(() => c.unwrap());
   * ```
   */
  unwrap<U>(fn: () => U): T | U;
  /**
   * Returns the value, or throws on {@link None}. Prefer `unwrap(fn)` unless the
   * value is known to be there.
   *
   * @throws {Error} when called on {@link None}
   */
  unwrap(): T;

  /**
   * Converts to an {@link OptionLazyContext}, whose methods accept callbacks that
   * return a `Promise`. Nothing runs until `eval()` is called. If the value itself is
   * a `Promise`, it is awaited first.
   *
   * @example to {@link OptionLazyContext}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await some(Promise.resolve(1)).lazy()
   *   .map((n) => n + 1)
   *   .eval();
   * assertEquals(a, some(2));
   *
   * const b = await some(1)
   *   .lazy()
   *   .map((n) => Promise.resolve(n + 1))
   *   .eval();
   * assertEquals(b, some(2));
   * ```
   */
  lazy(): OptionLazyContext<Awaited<T>, OptionInstance<Awaited<T>>>;

  /**
   * Returns `Some(value)` or `None`, for logging. Use `JSON.stringify` to serialize.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = some(1);
   * assertEquals(a.toString(), "Some(1)");
   *
   * const b = none();
   * assertEquals(b.toString(), "None");
   * ```
   */
  toString(): string;
}

type InferOptionLazy<
  O extends Option<unknown>,
  T,
  Eval extends Option<unknown>,
> = OptionLazyContext<
  T,
  O extends OptionContext<unknown>
    ? (Eval extends Option<unknown> ? OptionInstance<T> : Option<T>)
    : Option<T>
>;

/**
 * Lazy chainable methods for async {@link Option} operations.
 *
 * Operations are deferred until {@link OptionLazyContext.eval | eval()} is called.
 *
 * The methods are those of {@link OptionContext}, except that the callbacks may
 * return a `Promise`, which is awaited before the next operation. There is no
 * `unwrap` here: call it on the result, as in `(await lazy.eval()).unwrap()`.
 *
 * Each method adds the operation to the same object and returns it, so do not
 * branch from a stored lazy context. Create a new one for each chain.
 *
 * @example
 * ```ts
 * import { Option, some } from "@askua/core/option";
 *
 * const result = await Option.lazy(Promise.resolve(some(1)))
 *   .map((n) => Promise.resolve(n + 1))
 *   .filter((n) => n > 0)
 *   .eval(); // some(2)
 * ```
 */
export interface OptionLazyContext<
  T,
  Eval extends Option<T>,
> extends c.LazyContext<T>, c.And<T>, c.Or<T>, c.Map<T>, c.Filter<T>, c.Tee<T> {
  /**
   * Adds an operation that calls `andThen` with the value and continues with the
   * {@link Option} it returns. Skipped on {@link None}.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await some(Promise.resolve(1)).lazy()
   *   .and((n) => Promise.resolve(some(n + 1)))
   *   .eval();
   * assertEquals(a, some(2));
   *
   * const b = await Option.lazy(Promise.resolve(none() as Option<number>))
   *   .and((n) => Promise.resolve(some(n + 1)))
   *   .eval();
   * assertEquals(b, none());
   * ```
   */
  and<
    U,
    O extends Option<U> = OptionInstance<U>,
  >(andThen: (value: T) => OrPromise<O>): InferOptionLazy<O, AndT<O>, Eval>;

  /**
   * Adds an operation that calls `orElse` on {@link None} and continues with the
   * {@link Option} it returns. Skipped on {@link Some}.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await some(Promise.resolve(1)).lazy()
   *   .or(() => Promise.resolve(some(2)))
   *   .eval();
   * assertEquals(a, some(1));
   *
   * const b = await none().lazy()
   *   .or(() => Promise.resolve(some(2)))
   *   .eval();
   * assertEquals(b, some(2));
   * ```
   */
  or<
    U,
    O extends Option<U> = OptionInstance<U>,
  >(orElse: () => OrPromise<O>): InferOptionLazy<O, OrT<O, T>, Eval>;

  /**
   * Adds an operation that transforms the value with `fn`. Skipped on {@link None}.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await some(1).lazy()
   *   .map((n) => Promise.resolve(n + 1))
   *   .eval();
   * assertEquals(a, some(2));
   *
   * const n: OptionInstance<number> = none();
   * const b = await n.lazy()
   *   .map((n) => Promise.resolve(n + 1))
   *   .eval();
   * assertEquals(b, none());
   * ```
   */
  map<U>(
    fn: (value: T) => OrPromise<U>,
  ): InferOptionLazy<Eval, Awaited<U>, Eval>;

  /**
   * Adds an operation that turns {@link Some} into {@link None} unless `fn` returns
   * `true` for the value. With a type guard, the type of the value is narrowed.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await some(Promise.resolve(1)).lazy()
   *   .filter((n) => Promise.resolve(n > 0))
   *   .eval();
   * assertEquals(a, some(1));
   *
   * const b = await some(Promise.resolve(0)).lazy()
   *   .filter((n) => Promise.resolve(n > 0))
   *   .eval();
   * assertEquals(b, none());
   *
   * const c = await none<number>().lazy()
   *   .filter((n) => Promise.resolve(n > 0))
   *   .eval();
   * assertEquals(c, none());
   * ```
   */
  filter<U extends T>(
    fn: (value: T) => value is U,
  ): InferOptionLazy<Eval, U, Eval>;
  /**
   * Adds an operation that turns {@link Some} into {@link None} unless `fn` returns,
   * or resolves to, `true` for the value.
   */
  filter(fn: (value: T) => OrPromise<boolean>): InferOptionLazy<Eval, T, Eval>;

  /**
   * Adds an operation that calls `callback` with the value for a side effect. A
   * returned `Promise` is awaited. Skipped on {@link None}.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * let count = 0;
   * const a = await some(Promise.resolve(1)).lazy()
   *   .tee((n) => { count += n; })
   *   .eval();
   * assertEquals(a, some(1));
   * assertEquals(count, 1);
   * ```
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * let count = 0;
   * const a = await none<number>().lazy()
   *   .tee((n) => { count += n; })
   *   .eval();
   * assertEquals(a, none());
   * assertEquals(count, 0);
   * ```
   */
  tee(callback: (value: T) => OrPromise<void>): InferOptionLazy<Eval, T, Eval>;

  /**
   * Runs the operations in order and resolves to the resulting {@link Option}.
   *
   * The promise rejects if a callback throws or rejects; it does not become
   * {@link None}. Calling `eval()` again runs the operations again.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const option = await some(1).lazy()
   *   .map((n) => Promise.resolve(n + 1))
   *   .eval();
   * assertEquals(option, some(2));
   * ```
   */
  eval(): Promise<Eval>;

  /**
   * Returns the source and the pending operations as a string, for debugging.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = some(1).lazy();
   * assertEquals(
   *   a.toString(),
   *   "Lazy<Some(1)>",
   * );
   *
   * const n: OptionInstance<number> = none();
   * const b = n.lazy().map((n) => n * 100).or(() => some(0));
   * assertEquals(
   *   b.toString(),
   *   "Lazy<None.map((n)=>n * 100).or(()=>some(0))>",
   * );
   * ```
   */
  toString(): string;
}

/**
 * Static methods available on the {@link Option} namespace.
 *
 * @example
 * ```ts
 * import { Option, some, none } from "@askua/core/option";
 *
 * Option.some(1);           // same as some(1)
 * Option.none();            // same as none()
 * Option.and(some(1), () => some(2)); // some([1, 2])
 * Option.or(none(), () => some(1));   // some(1)
 * Option.fromNullable(null);          // none()
 * ```
 */
export type OptionStatic = {
  /**
   * Same as the function {@link some}.
   *
   * @example {@link OptionStatic.some}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * assertEquals(Option.some(1), some(1));
   * ```
   */
  some: typeof some;

  /**
   * Same as the function {@link none}.
   *
   * @example {@link OptionStatic.none}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * assertEquals(Option.none(), none());
   * ```
   */
  none: typeof none;

  /**
   * Combines options into one: {@link Some} of a tuple of all values if every
   * argument is {@link Some}, or else {@link None}.
   *
   * Each argument is an {@link Option}, a `Promise` of one, or a function that
   * returns either. They are evaluated in order, one after another, and functions
   * after the one that decides the result are not called.
   *
   * If any argument is async, use `await` on the return value and not `.then()`:
   * it is typed as a `Promise`, but is the plain result when an earlier argument
   * already decides it.
   *
   * Not to be confused with the method `and`, which passes the value to a callback.
   * The functions here take no arguments.
   *
   * @example sync {@link OptionStatic.and}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = Option.and(
   *   some(1),
   *   () => some(2),
   *   some(3),
   *   () => some(4),
   * );
   * assertEquals(a, some([1, 2, 3, 4]));
   *
   * const b = Option.and(
   *   some(1),
   *   () => some(2),
   *   some(3),
   *   () => none(),
   * );
   * assertEquals(b, none());
   * ```
   *
   * @example async {@link OptionStatic.and}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await Option.and(
   *   some(1),
   *   () => some(2),
   *   Promise.resolve(some(3)),
   *   () => Promise.resolve(some(4)),
   * );
   * assertEquals(a, some([1, 2, 3, 4]));
   *
   * const b = await Option.and(
   *   some(1),
   *   () => some(2),
   *   Promise.resolve(some(3)),
   *   () => Promise.resolve(none()),
   * );
   * assertEquals(b, none());
   * ```
   */
  and<
    T extends {
      [K in keyof Args]: InferReturnTypeOr<Args[K]> extends infer O
        ? (Awaited<O> extends Option<infer T> ? T : unknown)
        : unknown;
    },
    Fn extends OrFunction<OrPromise<Option<T[number]>>>,
    Args extends NonEmptyArray<Fn>,
  >(
    ...args: Args
  ): InferReturnTypeOr<Args[number]> extends infer O
    ? (Extract<O, Promise<unknown>> extends never
      ? (O extends Option<unknown> ? InferOption<O, T> : unknown)
      : Promise<
        (Awaited<O> extends Option<unknown> ? InferOption<Awaited<O>, T>
          : unknown)
      >)
    : unknown;

  /**
   * Returns the first {@link Some} among the arguments, or {@link None} if there is
   * none.
   *
   * Each argument is an {@link Option}, a `Promise` of one, or a function that
   * returns either. They are evaluated in order, one after another, and functions
   * after the one that decides the result are not called.
   *
   * If any argument is async, use `await` on the return value and not `.then()`:
   * it is typed as a `Promise`, but is the plain result when an earlier argument
   * already decides it.
   *
   * @example sync {@link OptionStatic.or}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = Option.or(
   *   some(1),
   *   () => some(2),
   *   some(3),
   *   () => some(4),
   * );
   * assertEquals(a, some(1));
   *
   * const b = Option.or(
   *   none(),
   *   () => none(),
   *   none(),
   *   () => some(4),
   * );
   * assertEquals(b, some(4));
   * ```
   *
   * @example async {@link OptionStatic.or}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await Option.or(
   *   some(1),
   *   () => some(2),
   *   Promise.resolve(some(3)),
   *   () => Promise.resolve(some(4)),
   * );
   * assertEquals(a, some(1));
   *
   * const b = await Option.or(
   *   none(),
   *   () => none(),
   *   Promise.resolve(none()),
   *   () => Promise.resolve(some(4)),
   * );
   * assertEquals(b, some(4));
   * ```
   */
  or<
    T extends {
      [K in keyof Args]: InferReturnTypeOr<Args[K]> extends infer O
        ? (Awaited<O> extends None ? never
          : (Awaited<O> extends Option<infer T> ? T : unknown))
        : unknown;
    }[number],
    Fn extends OrFunction<OrPromise<Option<T>>>,
    Args extends NonEmptyArray<Fn>,
  >(
    ...args: Args
  ): InferReturnTypeOr<Args[number]> extends infer O
    ? (Extract<O, Promise<unknown>> extends never
      ? (O extends Option<unknown> ? InferOption<O, T> : unknown)
      : Promise<
        (Awaited<O> extends Option<unknown> ? InferOption<Awaited<O>, T>
          : unknown)
      >)
    : unknown;

  /**
   * Starts an {@link OptionLazyContext} from an {@link Option}, a `Promise` of one, or
   * a function that returns either. A function is not called until `eval()`.
   *
   * Use it when the option itself comes from an async function. If you already have an
   * instance, `option.lazy()` does the same.
   *
   * @example {@link OptionStatic.lazy} to {@link OptionLazyContext}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await Option.lazy(Promise.resolve(some(1)))
   *   .map((n) => Promise.resolve(n + 1))
   *   .eval();
   * assertEquals(a, some(2));
   * ```
   */
  lazy<
    T,
    Fn extends OrFunction<OrPromise<Option<T>>> = OrFunction<
      OrPromise<OptionInstance<T>>
    >,
  >(
    option: Fn,
  ): InferReturnTypeOr<Fn> extends infer O
    ? (Awaited<O> extends Option<infer T>
      ? OptionLazyContext<T, InferOption<Awaited<O>, T>>
      : unknown)
    : unknown;

  /**
   * Converts a {@link Result} to an {@link Option}: {@link Ok} becomes {@link Some}
   * with the same value, and {@link Err} becomes what `orElse` returns.
   *
   * **Throws on {@link Err} if `orElse` is omitted**; it does not return {@link None}.
   * Pass `() => none()` to discard the error.
   *
   * @throws {Error} when result is Err and no orElse function provided
   *
   * @example from {@link Ok}
   * ```ts
   * import { assertEquals, assertThrows } from "@std/assert";
   * import { ok } from "@askua/core/result";
   *
   * const a = Option.fromResult(ok(1));
   * assertEquals(a, some(1));
   * ```
   *
   * @example from {@link Err} with `orElse`
   * ```ts
   * import { assertEquals, assertThrows } from "@std/assert";
   * import { err } from "@askua/core/result";
   *
   * const a = Option.fromResult(err(new Error("Error")), (e) => {
   *   assertEquals(e, new Error("Error"));
   *   return none();
   * });
   * assertEquals(a, none());
   * ```
   *
   * @example from {@link Err} without `orElse`
   * ```ts
   * import { assertEquals, assertThrows } from "@std/assert";
   * import { err } from "@askua/core/result";
   *
   * const result = err(new Error("Error"));
   * assertThrows(() => Option.fromResult(result));
   * ```
   */
  fromResult<T>(result: Ok<T>): SomeInstance<T>;
  /**
   * Converts {@link Err} to the {@link Option} returned by `orElse`, which receives the error.
   */
  fromResult<T, E, O extends Option<T> = OptionInstance<T>>(
    result: Err<E>,
    orElse: (e: E) => O,
  ): ReturnType<typeof orElse>;
  /**
   * Throws, because there is no `orElse` to handle the {@link Err}.
   *
   * @throws {Error} always, with the error as `cause`
   */
  fromResult<E>(result: Err<E>): void;
  /**
   * Converts {@link Ok} to {@link Some}, and {@link Err} to the {@link Option} returned
   * by `orElse`, which receives the error.
   */
  fromResult<T, E, O extends Option<T> = OptionInstance<T>>(
    result: Result<T, E>,
    orElse: (e: E) => O,
  ): OptionInstance<T> | ReturnType<typeof orElse>;
  /**
   * Converts {@link Ok} to {@link Some}, and throws on {@link Err}. Pass `orElse` to
   * handle the error instead.
   *
   * @throws {Error} when the result is {@link Err}, with the error as `cause`
   */
  fromResult<T, E>(result: Result<T, E>): OptionInstance<T> | void;

  /**
   * Converts `null` and `undefined` to {@link None}, and any other value to
   * {@link Some}. Other falsy values such as `0`, `""` and `false` are {@link Some}.
   *
   * @example from non-nullable value
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = Option.fromNullable(1);
   * assertEquals(a, some(1));
   * ```
   *
   * @example from `null`
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = Option.fromNullable(null);
   * assertEquals(a, none());
   * ```
   *
   * @example from `undefined`
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const c = Option.fromNullable(undefined);
   * assertEquals(c, none());
   * ```
   */
  fromNullable<T>(value: NonNullable<T>): SomeInstance<T>;
  /**
   * Converts `null` or `undefined` to {@link None}.
   */
  fromNullable<T>(value: null | undefined): NoneInstance<T>;
  /**
   * Converts a value that may be `null` or `undefined` to an {@link Option}.
   */
  fromNullable<T>(value: T | null | undefined): OptionInstance<T>;
};

/** @internal */
function toInstance<T>(option: Option<T>): OptionInstance<T> {
  return (option.some ? some(option.value) : none() as never);
}

/** @internal */
function and<T>(
  options: OrFunction<OrPromise<Option<T>>>[],
  i: number = 0,
  values: T[] = new Array(options.length),
): OrPromise<Option<T[]>> {
  for (; i < options.length; i++) {
    const fn = options[i];
    const option = typeof fn === "function" ? fn() : fn;

    if (option instanceof Promise) {
      return option.then((option) => {
        if (!option.some) {
          return option;
        }

        values[i] = option.value;
        return and(options, i + 1, values);
      });
    }

    if (!option.some) {
      return option;
    }
    values[i] = option.value;
  }

  return some(values);
}

/** @internal */
function or<T>(
  options: OrFunction<OrPromise<Option<T>>>[],
  last?: OrPromise<Option<T>>,
): OrPromise<Option<T>> {
  for (let i = 0; i < options.length; i++) {
    const fn = options[i];
    last = typeof fn === "function" ? fn() : fn;

    if (last instanceof Promise) {
      return last.then((last) => {
        if (last.some) return last;

        return or(options.slice(i + 1), last);
      });
    }

    if (last.some) return last;
  }

  return last!;
}

/** @internal */
function lazy<T>(
  option: OrFunction<OrPromise<Option<T>>>,
): OptionLazyContext<T, Option<T>> {
  return new _.OptionLazy(option);
}

/** @internal */
function fromResult<T, E>(
  result: Result<T, E>,
  orElse?: (e: E) => OptionInstance<T>,
): OptionInstance<T> {
  if (result.ok) return some(result.value);
  if (orElse) return orElse(result.error);
  throw new Error(
    "Option.fromResult: no value and no orElse function provided",
    {
      cause: result.error,
    },
  );
}

/** @internal */
function fromNullable<T>(value: T | null | undefined): OptionInstance<T> {
  if (value === null || value === undefined) return none<T>();
  return some(value);
}
