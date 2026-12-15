# AI safety for this slice

Coaching text comes from `@formiq/fitness-engine` `coachReply`. It may only cite counts the caller passes in: completed sessions, planned sessions, meals logged today, and an optional check-in.

Messages that look like chest pain, fainting, severe breathing trouble, or self-harm get an urgent response and no workout suggestion. Pain or injury gets a stop-and-get-assessed reply, not a treatment plan.

Proposed actions always require confirmation. Applying a proposal writes a new plan version and does not rewrite completed sessions.

No photo is sent to a model. No imported health sample is sent to the API.
