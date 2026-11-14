import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidEmail,
  normalizeEmail,
  parseSafeTagQrToken,
  validateItemInput,
  validateItemEditInput,
  validateMessageInput,
  validateSignupInput,
} from "../src/lib/validation";

const token = "123e4567-e89b-42d3-a456-426614174000";

test("email normalization and validation", () => {
  assert.equal(normalizeEmail("  PERSON@Example.COM "), "person@example.com");
  assert.equal(isValidEmail("person@example.com"), true);
  assert.equal(isValidEmail("person@"), false);
  assert.equal(isValidEmail("person @example.com"), false);
  assert.equal(isValidEmail("x".repeat(250) + "@example.com"), false);
});

test("signup input boundaries", () => {
  const base = { name: "홍길동", email: "person@example.com", password: "password123", confirmPassword: "password123" };
  assert.equal(validateSignupInput(base), null);
  assert.match(validateSignupInput({ ...base, name: " " }) ?? "", /이름/);
  assert.match(validateSignupInput({ ...base, email: "bad" }) ?? "", /이메일/);
  assert.match(validateSignupInput({ ...base, password: "short", confirmPassword: "short" }) ?? "", /비밀번호/);
  assert.match(validateSignupInput({ ...base, confirmPassword: "different" }) ?? "", /일치/);
});

test("item input limits", () => {
  const base = { name: "지갑", category: "wallet", description: "검정색" };
  assert.equal(validateItemInput(base), null);
  assert.match(validateItemInput({ ...base, name: " " }) ?? "", /이름/);
  assert.match(validateItemInput({ ...base, name: "x".repeat(51) }) ?? "", /이름/);
  assert.match(validateItemInput({ ...base, category: "x".repeat(41) }) ?? "", /분류/);
  assert.match(validateItemInput({ ...base, description: "x".repeat(301) }) ?? "", /설명/);
  assert.equal(validateItemEditInput({ ...base, name: "x".repeat(80), description: "x".repeat(500) }), null);
  assert.match(validateItemEditInput({ ...base, name: "x".repeat(81) }) ?? "", /이름/);
});

test("message input limits", () => {
  assert.equal(validateMessageInput(" 안녕하세요 "), null);
  assert.match(validateMessageInput("  ") ?? "", /메시지/);
  assert.match(validateMessageInput("x".repeat(1001)) ?? "", /메시지/);
});

test("QR parser accepts canonical token and configured HTTPS scan URL", () => {
  assert.equal(parseSafeTagQrToken(token), token);
  assert.equal(parseSafeTagQrToken(`https://safetag.kr/scan/${token}`), token);
  assert.equal(parseSafeTagQrToken(`https://staging.safetag.kr/scan/${token}`, "https://staging.safetag.kr"), token);
  assert.equal(parseSafeTagQrToken(`https://safetag.kr/scan/${token}/`), token);
});

test("QR parser rejects hostile origins, protocols, routes, and malformed tokens", () => {
  assert.equal(parseSafeTagQrToken(`https://attacker.example/scan/${token}`), null);
  assert.equal(parseSafeTagQrToken(`http://safetag.kr/scan/${token}`), null);
  assert.equal(parseSafeTagQrToken(`https://safetag.kr/not-scan/${token}`), null);
  assert.equal(parseSafeTagQrToken(`https://safetag.kr/scan/extra/${token}`), null);
  assert.equal(parseSafeTagQrToken("javascript:alert(1)"), null);
  assert.equal(parseSafeTagQrToken("not-a-token"), null);
});
