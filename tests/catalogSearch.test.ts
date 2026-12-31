import { test } from "node:test";
import assert from "node:assert/strict";
import { searchCatalog, normalizeCatalogName } from "../src/catalogSearch";

const universities = [
  "Toshkent davlat texnika universiteti",
  "Toshkent davlat iqtisodiyot universiteti",
  "TATU — Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti",
  "Mirzo Ulug‘bek nomidagi O‘zbekiston Milliy universiteti",
  "Toshkent davlat tibbiyot universiteti",
];
test("catalog search keeps original ordering and values for an empty query", () => {
  assert.deepEqual(searchCatalog(universities, " "), universities);
  assert.equal(normalizeCatalogName("OʻZBEKISTОN"), "ozbekistоn");
});
test("catalog search ranks exact words, partial matches and acronyms", () => {
  assert.equal(searchCatalog(universities, "iqtisod")[0], universities[1]);
  assert.equal(searchCatalog(universities, "TDIU")[0], universities[1]);
  assert.equal(searchCatalog(universities, "tatu")[0], universities[2]);
  assert.equal(
    searchCatalog(universities, "o'zbekiston milliy")[0],
    universities[3],
  );
  assert.equal(
    searchCatalog(universities, "toshkent iqtisodiyot")[0],
    universities[1],
  );
});
test("catalog search finds typo-tolerant names without returning unrelated options", () => {
  assert.equal(searchCatalog(universities, "iqtsodiyot")[0], universities[1]);
  assert.equal(searchCatalog(universities, "tibbiyto")[0], universities[4]);
  assert.deepEqual(searchCatalog(universities, "zzzzzzzz"), []);
  assert.deepEqual(searchCatalog(["Falsafa", "Amaliy matematika"], "falsfa"), [
    "Falsafa",
  ]);
  assert.deepEqual(
    searchCatalog(["Iqtisodiy ta’limotlar tarixi", "Falsafa"], "talimot"),
    ["Iqtisodiy ta’limotlar tarixi"],
  );
});
test("catalog search supports the user's translated display name and original name", () => {
  const display = (value: string) =>
    value === "Falsafa" ? "Philosophy" : "Applied mathematics";
  assert.deepEqual(
    searchCatalog(["Falsafa", "Amaliy matematika"], "philosphy", display),
    ["Falsafa"],
  );
  assert.deepEqual(
    searchCatalog(["Falsafa", "Amaliy matematika"], "falsafa", display),
    ["Falsafa"],
  );
});
