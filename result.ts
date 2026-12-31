/**
 * Result type represented as plain objects for JSON serialization compatibility.
 *
 * This module provides {@link Result}<T, E> = {@link Ok}<T> | {@link Err}<E>,
 * and {@link ResultInstance}<T, E> with chainable methods.
 *
 * ## Plain objects and instances
 *
 * - {@link Result}<T, E> is the plain data: `{ ok: true, value: T }` or
 *   `{ ok: false, error: E }`. It has no methods. Use it for data that crosses a
 *   boundary, such as JSON.
 * - {@link ResultInstance}<T, E> is the same data with the methods below.
 *   {@link ok}, {@link err} and `Result.*` return instances.
 * - An instance is assignable to `Result<T, E>`. To go the other way, call
 *   `Result(plain)`, e.g. after `JSON.parse`, which drops the methods.
 *
 * `E` defaults to `Error`, but can be any type.
 *
 * ## Methods
 *
 * | method                 | on {@link Ok}                                    | on {@link Err}           |
 * | ---------------------- | ------------------------------------------------ | ------------------------ |
 * | `.map(fn)`             | `ok(fn(value))`                                  | itself                   |
 * | `.and(fn)`             | `fn(value)`, which returns a `Result`            | itself                   |
 * | `.or(fn)`              | itself                                           | `fn(error)`, a `Result`  |
 * | `.filter(isOk, onErr)` | itself if `isOk(value)`, or `err(onErr(value))`  | itself                   |
 * | `.filter(isOk)`        | itself if `isOk(value)`, or else `err(value)`    | itself                   |
 * | `.tee(fn)`             | calls `fn(value)`, returns itself                | itself                   |
 * | `.unwrap(fn)`          | `value`                                          | `fn(error)`              |
 * | `.unwrap()`            | `value`                                          | throws                   |
 * | `.lazy()` … `.eval()`  | the same methods with async callbacks            | the same                 |
 *
 * There is no method to map only the error: use `.or((e) => err(toOther(e)))`.
 *
 * To create or combine results, see {@link ResultStatic}: `Result.try`,
 * `Result.fromOption`, `Result.and`, `Result.or` and `Result.lazy`.
 *
 * Exceptions are caught only by `Result.try`, not in the callbacks of the methods.
 *
 * ## Why Object-based?
 *
 * Object-based representation allows seamless JSON serialization between server and browser:
 *
 * ```ts
 * import { Result } from "@askua/core/result";
 *
 * const json = '{"ok":true,"value":1}';
 * const result: Result<number, string> = JSON.parse(json);
 * if (result.ok) {
 *   console.log(result.value); // 1
 * }
 *
 * Result(result).map((n) => n + 1); // ok(2)
 * ```
 *
 * `JSON.stringify` turns an `Error` into `{}`. If a result is sent as JSON, use a
 * serializable error such as a string or a plain object.
 *
 * @example Basic usage
 * ```ts
 * import { ok } from "@askua/core/result";
 *
 * const value = ok(Math.random())
 *   .filter((n) => n >= 0.5, (n) => new Error(`too small: ${n}`))
 *   .map((n) => n.toFixed(2))
 *   .unwrap(() => "0.00");
 * ```
 *
 * @example Return a Result from a function
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { err, ok, type ResultInstance } from "@askua/core/result";
 *
 * function parse(text: string): ResultInstance<number, string> {
 *   const n = Number(text);
 *   return Number.isNaN(n) ? err(`not a number: ${text}`) : ok(n);
 * }
 *
 * assertEquals(parse("1").map((n) => n + 1), ok(2));
 * assertEquals(parse("a").map((n) => n + 1), err("not a number: a"));
 * ```
 *
 * @example Catch exceptions and convert the error
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { err, Result } from "@askua/core/result";
 *
 * const result = Result.try(() => new URL("invalid"))
 *   .map((url) => url.host)
 *   .or(() => err("not a URL"));
 *
 * assertEquals(result, err("not a URL"));
 * ```
 *
 * @example Async operations with lazy
 * ```ts
 * import { Result, ok } from "@askua/core/result";
 *
 * const result = await Result.lazy(Promise.resolve(ok(1)))
 *   .map((n) => n + 1)
 *   .eval();
 * ```
 *
 * @module
 */

import type * as c from "./context.ts";
import type { None, Option, Some } from "./option.ts";
import type {
  InferReturnTypeOr,
  NonEmptyArray,
  OrFunction,
  OrPromise,
} from "./types.ts";
import * as _ from "./internal/result.ts";

/**
 * Represents a {@link Result} that contains a success value.
 *
 * @example
 * ```ts
 * import { ok, type Ok } from "@askua/core/result";
 *
 * const a: Ok<number> = { ok: true, value: 1 };
 * const b: Ok<number> = ok(1);
 * ```
 */
export interface Ok<T> {
  /**
   * Always `true`. Discriminates {@link Ok} from {@link Err}.
   */
  readonly ok: true;
  /**
   * The success value.
   */
  readonly value: T;
}

