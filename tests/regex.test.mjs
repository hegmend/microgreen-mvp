import assert from "node:assert/strict";
import test from "node:test";
import { REGEX_EMAIL, REGEX_PHONE } from "../assets/js/modules/contact-validation.js";

const validEmails = [
  "user@gmail.com",
  "first.last+shop@example.co.uk",
  "name_123@sub-domain.org",
  "a-b%c@example.travel",
];

const invalidEmails = [
  "plainaddress",
  "user@",
  "user@example",
  "user name@example.com",
];

const validPhones = [
  "+380 (67) 123-45-67",
  "+380 (50) 000-00-00",
  "+380 (99) 987-65-43",
  "+380 (39) 345-67-89",
];

const invalidPhones = [
  "0671234567",
  "+380 67 123-45-67",
  "+380 (67) 123-4567",
  "+380 (6A) 123-45-67",
];

for (const email of validEmails) {
  test(`REGEX_EMAIL accepts ${email}`, () => {
    assert.equal(REGEX_EMAIL.test(email), true);
  });
}

for (const email of invalidEmails) {
  test(`REGEX_EMAIL rejects ${email}`, () => {
    assert.equal(REGEX_EMAIL.test(email), false);
  });
}

for (const phone of validPhones) {
  test(`REGEX_PHONE accepts ${phone}`, () => {
    assert.equal(REGEX_PHONE.test(phone), true);
  });
}

for (const phone of invalidPhones) {
  test(`REGEX_PHONE rejects ${phone}`, () => {
    assert.equal(REGEX_PHONE.test(phone), false);
  });
}
