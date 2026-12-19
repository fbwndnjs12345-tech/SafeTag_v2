import { describe, expect, it } from "vitest";
import { containsSensitivePaymentInfo } from "./sensitive-message";

describe("containsSensitivePaymentInfo", () => {
  it("detects labeled account numbers", () => {
    expect(containsSensitivePaymentInfo("계좌번호 123-456789-01234")).toBe(true);
  });
  it("detects card numbers", () => {
    expect(containsSensitivePaymentInfo("카드 4111 1111 1111 1111")).toBe(true);
  });
  it("does not flag phone numbers", () => {
    expect(containsSensitivePaymentInfo("연락처 010-1234-5678")).toBe(false);
  });
  it("does not flag prices", () => {
    expect(containsSensitivePaymentInfo("가격은 ₩123,000입니다")).toBe(false);
  });
  it("does not flag dates", () => {
    expect(containsSensitivePaymentInfo("방문일 2026-12-20")).toBe(false);
  });
});
