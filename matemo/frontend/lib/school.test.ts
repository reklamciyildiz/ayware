import { describe, expect, test } from "bun:test";
import { pupilSignInProblem } from "./school";

describe("a pupil's sign-in going wrong", () => {
  test("each case is its own", () => {
    expect(pupilSignInProblem(401, "wrong_credentials")).toBe("wrong");
    expect(pupilSignInProblem(429, "too_many_tries")).toBe("tooMany");
    expect(pupilSignInProblem(0, "unreachable")).toBe("unreachable");
    expect(pupilSignInProblem(503, "school_sign_in_not_configured")).toBe("closed");
  });

  test("a server that is down or a gateway is no connection; anything else is a plain failure", () => {
    expect(pupilSignInProblem(502, "failed")).toBe("unreachable");
    expect(pupilSignInProblem(503, "failed")).toBe("unreachable");
    expect(pupilSignInProblem(500, "internal")).toBe("failed");
    expect(pupilSignInProblem(400, "failed")).toBe("failed");
  });
});
