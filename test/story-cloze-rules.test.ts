import { describe, expect, it } from "vitest";
import { draftProblems, fromMarkup, sameWord, segmentsOf, toMarkup, wordList } from "@/lib/story-cloze-rules";

const markup = "They found a [[dusty]] box. Emma was [[curious]], and the fox was [[furry]].";

describe("Story Fill-in markup", () => {
  it("turns [[answers]] into numbered blanks and back", () => {
    const { story, answers } = fromMarkup(markup);
    expect(story).toBe("They found a {{1}} box. Emma was {{2}}, and the fox was {{3}}.");
    expect(answers).toEqual(["dusty", "curious", "furry"]);
    expect(toMarkup(story, { 1: "dusty", 2: "curious", 3: "furry" })).toBe(markup);
  });

  it("splits a stored story into text and blanks in reading order", () => {
    expect(segmentsOf("A {{1}} b {{2}}")).toEqual([{ text: "A " }, { blank: 1 }, { text: " b " }, { blank: 2 }]);
  });

  it("matches words ignoring case and outer spaces, never empty", () => {
    expect(sameWord(" Dusty ", "dusty")).toBe(true);
    expect(sameWord(null, "dusty")).toBe(false);
    expect(sameWord("dust", "dusty")).toBe(false);
  });

  it("reads extra words separated by commas, semicolons or lines", () => {
    expect(wordList("sleepy, angry;tiny\n  ")).toEqual(["sleepy", "angry", "tiny"]);
  });
});

describe("Story Fill-in draft checks", () => {
  const good = { title: "T", stage: "Starter", markup, explanations: [], distractors: ["sleepy"] };

  it("accepts a sound draft", () => {
    expect(draftProblems(good)).toEqual([]);
  });

  it("needs 3-10 blanks", () => {
    expect(draftProblems({ ...good, markup: "a [[b]] c [[d]]" })[0]).toMatch(/between 3 and 10/);
  });

  it("refuses a repeated answer, or an extra word that is also an answer", () => {
    expect(draftProblems({ ...good, markup: "[[a]] [[b]] [[A]]" }).join()).toMatch(/used for two blanks/);
    expect(draftProblems({ ...good, distractors: ["Curious"] }).join()).toMatch(/already an answer/);
  });

  it("needs a title and a known stage", () => {
    expect(draftProblems({ ...good, title: " ", stage: "Year 9" })).toHaveLength(2);
  });
});
