/**
 * Interfaces of the methods shared by `Option` and `Result`.
 *
 * Internal to this package: use `OptionContext` and `ResultContext`, which have
 * the precise types.
 *
 * @module
 */

/**
 * ## Context Type
 *
 * A container of a value `T`, such as `Option<T>` or `Result<T, E>`.
 */
export type Context<_> = object;

/**
 * ## Lazy Context
 *
 * A {@link Context} whose operations are deferred until `eval()` is called.
 */
export interface LazyContext<T> extends Context<T> {
  /**
   * Runs the deferred operations.
   */
  eval(): Promise<Context<T>>;
}

/**
 * ## Context And
 *
 * ### Example
 *
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { some, none, type OptionInstance } from "@askua/core/option";
 *
 * const a = some(1).and((n) => some(n + 1));
 * assertEquals(a, some(2));
 *
 * const n: OptionInstance<number> = none();
 * const b = n.and((n) => some(n + 1));
 * assertEquals(b, none());
 * ```
 */
export interface And<T> extends Context<T> {
  /**
   * Calls `andThen` with the value and returns its result, if there is a value.
   */
  and<U>(andThen: (value: T) => Context<U>): Context<U>;
}

/**
 * ## Context Or
 *
 * ### Example
 *
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { some, none, type OptionInstance } from "@askua/core/option";
 *
 * const n: OptionInstance<number> = none();
 * const option = n.or(() => some(0));
 * assertEquals(option, some(0));
 * ```
 */
export interface Or<T> extends Context<T> {
  /**
   * Calls `orElse` and returns its result, if there is no value.
   */
  or<U>(orElse: () => Context<U>): Context<T | U>;
}

/**
 * ## Context Map
 *
 * ### Example
 *
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { some, none, type OptionInstance } from "@askua/core/option";
 *
 * const a = some(1).map((v) => v + 1);
 * assertEquals(a, some(2));
 *
 * const n: OptionInstance<number> = none();
 * const b = n.map((v) => v + 1);
 * assertEquals(b, none());
 * ```
 */
export interface Map<T> extends Context<T> {
  /**
   * Transforms the value, if there is one.
   */
  map<U>(then: (value: T) => U): Context<U>;
}

/**
 * ## Context Filter
 *
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { some, none } from "@askua/core/option";
 *
 * const a = some(1).filter((n) => n > 0);
 * assertEquals(a, some(1));
 *
 * const b = some(0).filter((n) => n > 0);
 * assertEquals(b, none());
 * ```
 */
export interface Filter<T> extends Context<T> {
  /** Keeps the value only if `then` returns `true`. */
  filter(then: (value: T) => boolean): Context<T>;
}

/**
 * ## Context Tee
 *
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { some, none } from "@askua/core/option";
 *
 * const a = some(1).tee((n) => console.log(`Value is: ${n}`));
 * assertEquals(a, some(1));
 * ```
 */
export interface Tee<T> extends Context<T> {
  /**
   * Calls `then` with the value for a side effect, if there is one.
   */
  tee(then: (value: T) => void): Context<T>;
}

/**
 * ## Context Unwrap
 *
 * ### Example
 *
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { some, none, type OptionInstance } from "@askua/core/option";
 *
 * const a = some(1).unwrap();
 * assertEquals(a, 1);
 *
 * const n: OptionInstance<number> = none();
 * const b = n.unwrap(() => 0);
 * assertEquals(b, 0);
 * ```
 */
export interface Unwrap<T> extends Context<T> {
  /**
   * Returns the value, or the result of `orElse` if there is none.
   */
  unwrap<U>(orElse: () => U): T | U;
  /**
   * Returns the value, or throws if there is none.
   */
  unwrap(): T;
}

/**
 * ## Context Lazy
 *
 * ### Example
 *
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { some, none } from "@askua/core/option";
 *
 * const a = await some(1)
 *   .lazy()
 *   .map((n) => Promise.resolve(n + 1))
 *   .eval();
 *
 *  assertEquals(a, some(2));
 *  ```
 */
export interface Lazy<T> extends Context<T> {
  /**
   * Converts to a {@link LazyContext}, which accepts async callbacks.
   */
  lazy(): LazyContext<T>;
}