/**
 * {@link Ok} with {@link ResultContext} methods.
 *
 * @example
 * ```ts
 * import { ok, type OkInstance } from "@askua/core/result";
 *
 * const a: OkInstance<number> = ok(1);
 * a.map((n) => n + 1);
 * ```
 */
export type OkInstance<T, E = Error> = Ok<T> & ResultContext<T, E>;

/**
 * Infers {@link Ok} or {@link OkInstance} based on the input {@link Result} type.
 *
 * @example
 * ```ts
 * import type { Result, ResultInstance, InferOk } from "@askua/core/result";
 *
 * type A = InferOk<Result<string, Error>, number, Error>;       // Ok<number>
 * type B = InferOk<ResultInstance<string, Error>, number, Error>; // OkInstance<number, Error>
 * ```
 */
export type InferOk<R extends Result<unknown, unknown>, T, E> = R extends
  ResultContext<unknown, unknown> ? OkInstance<T, E> : Ok<T>;

/**
 * Creates an {@link OkInstance} containing the given value.
 *
 * ```test
 * (1): Result({ ok: true, value: 1 })
 * (null): Result({ ok: true, value: null })
 * ```
 *
 * @example
 * ```ts
 * import { ok } from "@askua/core/result";
 *
 * const a = ok(1);
 * const b = ok(1).map((n) => n + 1); // ok(2)
 * ```
 */
export function ok<T, E = never>(
  value: T,
): OkInstance<T, E> {
  return new _.Ok(value);
}

/**
 * Type guard that checks if a {@link Result} is {@link Ok}.
 *
 * ```test
 * (ok(1)): true
 * (err("is error")): false
 * ({ ok: true, value: 1 }): true
 * ({ ok: false, error: "is error" }): false
 * ```
 *
 * @example
 * ```ts
 * import { ok, isOk, type Result } from "@askua/core/result";
 *
 * const a: Result<number> = ok(1);
 * if (isOk(a)) {
 *   console.log(a.value); // number
 * }
 * ```
 */
export function isOk<T, E>(
  result: Result<T, E>,
): result is InferOk<typeof result, T, E> {
  return result.ok;
}

/**
 * Represents a {@link Result} that contains an error.
 *
 * @example
 * ```ts
 * import { err, type Err } from "@askua/core/result";
 *
 * const a: Err<string> = { ok: false, error: "is error" };
 * const b: Err<string> = err("is error");
 * ```
 */
export interface Err<E> {
  /**
   * Always `false`. Discriminates {@link Err} from {@link Ok}.
   */
  readonly ok: false;
  /**
   * The error. Any type, not only `Error`.
   */
  readonly error: E;
}

/**
 * {@link Err} with {@link ResultContext} methods.
 *
 * @example
 * ```ts
 * import { err, type ErrInstance } from "@askua/core/result";
 *
 * const a: ErrInstance<number, string> = err("is error");
 * a.map((n) => n + 1);
 * ```
 */
export type ErrInstance<T = never, E = Error> = Err<E> & ResultContext<T, E>;

/**
 * Infers {@link Err} or {@link ErrInstance} based on the input {@link Result} type.
 *
 * @example
 * ```ts
 * import type { Result, ResultInstance, InferErr } from "@askua/core/result";
 *
 * type A = InferErr<Result<number, string>, number, string>;       // Err<string>
 * type B = InferErr<ResultInstance<number, string>, number, string>; // ErrInstance<number, string>
 * ```
 */
export type InferErr<R extends Result<unknown, unknown>, T, E> = R extends
  ResultContext<unknown, unknown> ? ErrInstance<T, E> : Err<E>;

/**
 * Creates an {@link ErrInstance} containing the given error. It does not throw.
 *
 * The first type parameter is the type of the success value, as in
 * `err<number, string>("is error")`. Give both when they cannot be inferred from
 * the context.
 *
 * ```test
 * ("is error"): Result({ ok: false, error: "is error" })
 * ```
 *
 * @example
 * ```ts
 * import { err, ok } from "@askua/core/result";
 *
 * const a = err(new Error("error"));
 * const b = err<number>(new Error("error")).or(() => ok(0)); // ok(0)
 * ```
 */
export function err<T = never, E = Error>(
  error: E,
): ErrInstance<T, E> {
  return new _.Err(error);
}

/**
 * Type guard that checks if a {@link Result} is {@link Err}.
 *
 * ```test
 * (err("is error")): true
 * (ok(1)): false
 * ({ ok: false, error: "is error" }): true
 * ({ ok: true, value: 1 }): false
 * ```
 *
 * @example
 * ```ts
 * import { err, isErr, type Result } from "@askua/core/result";
 *
 * const a: Result<number> = err(new Error("error"));
 * if (isErr(a)) {
 *   console.log(a.error); // Error
 * }
 * ```
 */
export function isErr<T, E>(
  result: Result<T, E>,
): result is InferErr<typeof result, T, E> {
  return !result.ok;
}

