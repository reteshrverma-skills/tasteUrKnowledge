/** What sits under Config Test/Practice, in order. `match` is the path prefix that highlights the tab. */
export const CONFIG_ITEMS = [
  {
    href: "/admin/mock-tests",
    match: "/admin/mock-tests",
    label: "Mock",
    blurb: "Grammar School mock papers: dates, break, section times, approval and who can sit them",
  },
  {
    href: "/admin/internal-tests/structure",
    match: "/admin/internal-tests",
    label: "Internal",
    blurb: "Tests from our own questions: counties, and the sets, sections, questions and minutes of each stage",
  },
  {
    href: "/admin/config/practice",
    match: "/admin/config/practice",
    label: "Practice",
    blurb: "Easy, Medium and Hard questions in a one-subtopic round",
  },
  {
    href: "/admin/config/mixed",
    match: "/admin/config/mixed",
    label: "Mixed",
    blurb: "Easy, Medium and Hard questions in a whole-topic round",
  },
  {
    href: "/admin/config/word-duel",
    match: "/admin/config/word-duel",
    label: "Word Duel",
    blurb: "Easy, Medium and Hard questions in each new Word Duel",
  },
  {
    href: "/admin/config/maths-duel",
    match: "/admin/config/maths-duel",
    label: "Maths Duel",
    blurb: "How many of each question, and the tables, powers, time and speed bonus of each stage",
  },
] as const;
