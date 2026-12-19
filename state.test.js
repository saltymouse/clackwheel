import { test, expect } from "bun:test";
import { toQuery, fromQuery, fromStored, fresh } from "./state.js";

test("URL round-trips awkward text, colours, finishes and settings", () => {
  const s = {
    items: [
      { text: "Fish, chips ~ *peas*" },
      { text: "100% & more=yes", color: "#ff3b5c", finish: "holo" },
      { text: "🍜 ラーメン", finish: "sparkle" },
      { text: "a~ff0000*h" }, // looks like markers, must stay text
    ],
    theme: "club", removeWinner: true, fling: false, lang: "ja",
  };
  expect(fromQuery(toQuery(s))).toEqual(s);
});

test("defaults are left out of the URL; defaults follow the language", () => {
  expect(toQuery(fresh())).toBe("?i=Pizza,Tacos,Sushi,Burgers,Ramen,Curry,Dumplings,Pad%20Thai");
  expect(fresh("ja").items[0].text).toBe("ピザ");
  expect(fromQuery("?i=a,b&l=xx").lang).toBeNull(); // unknown language falls back to auto
});

test("no wheel in the URL means null; junk is tolerated", () => {
  expect(fromQuery("")).toBeNull();
  expect(fromQuery("?utm=x")).toBeNull();
  expect(fromQuery("?i=%E0%A4,ok,,").items.map((i) => i.text)).toEqual(["%E0%A4", "ok"]);
});

test("stored state: current form, first-version string list, and garbage", () => {
  expect(fromStored(JSON.stringify(["A", "B"])).items).toEqual([{ text: "A" }, { text: "B" }]);
  expect(fromStored(JSON.stringify({ items: [{ text: "X" }], theme: "studio" })).theme).toBe("studio");
  expect(fromStored("nope")).toBeNull();
  expect(fromStored(null)).toBeNull();
});