/**
 * Union type of {@link Ok}<T> | {@link Err}<E>. `E` defaults to `Error`.
 *
 * Use {@link isOk} or {@link isErr} for type narrowing,
 * or convert to {@link ResultInstance} for chainable methods.
 *
 * @example Plain Object
 * ```ts
 * import type { Result } from "@askua/core/result";
 *
 * const a: Result<number> = { ok: true, value: 1 };
 * const b: Result<number> = { ok: false, error: new Error("error") };
 * ```
 *
 * @example Converted to Instance
 * ```ts
 * import { Result, type ResultInstance } from "@askua/core/result";
 *
 * const plain: Result<number> = { ok: true, value: 1 };
 * const instance: ResultInstance<number> = Result(plain);
 * ```
 */
export type Result<T, E = Error> = Ok<T> | Err<E>;

/**
 * Converts a plain {@link Result} to a {@link ResultInstance}.
 *
 * Call it to get the methods back on a plain object, e.g. after `JSON.parse`. It
 * only looks at the `ok` property and does not validate the object.
 *
 * It is also the namespace of the functions in {@link ResultStatic}, such as
 * `Result.try` and `Result.and`.
 *
 * ```test
 * ({ ok: true, value: 1 }): ok(1)
 * ({ ok: false, error: "is error" }): err("is error")
 * ```
 */
export const Result: ResultToInstance & ResultStatic = Object.assign(
  toInstance,
  {
    ok,
    err,
    and: (...results: never[]) => and(results),
    or: (...results: never[]) => or(results),
    lazy,
    fromOption,
    try: tryCatch,
  } as never,
);

/**
 * Infers {@link Result} or {@link ResultInstance} based on the input type.
 *
 * @example
 * ```ts
 * import type { Result, ResultInstance, InferResult } from "@askua/core/result";
 *
 * type A = InferResult<Result<unknown, unknown>, number, string>;       // Result<number, string>
 * type B = InferResult<ResultInstance<unknown, unknown>, number, string>; // ResultInstance<number, string>
 * ```
 */
export type InferResult<R extends Result<unknown, unknown>, T, E> = R extends
  ResultInstance<unknown, unknown> ? ResultInstance<T, E> : Result<T, E>;

/**
 * {@link Result} with chainable {@link ResultContext} methods.
 *
 * @example
 * ```ts
 * import { ok, type ResultInstance } from "@askua/core/result";
 *
 * const a: ResultInstance<number> = ok(1);
 * const b = a
 *   .filter((n) => n > 0, () => new Error("not positive"))
 *   .map((n) => n + 1)
 *   .unwrap(() => 0);
 * ```
 */
export type ResultInstance<T, E = Error> = Result<T, E> & ResultContext<T, E>;

/**
 * WIP: a compact serialized form of {@link Result}.
 *
 * Nothing in this package produces or accepts it yet. `JSON.stringify` on a
 * {@link Result} gives the object form.
 *
 * @example
 * ```ts
 * JSON.stringify(ok(1));           // '{"value":1,"ok":true}'
 * JSON.stringify(err("is error")); // '{"error":"is error","ok":false}'
 * JSON.stringify([0, 1]);          // '[0,1]'
 * JSON.stringify([1, "is error"]); // '[1,"is error"]'
 * ```
 */
export type SerializedResult<T, E> = [1, T] | [0, E];

/**
 * Callable signature for converting {@link Result} to {@link ResultInstance}.
 *
 * @example
 * ```ts
 * import { Result, ok, type ResultInstance } from "@askua/core/result";
 *
 * const plain = { ok: true, value: 1 } as const;
 * const instance: ResultInstance<number> = Result(plain);
 * ```
 */
export type ResultToInstance = {
  <T, E = never>(ok: Ok<T>): OkInstance<T, E>;
  <T, E>(err: Err<E>): ErrInstance<T, E>;
  <T, E>(result: Result<T, E>): ResultInstance<T, E>;
};

type InferT<R extends Result<unknown, unknown>, T = never> = R extends
  Ok<infer U> ? T | U
  : (R extends Err<unknown> ? T
    : (R extends Result<infer U, unknown> ? T | U : unknown));

type InferE<R extends Result<unknown, unknown>, E = never> = R extends
  Ok<unknown> ? E
  : (R extends Err<infer F> ? E | F
    : (R extends Result<unknown, infer F> ? E | F : E));

type AndT<R extends Result<unknown, unknown>> = InferT<R>;
type AndE<R extends Result<unknown, unknown>, E> = InferE<R, E>;

type OrT<R extends Result<unknown, unknown>, T> = InferT<R, T>;
type OrE<R extends Result<unknown, unknown>> = InferE<R>;

/**
 * Chainable methods for {@link Result}.
 *
 * Provides `and`, `or`, `map`, `filter`, `tee`, `unwrap`, and `lazy` support.
 *
 * @example
 * ```ts
 * import { ok, err } from "@askua/core/result";
 *
 * const result = ok(10)
 *   .filter((n) => n > 5, () => new Error("too small"))
 *   .map((n) => n * 2)
 *   .unwrap(() => 0); // 20
 * ```
 */
