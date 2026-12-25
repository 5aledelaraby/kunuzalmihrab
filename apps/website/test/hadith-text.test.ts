/** The hadith as the site shows them (src/lib/hadith-books.ts). */
import { expect, it } from "vitest";
import { COLLECTIONS } from "../src/lib/hadith-books";

it("shows no hadith with a broken character", () => {
  const broken = COLLECTIONS.flatMap((c) =>
    c.books.flatMap((b) => b.h.filter((h) => h[1].includes("\ufffd")).map((h) => `${c.id} ${h[0]}`)),
  );
  expect(broken).toEqual([]);
});
