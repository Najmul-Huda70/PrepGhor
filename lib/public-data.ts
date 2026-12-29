type McqLike = Record<string, unknown>;

const PRIVATE_MCQ_FIELDS = [
  "note", "needsReview", "reviewedById", "reviewStatus", "aiCheckStatus", "aiCheckNote",
  "aiSuggestion", "aiCheckAttempts", "aiCheckLockedAt", "aiCheckNextTryAt",
  "fingerprint", "duplicateOfId",
];

/** Removes internal review fields and storage keys before data reaches users. */
export function toPublicMcq(mcq: McqLike) {
  const copy = { ...mcq };
  for (const field of PRIVATE_MCQ_FIELDS) delete copy[field];
  if (copy.page && typeof copy.page === "object") {
    const page = { ...(copy.page as McqLike) };
    delete page.imageKey;
    copy.page = page;
  }
  return copy;
}