export interface ResultContext<T, E>
  extends
    c.Context<T>,
    c.And<T>,
    c.Or<T>,
    c.Map<T>,
    c.Filter<T>,
    c.Tee<T>,
    c.Unwrap<T>,
    c.Lazy<T> {
  /**
   * Calls `fn` with the value and returns the {@link Result} it returns. Returns
   * itself without calling `fn` on {@link Err}.
   *
   * Use it to chain functions that return a {@link Result} themselves (known as
   * `flatMap` or `andThen` elsewhere). If `fn` returns a bare value, use `map`.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = ok(1).and((n) => ok(n + 1));
   * assertEquals(a, ok(2));
   *
   * const b = err<number, string>("error").and((n) => ok(n + 1));
   * assertEquals(b, err("error"));
   * ```
   */
  and<
    U,
    F,
    R extends Result<U, F> = ResultInstance<U, F>,
  >(
    fn: (value: T) => R,
  ): InferResult<R, AndT<R>, AndE<R, E>>;

  /**
   * Returns itself on {@link Ok}. On {@link Err}, calls `fn` with the error and
   * returns the {@link Result} it returns.
   *
   * Use it to recover with `ok(...)`, or to convert the error with `err(...)`. For a
   * bare fallback value, use `unwrap`.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = ok(1).or(() => ok(2));
   * assertEquals(a, ok(1));
   *
   * const b = err("error").or(() => ok(2));
   * assertEquals(b, ok(2));
   * ```
   */
  or<U, F, R extends Result<U, F> = ResultInstance<U, F>>(
    fn: (error: E) => R,
  ): InferResult<R, OrT<R, T>, OrE<InferE<R> extends never ? Result<T, E> : R>>;

  /**
   * Transforms the value with `fn` and wraps it in {@link Ok} again. Returns itself
   * without calling `fn` on {@link Err}.
   *
   * The result is always wrapped: `fn` returning a {@link Result} gives a nested one.
   * Use `and` for that.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = ok(1).map((n) => n + 1);
   * assertEquals(a, ok(2));
   *
   * const b = err<number, string>("error").map((n) => n + 1);
   * assertEquals(b, err("error"));
   * ```
   */
  map<U>(fn: (value: T) => U): ResultInstance<U, E>;

  /**
   * Returns itself if `isOk` returns `true` for the value, or else {@link Err}.
   *
   * The error is the result of `onErr`, or **the value itself if `onErr` is omitted**.
   * With a type guard, the type of the value is narrowed. Returns itself without
   * calling anything on {@link Err}.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = ok(1).filter((n) => n > 0);
   * assertEquals(a, ok(1));
   *
   * const b = ok(1).filter((n) => n > 0, () => "error");
   * assertEquals(b, ok(1));
   *
   * const c = ok(0).filter((n) => n > 0);
   * assertEquals(c, err(0));
   *
   * const d = ok(0).filter((n) => n > 0, () => "error");
   * assertEquals(d, err("error"));
   *
   * const e = err<number, string>("error").filter((n) => n > 0);
   * assertEquals(e, err("error"));
   * ```
   */
  filter<U extends T>(isOk: (value: T) => value is U): ResultInstance<U, T | E>;
  /**
   * Returns itself, narrowed by the type guard `isOk`, or else {@link Err} with the
   * result of `onErr`.
   */
  filter<U extends T, F>(
    isOk: (value: T) => value is U,
    onErr: (value: T) => F,
  ): ResultInstance<U, E | F>;
  /**
   * Returns itself if `isOk` returns `true` for the value, or else {@link Err} with
   * the value itself as the error.
   */
  filter(isOk: (value: T) => boolean): ResultInstance<T, T | E>;
  /**
   * Returns itself if `isOk` returns `true` for the value, or else {@link Err} with
   * the result of `onErr`.
   */
  filter<F>(
    isOk: (value: T) => boolean,
    onErr: (value: T) => F,
  ): ResultInstance<T, E | F>;

  /**
   * Calls `callback` with the value for a side effect such as logging, and returns
   * itself. `callback` is not called on {@link Err}, and its return value is ignored.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * let count = 0;
   * const a = ok(1).tee((n) => { count += 1; });
   * assertEquals(a, ok(1));
   * assertEquals(count, 1);
   * ```
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * let count = 0;
   * const b = err("error").tee((n) => { count += 1; });
   * assertEquals(b, err("error"));
   * assertEquals(count, 0);
   * ```
   */
  tee(callback: (value: T) => void): ResultInstance<T, E>;

  /**
   * Returns the value. On {@link Err}, returns the result of `orElse`, which receives
   * the error, or throws if `orElse` is omitted.
   *
   * @example
   * ```ts
   * import { assertEquals, assertThrows } from "@std/assert";
   *
   * const a = ok(1);
   * assertEquals(a.unwrap(), 1);
   *
   * const b = err("error");
   * assertEquals(b.unwrap(() => 0), 0);
   *
   * const c = err("error");
   * assertThrows(() => c.unwrap());
   * ```
   */
  unwrap<U>(orElse: (error: E) => U): T | U;
  /**
   * Returns the value, or throws on {@link Err}. Prefer `unwrap(orElse)` unless the
   * result is known to be {@link Ok}.
   *
   * @throws {Error} when called on {@link Err}: the error itself if it is an `Error`,
   * or else a new `Error` with the error as its message
   */
  unwrap(): T;

  /**
   * Converts to a {@link ResultLazyContext}, whose methods accept callbacks that
   * return a `Promise`. Nothing runs until `eval()` is called. If the value itself is
   * a `Promise`, it is awaited first.
   *
   * @example to {@link ResultLazyContext}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await ok(1)
   *   .lazy()
   *   .map((n) => Promise.resolve(n + 1))
   *   .eval();
   * assertEquals(a, ok(2));
   *
   * const b = await ok(Promise.resolve(1))
   *   .lazy()
   *   .map((n) => Promise.resolve(n + 1))
   *   .eval();
   * assertEquals(b, ok(2));
   * ```
   */
  lazy(): ResultLazyContext<Awaited<T>, E, ResultInstance<Awaited<T>, E>>;

  /**
   * Returns `Ok(value)` or `Err(error)`, for logging. Use `JSON.stringify` to
   * serialize.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = ok("is ok");
   * assertEquals(a.toString(), "Ok(is ok)");
   *
   * const b = err("is error");
   * assertEquals(b.toString(), "Err(is error)");
   * ```
   */
  toString(): string;
}

