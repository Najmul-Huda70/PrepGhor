CREATE UNIQUE INDEX IF NOT EXISTS unique_correct_option_per_mcq
ON "McqOption" ("mcqId")
WHERE "isCorrect" = true;
