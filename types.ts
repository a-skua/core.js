/**
 * Helper types used in the signatures of `@askua/core`. Types only, there is no
 * runtime code.
 *
 * @example
 * ```ts
 * import type { NonEmptyArray, OrFunction, OrPromise } from "@askua/core/utility";
 *
 * const a: OrPromise<number>[] = [1, Promise.resolve(1)];
 * const b: OrFunction<number>[] = [1, () => 1];
 * const c: NonEmptyArray<number> = [1, 2, 3];
 * // const d: NonEmptyArray<number> = []; // ERR
 * ```
 *
 * @module
 */

/**
 * `T` or `Promise<T>`: a value that may be asynchronous.
 */
export type OrPromise<T> = Promise<T> | T;

/**
 * `T` or `() => T`: a value, or a function that produces it when needed.
 */
export type OrFunction<T> = (() => T) | T;

/**
 * The return type of a function without parameters, or the type itself if it is
 * not a function. The inverse of {@link OrFunction}.
 *
 * @example
 * ```ts
 * import type { InferReturnTypeOr } from "@askua/core/utility";
 *
 * const a: InferReturnTypeOr<() => number> = 1; // number
 * const b: InferReturnTypeOr<number> = 1; // number
 * ```
 */
export type InferReturnTypeOr<OrFn extends OrFunction<unknown>> = OrFn extends
  () => infer R ? R : OrFn;

/**
 * An array with at least one element.
 */
export type NonEmptyArray<T> = [T, ...T[]];
