import { describe, expect, it } from "vitest";

import { getPasswordValidationError } from "./password";

describe("getPasswordValidationError", () => {
  it("requires a number and a special character", () => {
    expect(getPasswordValidationError("lettersOnly1")).not.toBeNull();
    expect(getPasswordValidationError("lettersOnly!")).not.toBeNull();
    expect(getPasswordValidationError("letters1!")).toBeNull();
  });
});