type InferResultLazy<
  R extends Result<unknown, unknown>,
  T,
  E,
  Eval extends Result<unknown, unknown>,
> = ResultLazyContext<
  T,
  E,
  R extends ResultContext<unknown, unknown>
    ? (Eval extends ResultContext<unknown, unknown> ? ResultInstance<T, E>
      : Result<T, E>)
    : Result<T, E>
>;

/**
 * Lazy chainable methods for async {@link Result} operations.
 *
 * Operations are deferred until {@link ResultLazyContext.eval | eval()} is called.
 *
 * The methods are those of {@link ResultContext}, except that the callbacks may
 * return a `Promise`, which is awaited before the next operation. There is no
 * `unwrap` here: call it on the result, as in `(await lazy.eval()).unwrap()`.
 *
 * Each method adds the operation to the same object and returns it, so do not
 * branch from a stored lazy context. Create a new one for each chain.
 *
 * @example
 * ```ts
 * import { Result, ok } from "@askua/core/result";
 *
 * const result = await Result.lazy(Promise.resolve(ok(1)))
 *   .map((n) => Promise.resolve(n + 1))
 *   .filter((n) => n > 0)
 *   .eval(); // ok(2)
 * ```
 */
export interface ResultLazyContext<
  T,
  E,
  Eval extends Result<T, E> = ResultInstance<T, E>,
