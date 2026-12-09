# Smart Quiz Generator Security Specification

## 1. Data Invariants
1. Every `Quiz` must have `owner_id == request.auth.uid`, a `topic` between 1 and 80 chars, and `source_text` between 200 and 8,000 chars.
2. Every `Question` must reference an existing parent `Quiz` owned by `request.auth.uid`, have `options.size() == 4`, and `correct_index` in `0..3`.
3. Every `Attempt` must reference an existing parent `Quiz` owned by `request.auth.uid`, start with `status == 'in_progress'` and `submitted_at == null`, and transition monotonically to `status == 'submitted'` exactly once.
4. Every `Answer` must reference an existing `in_progress` `Attempt` owned by `request.auth.uid` (written atomically in the submission batch) and is immutable after creation.
5. No user may read, list, create, update, or delete another user's quizzes, questions, attempts, or answers.

## 2. Adversarial "Dirty Dozen" Payloads
1. Unauthenticated quiz create (`request.auth == null`) -> `PERMISSION_DENIED`
2. Identity spoofing on quiz create (`owner_id != request.auth.uid`) -> `PERMISSION_DENIED`
3. Shadow field injection on quiz create (`isAdmin: true`) -> `PERMISSION_DENIED`
4. Oversized document ID poisoning (`quizId` > 128 chars or invalid chars) -> `PERMISSION_DENIED`
5. Too-short `source_text` (< 200 chars) or oversized `topic` (> 80 chars) -> `PERMISSION_DENIED`
6. Cross-user quiz read (`get` / `list` by User B for User A's quiz) -> `PERMISSION_DENIED`
7. Orphaned question create pointing to non-existent `quiz_id` -> `PERMISSION_DENIED`
8. Cross-tenant question create pointing to another user's `quiz_id` -> `PERMISSION_DENIED`
9. Malformed options array (`options.size() == 3` or non-string option) -> `PERMISSION_DENIED`
10. Duplicate submission update on an already `submitted` attempt -> `PERMISSION_DENIED`
11. Client timestamp spoofing (`created_at != request.time`) -> `PERMISSION_DENIED`
12. Post-submission answer mutation (`update` on `/answers/{answerId}`) -> `PERMISSION_DENIED`
