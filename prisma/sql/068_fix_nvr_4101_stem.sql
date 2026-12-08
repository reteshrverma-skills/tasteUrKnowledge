-- NVR question 4101: the "two equal squares" label overlapped the first shape,
-- and neither shape was actually square (90x75 and 90x72). Redraw as two 75x75
-- squares with the label underneath.
--
-- Previous value:
-- <svg xmlns="http://www.w3.org/2000/svg" width="270" height="110" viewBox="0 0 270 110"><rect x="8" y="18" width="90" height="75" fill="none" stroke="#111" stroke-width="2"/><text x="53" y="61" font-size="13" text-anchor="middle">two equal squares</text><text x="125" y="64" font-size="28" text-anchor="middle">+</text><path d="M155 20 L245 20 L245 92 L155 92 Z" fill="none" stroke="#111" stroke-width="2" stroke-dasharray="4 3"/></svg>
--
-- Run once:  npx prisma db execute --file prisma/sql/068_fix_nvr_4101_stem.sql --schema prisma/schema.prisma

UPDATE public."gsNvrQuestions"
   SET "stemFigure" = '<svg xmlns="http://www.w3.org/2000/svg" width="270" height="125" viewBox="0 0 270 125"><rect x="25" y="10" width="75" height="75" fill="none" stroke="#111" stroke-width="2"/><text x="135" y="58" font-size="28" text-anchor="middle">+</text><rect x="170" y="10" width="75" height="75" fill="none" stroke="#111" stroke-width="2" stroke-dasharray="4 3"/><text x="135" y="113" font-size="13" text-anchor="middle">two equal squares</text></svg>'
 WHERE id = 4101;
