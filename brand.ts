/**
 * Nominal ("branded") types: types with the same runtime representation which the
 * compiler does not let you mix up.
 *
 * Declare a type and a constructor with the same name, then create values with the
 * constructor. The brand exists only at compile time: the constructor returns its
 * argument as is, and validates nothing.
 *
 * @example type {@link Brand}
 * ```ts
 * import { Brand } from "@askua/core/brand";
 *
 * type ID1 = Brand<number, "ID 1">;
 * const ID1 = Brand<number, "ID 1">;
 *
 * type ID2 = Brand<number, "ID 2">;
 * const ID2 = Brand<number, "ID 2">;
 *
 * const id1: ID1 = ID1(1);
 * // const id2: ID2 = id1; // ERR
 * const id2: ID2 = ID2(1); // OK
 * ```
 *
 * @example Validate before branding
 * ```ts
 * import { assertEquals } from "@std/assert";
 * import { Brand } from "@askua/core/brand";
 * import { err, ok, type ResultInstance } from "@askua/core/result";
 *
 * type Email = Brand<string, "Email">;
 * const Email = Brand<string, "Email">;
 *
 * function parseEmail(value: string): ResultInstance<Email, string> {
 *   return value.includes("@") ? ok(Email(value)) : err(`not an email: ${value}`);
 * }
 *
 * assertEquals(parseEmail("a@example.com"), ok(Email("a@example.com")));
 * assertEquals(parseEmail("example.com"), err("not an email: example.com"));
 * ```
 *
 * @module
 */

import type { _brand } from "./internal/brand.ts";

/**
 * `Type` tagged with `ID`.
 *
 * A branded value can be used wherever `Type` is expected, but a bare `Type`, or a
 * `Type` with another `ID`, is not assignable to it. Create values with the
 * function of the same name.
 *
 * @typeParam Type The underlying type, e.g. `string` or `number`.
 * @typeParam ID The name of the brand. Use a different one for each type.
 *
 * @example type {@link Brand}
 * ```ts
 * type MyID = Brand<number, "MyID">;
 * ```
 */
export type Brand<Type, ID extends string | symbol> =
  & Type
  & { [_brand]: { [Key in ID]: never } };

/**
 * Brands a value. Returns `value` unchanged; there is no runtime check or cost.
 *
 * Usually assigned to a constant with the type arguments applied
 * (`const MyID = Brand<number, "MyID">`), which is then called as `MyID(1)`.
 *
 * ```test
 * (1): 1
 * ("id"): "id"
 * ```
 *
 * @example type {@link Brand}
 * ```ts
 * type MyID = Brand<number, "MyID">;
 * const MyID = Brand<number, "MyID">;
 *
 * const id: MyID = MyID(1);
 * ```
 */
export function Brand<Type, ID extends string | symbol>(
  value: Type,
): Brand<Type, ID> {
  return value as Brand<Type, ID>;
}
