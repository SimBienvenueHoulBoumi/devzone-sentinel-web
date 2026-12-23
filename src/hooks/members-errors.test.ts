import { describe, expect, it } from "vitest";
import {
  ApiError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/services/http";
import {
  invitationFieldErrors,
  membersLoadMessage,
  membersWriteMessage,
} from "./members-errors";

describe("members errors", () => {
  it("explains a missing directory connection on load", () => {
    expect(membersLoadMessage(new ApiError(503, "x", "unavailable"))).toBe(
      "members.errors.unavailable",
    );
    expect(membersLoadMessage(new ForbiddenError())).toBe(
      "members.errors.forbidden",
    );
    expect(membersLoadMessage(new Error("boom"))).toBe(
      "members.errors.loadFailed",
    );
  });

  it("maps the API codes of a refused write", () => {
    expect(membersWriteMessage(new ApiError(409, "x", "self_lockout"))).toBe(
      "members.errors.selfLockout",
    );
    expect(membersWriteMessage(new ApiError(409, "x", "member_exists"))).toBe(
      "members.errors.exists",
    );
    expect(membersWriteMessage(new ApiError(429, "x", "rate_limited"))).toBe(
      "members.errors.rateLimited",
    );
    expect(membersWriteMessage(new NotFoundError())).toBe(
      "members.errors.notFound",
    );
    expect(membersWriteMessage(new ApiError(502, "x", "directory_error"))).toBe(
      "members.errors.writeFailed",
    );
  });

  it("keeps only the known invitation fields of a 422", () => {
    const error = new ValidationError([
      { field: "email", message: "invalid" },
      { field: "other", message: "invalid" },
    ]);
    expect(invitationFieldErrors(error)).toEqual({
      email: "members.errors.email",
    });
    expect(membersWriteMessage(error)).toBe("members.errors.invalid");
  });
});