> extends c.LazyContext<T>, c.And<T>, c.Or<T>, c.Map<T>, c.Filter<T>, c.Tee<T> {
  /**
   * Adds an operation that calls `andThen` with the value and continues with the
   * {@link Result} it returns. Skipped on {@link Err}.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await ok(1).lazy()
   *   .and((n) => Promise.resolve(ok(n + 1)))
   *   .eval();
   * assertEquals(a, ok(2));
   *
   * const e: ResultInstance<number, string> = err("error");
   * const b = await e.lazy()
   *   .and((n) => Promise.resolve(ok(n + 1)))
   *   .eval();
   * assertEquals(b, err("error"));
   * ```
   */
  and<
    U,
    F,
    R extends Result<U, F> = ResultInstance<U, F>,
  >(
    andThen: (value: T) => OrPromise<R>,
  ): InferResultLazy<R, AndT<R>, AndE<R, E>, Eval>;

  /**
   * Adds an operation that calls `orElse` with the error and continues with the
   * {@link Result} it returns. Skipped on {@link Ok}.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await ok(1).lazy()
   *   .or(() => Promise.resolve(ok(2)))
   *   .eval();
   * assertEquals(a, ok(1));
   *
   * const e: ResultInstance<number, string> = err("error");
   * const b = await e.lazy()
   *   .or(() => Promise.resolve(ok(2)))
   *   .eval();
   * assertEquals(b, ok(2));
   * ```
   */
  or<
    U,
    F,
    R extends Result<U, F> = ResultInstance<U, F>,
  >(
    orElse: (error: E) => OrPromise<R>,
  ): InferResultLazy<R, OrT<R, T>, OrE<R>, Eval>;

  /**
   * Adds an operation that transforms the value with `fn`. Skipped on {@link Err}.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const result = await ok(1).lazy()
   *   .map((n) => Promise.resolve(n + 1))
   *   .eval();
   * assertEquals(result, ok(2));
   *
   * const e: ResultInstance<number, string> = err("error");
   * const resultErr = await e.lazy()
   *   .map((n) => Promise.resolve(n + 1))
   *   .eval();
   * assertEquals(resultErr, err("error"));
   * ```
   */
  map<
    U,
    R extends Result<U, E> = ResultInstance<U, E>,
  >(
    fn: (value: T) => OrPromise<U>,
  ): InferResultLazy<R, Awaited<AndT<R>>, E, Eval>;

  /**
   * Adds an operation that turns {@link Ok} into {@link Err} unless `isOk` returns
   * `true` for the value. Skipped on {@link Err}.
   *
   * The error is the result of `err`, or **the value itself if `err` is omitted**.
   * `isOk` may return a `Promise`, but `err` is not awaited. With a type guard, the
   * type of the value is narrowed.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await ok(1).lazy()
   *  .filter((n) => Promise.resolve(n > 0))
   *  .eval();
   * assertEquals(a, ok(1));
   *
   * const b = await ok(1).lazy()
   *  .filter((n) => Promise.resolve(n > 0), () => "error")
   *  .eval();
   * assertEquals(b, ok(1));
   *
   * const c = await ok(0).lazy()
   *   .filter((n) => Promise.resolve(n > 0))
   *   .eval();
   * assertEquals(c, err(0));
   *
   * const d = await ok(0).lazy()
   *   .filter((n) => Promise.resolve(n > 0), () => "error")
   *   .eval();
   * assertEquals(d, err("error"));
   *
   * const e: ResultInstance<number, string> = err("error");
   *
   * const f = await e.lazy()
   *   .filter((n) => Promise.resolve(n > 0))
   *   .eval();
   * assertEquals(f, err("error"));
   *
   * const g = await e.lazy()
   *   .filter((n) => Promise.resolve(n > 0), () => "another error")
   *   .eval();
   * assertEquals(g, err("error"));
   *  ```
   */
  filter<U extends T>(
    isOk: (value: T) => value is U,
  ): InferResultLazy<Eval, U, T | E, Eval>;
  /**
   * Adds an operation that narrows the value with the type guard `isOk`, or else
   * continues with {@link Err} with the result of `err`.
   */
  filter<U extends T, F>(
    isOk: (value: T) => value is U,
    err: (value: T) => F,
  ): InferResultLazy<Eval, U, E | F, Eval>;
  /**
   * Adds an operation that keeps {@link Ok} if `isOk` returns, or resolves to, `true`,
   * or else continues with {@link Err} with the value itself as the error.
   */
  filter(
    isOk: (value: T) => OrPromise<boolean>,
  ): InferResultLazy<Eval, T, T | E, Eval>;
  /**
   * Adds an operation that keeps {@link Ok} if `isOk` returns, or resolves to, `true`,
   * or else continues with {@link Err} with the result of `err`.
   */
  filter<F>(
    isOk: (value: T) => OrPromise<boolean>,
    err: (value: T) => F,
  ): InferResultLazy<Eval, T, E | F, Eval>;

  /**
   * Adds an operation that calls `callback` with the value for a side effect. A
   * returned `Promise` is awaited. Skipped on {@link Err}.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * let count = 0;
   * const a = await ok(Promise.resolve(1)).lazy()
   *   .tee((n) => { count += 1; })
   *   .eval();
   * assertEquals(a, ok(1));
   * assertEquals(count, 1);
   * ```
   */
  tee(
    callback: (value: T) => OrPromise<void>,
  ): InferResultLazy<Eval, T, E, Eval>;

  /**
   * Runs the operations in order and resolves to the resulting {@link Result}.
   *
   * The promise rejects if a callback throws or rejects; it does not become
   * {@link Err}. Wrap code that may fail in `Result.try` and chain it with `and`.
   * Calling `eval()` again runs the operations again.
   *
   * @example Turn a rejection into {@link Err}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const load = (id: number): Promise<string> =>
   *   id > 0 ? Promise.resolve(`user ${id}`) : Promise.reject("not found");
   *
   * const a = await ok(1).lazy()
   *   .and((id) => Result.try(() => load(id)))
   *   .eval();
   * assertEquals(a, ok("user 1"));
   *
   * const b = await ok(0).lazy()
   *   .and((id) => Result.try(() => load(id)))
   *   .eval();
   * assertEquals(b, err("not found"));
   * ```
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const result = await ok(1).lazy()
   *   .map((n) => Promise.resolve(n + 1))
   *   .eval();
   * assertEquals(result, ok(2));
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
   * const a = Result.lazy(ok(1));
   * assertEquals(
   *   a.toString(),
   *   "Lazy<Ok(1)>",
   * );
   *
   * const b = Result.lazy(() => ok(1)).map((n) => n * 100).or(() => ok(0));
   * assertEquals(
   *   b.toString(),
   *   "Lazy<()=>ok(1).map((n)=>n * 100).or(()=>ok(0))>",
   * );
   * ```
   */
  toString(): string;
}

/**
 * Static methods available on the {@link Result} namespace.
 *
 * @example
 * ```ts
 * import { Result, ok, err } from "@askua/core/result";
 *
 * Result.ok(1);                            // same as ok(1)
 * Result.err("error");                     // same as err("error")
 * Result.and(ok(1), () => ok(2));          // ok([1, 2])
 * Result.or(err("error"), () => ok(2));    // ok(2)
 * Result.try(() => JSON.parse("{}"));      // ok({})
 * ```
 */
export interface ResultStatic {
  /**
   * Same as the function {@link ok}.
   *
   * @example {@link ResultStatic.ok}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * assertEquals(Result.ok(1), ok(1));
   * ```
   */
  ok: typeof ok;

  /**
   * Same as the function {@link err}.
   *
   * @example {@link ResultStatic.err}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * assertEquals(Result.err("is error"), err("is error"));
   * ```
   */
  err: typeof err;

