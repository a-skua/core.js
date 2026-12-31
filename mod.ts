/**
 * `Option`, `Result` and `Brand` types for TypeScript.
 *
 * - {@link Option}<T>: a value that may be absent. {@link Some}<T> | {@link None}
 * - {@link Result}<T, E>: a success or a failure. {@link Ok}<T> | {@link Err}<E>
 * - {@link Brand}<Type, ID>: a nominal type, to keep e.g. a user ID and an order
 *   ID apart
 *
 * `Option` and `Result` are plain objects (`{ some: true, value: 1 }`,
 * `{ ok: false, error: "..." }`), so they can be sent as JSON. The same names are
 * also functions which add the chainable methods to a plain object.
 *
 * ## Entry points
 *
 * | import                 | contents                                      |
 * | ---------------------- | --------------------------------------------- |
 * | `@askua/core`          | everything below                              |
 * | `@askua/core/option`   | {@link Option}, {@link some}, {@link none}, … |
 * | `@askua/core/result`   | {@link Result}, {@link ok}, {@link err}, …    |
 * | `@askua/core/brand`    | {@link Brand}                                 |
 * | `@askua/core/utility`  | helper types such as {@link OrPromise}        |
 *
 * ## Which one to use
 *
 * | you have                                | use                                      |
 * | --------------------------------------- | ---------------------------------------- |
 * | a value that may be `null`/`undefined`  | `Option.fromNullable(value)`             |
 * | a function that may throw or reject     | `Result.try(() => fn())`                 |
 * | a plain object, e.g. from `JSON.parse`  | `Option(object)` / `Result(object)`      |
 * | several values which are all required   | `Option.and(...)` / `Result.and(...)`    |
 * | several candidates, the first one wins  | `Option.or(...)` / `Result.or(...)`      |
 * | callbacks that return a `Promise`       | `.lazy()` … `await` `.eval()`            |
 * | an `Option`, but a `Result` is needed   | `Result.fromOption(option)`              |
 * | a `Result`, but an `Option` is needed   | `Option.fromResult(result, () => none())` |
 *
 * @example type {@link Option}
 * ```ts
 * import { some, Option } from "@askua/core/option";
 *
 * const json = JSON.stringify(some(1).map((n) => n + 1));
 *
 * const option: Option<number> = JSON.parse(json);
 *
 * if (option.some) console.log("Option has value:", option.value);
 *
 * // with Instance methods
 * Option(option).tee((value) => console.log("Option has value:", value));
 * ```
 *
 * @example type {@link Result}
 * ```ts
 * import { ok, Result } from "@askua/core/result";
 *
 * const json = JSON.stringify(ok(1).map((n) => n + 1));
 *
 * const result: Result<number, string> = JSON.parse(json);
 *
 * if (result.ok) console.log("Result has value:", result.value);
 *
 * // with Instance methods
 * Result(result).tee((value) => console.log("Result has value:", value));
 * ```
 *
 * @example type {@link Brand}
 * ```ts
 * import { Brand } from "@askua/core/brand";
 *
 * type Email = Brand<string, "Email">;
 * const Email = Brand<string, "Email">;
 *
 * const myEmail: Email = Email("branded.type@example.com");
 * ```
 *
 * @module
 */

export * from "./result.ts";
export * from "./option.ts";
export * from "./brand.ts";
export * from "./types.ts";
