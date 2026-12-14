# Suggested data model and integration tests

The diagram shows logical relationships. Existing Django tables can implement
multiple boxes. Treat the uniqueness rules and permissions as the contract.

```mermaid
erDiagram
    ACCOUNT ||--o| ORGANISATION : owns
    ACCOUNT ||--o{ INVITATION : receives
    ORGANISATION ||--o{ INVITATION : sends
    ACCOUNT ||--o{ MEMBERSHIP : holds
    ORGANISATION ||--o{ MEMBERSHIP : grants
    MEMBERSHIP ||--o{ ASSIGNMENT : accepts
    ACTIVITY ||--o{ ASSIGNMENT : has
    ORGANISATION ||--o{ ACTIVITY : publishes
    ACTIVITY ||--o{ SHIFT : schedules
    ACCOUNT ||--o{ APPLICATION : submits
    SHIFT ||--o{ APPLICATION : receives
    APPLICATION ||--o| ATTENDANCE : records
    ATTENDANCE ||--o| FEEDBACK : receives
    ACTIVITY ||--o{ CHALLENGE : defines
    CHALLENGE ||--o{ AWARD : grants
    ACCOUNT ||--o{ AWARD : earns
    ACCOUNT ||--o{ GEM_ENTRY : earns
    ORGANISATION ||--o{ GEM_ENTRY : scopes
```

## Invariants and races

| Record                    | Database rule or transaction boundary                                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Account                   | Unique normalized email across both account types. A coordinator uses the existing volunteer account.                                                                                |
| Invitation and membership | At most one pending invitation and one current membership for each organisation and volunteer. Serialize acceptance, revocation and removal.                                         |
| Assignment                | Unique activity and membership pair, same organisation. Removal must preserve coverage of every unfinished activity.                                                                 |
| Activity                  | Compare and increment revision in the same write. Publish draft, shift rows and assignments together.                                                                                |
| Application               | Unique current record per shift and volunteer. Serialize the volunteer's overlap check across shifts and the shift's capacity check across volunteers. Use consistent lock ordering. |
| Attendance                | Unique volunteer and shift. Serialize validation, changes, checkout and automatic settlement. A retried request after rejection replaces the request state.                          |
| Feedback                  | One immutable vote per attendance, even across two coordinators. Store author and creation time.                                                                                     |
| Challenge and award       | Lock allocation per activity. Unique award per challenge and volunteer. Check eligibility and revision while writing.                                                                |
| Gem entry                 | Each source type and source ID generates at most one signed credit or adjustment. Derive volunteer and organisation from the source. Never combine balances across organisations.    |

A possible ledger uses source types `attendance`, `feedback` and `challengeAward`.
Use a unique constraint on the source pair. Write the source and credit in one
transaction. Project feedback into its parent shift entry for the current client.
A delayed checkout worker must use the scheduled end, even if it runs hours late.

## Three-account acceptance scenario

Use three independent cookie jars and a controllable server clock. Example
IDs are illustrative. Read actual IDs from successful responses.

1. An administrator provisions Green Streets. Its organisation account invites Ioana. She accepts from her personal account. Her workspace is initially empty. Alex has no coordinator access.
2. Green Streets creates a draft with a budget of 100, assigns Ioana and adds a shift from 06:00 to 07:35 UTC on a future date. Neither personal account can read the draft. Publish it. Ioana sees the assignment. Alex sees it in Explore.
3. Ioana creates a challenge worth 30. Remaining allocation is 70. Her own attempt to join the shift fails with 403. Alex applies and Ioana confirms him.
4. At 05:54:59 Alex cannot clock in. At 05:55 he can. Pending time earns nothing. Ioana validates at 05:58. The paid start is 06:00.
5. Ioana awards the challenge at 07:20. Alex receives 30 immediately. Retrying the award returns 409. Another eligible volunteer can still earn 30. The remaining allocation stays 70.
6. Automatic checkout at 07:35 earns 10. A positive vote adds 10 for a total of 50. Refreshing or retrying never adds extra credits. Alex's balance at another organisation stays unchanged.

## Independent negative cases

- Race two applications by one volunteer for overlapping shifts at different organisations. Only one succeeds. Adjacent shifts can both succeed.
- Race two confirmations for the last place. Exactly one succeeds. A later applicant joins the waitlist.
- Race publication and deletion at the same revision. Only one commits. A stale tab must never recreate a draft.
- Revoke a membership and retry a roster request with the old session. Access is denied immediately.
- Race two coordinators submitting opposite votes for one completed attendance. One succeeds and one returns 409. On a two-gem shift, a negative vote deducts only two.
- Race two allocations of 60 against a budget of 100. At most one commits. A batch that includes an ineligible or already rewarded recipient must leave all recipients unchanged.