  /**
   * Combines results into one: {@link Ok} of a tuple of all values if every argument
   * is {@link Ok}, or else the first {@link Err}.
   *
   * Each argument is a {@link Result}, a `Promise` of one, or a function that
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
   * @example sync {@link ResultStatic.and}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = Result.and(
   *   ok(1),
   *   () => ok(2),
   *   ok(3),
   *   () => ok(4),
   * );
   * assertEquals(a, ok([1, 2, 3, 4]));
   *
   * const b = Result.and(
   *   ok(1),
   *   () => ok(2),
   *   ok(3),
   *   () => err("is error"),
   * );
   * assertEquals(b, err("is error"));
   * ```
   *
   * @example async {@link ResultStatic.and}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await Result.and(
   *   ok(1),
   *   () => ok(2),
   *   Promise.resolve(ok(3)),
   *   () => Promise.resolve(ok(4)),
   * );
   * assertEquals(a, ok([1, 2, 3, 4]));
   *
   * const b = await Result.and(
   *   ok(1),
   *   () => ok(2),
   *   Promise.resolve(ok(3)),
   *   () => Promise.resolve(err("is error")),
   * );
   * assertEquals(b, err("is error"));
   * ```
   */
  and<
    T extends {
      [K in keyof Args]: InferReturnTypeOr<Args[K]> extends infer R
        ? (Awaited<R> extends Result<infer T, unknown> ? T : unknown)
        : unknown;
    },
    E extends {
      [K in keyof Args]: InferReturnTypeOr<Args[K]> extends infer R
        ? (Awaited<R> extends Ok<unknown> ? never
          : (Awaited<R> extends Result<unknown, infer E> ? E : unknown))
        : unknown;
    }[number],
    Fn extends OrFunction<OrPromise<Result<T[number], E>>>,
    Args extends NonEmptyArray<Fn>,
  >(
    ...args: Args
  ): InferReturnTypeOr<Args[number]> extends infer R
    ? (Extract<R, Promise<unknown>> extends never
      ? (R extends Result<unknown, unknown> ? InferResult<R, T, E> : unknown)
      : Promise<
        (Awaited<R> extends Result<unknown, unknown>
          ? InferResult<Awaited<R>, T, E>
          : unknown)
      >)
    : unknown;

  /**
   * Returns the first {@link Ok} among the arguments, or the last {@link Err} if there
   * is none.
   *
   * Each argument is a {@link Result}, a `Promise` of one, or a function that
   * returns either. They are evaluated in order, one after another, and functions
   * after the one that decides the result are not called.
   *
   * If any argument is async, use `await` on the return value and not `.then()`:
   * it is typed as a `Promise`, but is the plain result when an earlier argument
   * already decides it.
   *
   * @example sync {@link ResultStatic.or}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = Result.or(
   *   ok(1),
   *   () => ok(2),
   *   ok(3),
   *   () => ok(4),
   * );
   * assertEquals(a, ok(1));
   *
   * const b = Result.or(
   *   err("is error"),
   *   () => err("is error"),
   *   err("is error"),
   *   () => ok(4),
   * );
   * assertEquals(b, ok(4));
   * ```
   *
   * @example async {@link ResultStatic.or}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await Result.or(
   *   ok(1),
   *   () => ok(2),
   *   Promise.resolve(ok(3)),
   *   () => Promise.resolve(ok(4)),
   * );
   * assertEquals(a, ok(1));
   *
   * const b = await Result.or(
   *   err("is error"),
   *   () => err("is error"),
   *   Promise.resolve(err("is error")),
   *   () => Promise.resolve(ok(4)),
   * );
   * assertEquals(b, ok(4));
   * ```
   */
  or<
    T extends {
      [K in keyof Args]: InferReturnTypeOr<Args[K]> extends infer R
        ? (Awaited<R> extends Err<unknown> ? never
          : (Awaited<R> extends Result<infer T, unknown> ? T : unknown))
        : unknown;
    }[number],
    E extends {
      [K in keyof Args]: InferReturnTypeOr<Args[K]> extends infer R
        ? (Awaited<R> extends Ok<unknown> ? never
          : (Awaited<R> extends Result<unknown, infer E> ? E : unknown))
        : unknown;
    }[number],
    Fn extends OrFunction<OrPromise<Result<T, E>>>,
    Args extends NonEmptyArray<Fn>,
  >(
    ...args: Args
  ): InferReturnTypeOr<Args[number]> extends infer R
    ? (Extract<R, Promise<unknown>> extends never
      ? (R extends Result<unknown, unknown> ? InferResult<R, T, E> : unknown)
      : Promise<
        (Awaited<R> extends Result<unknown, unknown>
          ? InferResult<Awaited<R>, T, E>
          : unknown)
      >)
    : unknown;

