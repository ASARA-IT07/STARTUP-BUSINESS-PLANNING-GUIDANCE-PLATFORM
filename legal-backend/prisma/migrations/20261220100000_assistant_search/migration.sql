-- Word search over the passages the assistant may use.
CREATE INDEX "KnowledgeChunk_search" ON "KnowledgeChunk" USING GIN (to_tsvector('english', "text"));

-- One rating or report for each answer.
CREATE UNIQUE INDEX "AnswerFeedback_messageId_key" ON "AnswerFeedback" ("messageId");