  /**
   * Starts a {@link ResultLazyContext} from a {@link Result}, a `Promise` of one, or a
   * function that returns either. A function is not called until `eval()`.
   *
   * Use it when the result itself comes from an async function. If you already have an
   * instance, `result.lazy()` does the same.
   *
   * @example to {@link ResultLazyContext}
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const result = await Result.lazy(Promise.resolve(ok(1)))
   *   .map((n) => n + 1)
   *   .map((n) => Promise.resolve(n * 2))
   *   .eval();
   * assertEquals(result, ok(4));
   * ```
   */
  lazy<
    T extends InferT<Awaited<InferReturnTypeOr<Fn>>, never>,
    E extends InferE<Awaited<InferReturnTypeOr<Fn>>, never>,
    Fn extends OrFunction<OrPromise<Result<unknown, unknown>>>,
  >(
    fn: Fn,
  ): InferReturnTypeOr<Fn> extends infer R
    ? (Awaited<R> extends Result<unknown, unknown>
      ? ResultLazyContext<T, E, InferResult<Awaited<R>, T, E>>
      : unknown)
    : unknown;

  /**
   * Converts an {@link Option} to a {@link Result}: {@link Some} becomes {@link Ok}
   * with the same value, and {@link None} becomes {@link Err} with `null`.
   *
   * Chain `.or(() => err(...))` to give the error a meaning.
   *
   * @example from {@link Option}
   * ```ts
   * import { assertEquals } from "@std/assert";
   * import { some, none } from "@askua/core/option";
   *
   * const a = Result.fromOption(some(1));
   * assertEquals(a, ok(1));
   *
   * const b = Result.fromOption(none());
   * assertEquals(b, err(null));
   * ```
   */
  fromOption<T>(o: Some<T>): OkInstance<T, null>;
  /**
   * Converts {@link None} to {@link Err} with `null`.
   */
  fromOption<T>(o: None): ErrInstance<T, null>;
  /**
   * Converts {@link Some} to {@link Ok}, and {@link None} to {@link Err} with `null`.
   */
  fromOption<T>(o: Option<T>): ResultInstance<T, null>;

  /**
   * Calls `fn` and returns {@link Ok} with what it returns, or {@link Err} with what
   * it throws.
   *
   * If `fn` returns a `Promise`, returns a `Promise` that resolves to {@link Ok} or
   * {@link Err} and does not reject.
   *
   * The type of the error is `unknown`, because anything can be thrown. Convert it
   * with `.or((e) => err(...))`, or specify it with `Result.try<T, E>(...)`, which is
   * not checked.
   *
   * @example
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = Result.try(() => {
   *   return "is ok";
   * });
   * assertEquals(a, ok("is ok"));
   *
   * const b = Result.try(() => {
   *   throw new Error("is error");
   * });
   * assertEquals(b, err(new Error("is error")));
   * ```
   *
   * @example async
   * ```ts
   * import { assertEquals } from "@std/assert";
   *
   * const a = await Result.try(() => Promise.resolve(1));
   * assertEquals(a, ok(1));
   *
   * const b = await Result.try(() => Promise.reject("is error"));
   * assertEquals(b, err("is error"));
   * ```
   */
  try<T, E = unknown>(
    fn: () => T,
  ): T extends Promise<infer U> ? Promise<ResultInstance<U, E>>
    : ResultInstance<T, E>;
}

/** @internal */
function toInstance<T, E>(result: Result<T, E>): ResultInstance<T, E> {
  return (result.ok ? ok(result.value) : err(result.error));
}

/** @internal */
function and<T, E>(
  results: OrFunction<OrPromise<Result<T, E>>>[],
  i: number = 0,
  values: T[] = new Array(results.length),
): OrPromise<Result<T[], E>> {
  for (; i < results.length; i++) {
    const fn = results[i];
    const result = typeof fn === "function" ? fn() : fn;

    if (result instanceof Promise) {
      return result.then((result) => {
        if (!result.ok) {
          return result;
        }

        values[i] = result.value;
        return and(results, i + 1, values);
      });
    }

    if (!result.ok) {
      return result;
    }
    values[i] = result.value;
  }
  return ok(values);
}

/** @internal */
function or<T, E>(
  results: OrFunction<OrPromise<Result<T, E>>>[],
  last?: OrPromise<Result<T, E>>,
): OrPromise<Result<T, E>> {
  for (let i = 0; i < results.length; i++) {
    const fn = results[i];
    last = typeof fn === "function" ? fn() : fn;

    if (last instanceof Promise) {
      return last.then((last) => {
        if (last.ok) return last;

        return or(results.slice(i + 1), last);
      });
    }

    if (last.ok) return last;
  }
  return last!;
}

/** @internal */
function lazy<T, E, Eval extends Result<T, E>>(
  result: Eval,
): ResultLazyContext<T, E, Eval> {
  return new _.ResultLazy<T, E, Eval>(result);
}

/** @internal */
function fromOption<T>(o: Option<T>): ResultInstance<T, null> {
  return o.some ? ok(o.value) : err(null);
}

/** @internal */
function tryCatch<T, E>(
  fn: () => OrPromise<T>,
): OrPromise<ResultInstance<T, E>> {
  try {
    const v = fn();
    if (v instanceof Promise) {
      return v.then((v) => ok<T, E>(v)).catch((e) => err<T, E>(e));
    }
    return ok(v);
  } catch (e) {
    return err(e as E);
  }
}
