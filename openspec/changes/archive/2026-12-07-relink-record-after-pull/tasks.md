# Tasks

## 1. The hook

- [x] 1.1 Rename `lib/post-checkout.sh` to `lib/hook.sh`, generalize its comments, and change its marker to `# edda-ai hook`
- [x] 1.2 Install it as both `post-checkout` and `post-merge`, each chaining an existing hook of the same name through `<name>.pre-edda`, and treat the old marker as Edda's. Verify with tests for "Pulling the move", "Existing hook" for `post-merge`, a second run that leaves exactly one chained hook of each name, and a hook with the old marker being updated in place

## 2. Docs and checks

- [x] 2.1 Update the README's description of the hook
- [x] 2.2 Run `openspec validate relink-record-after-pull --strict` and `npm test`, and verify that both pass
- [x] 2.3 Run the new init in Edda's own checkout, and verify that it updates `post-checkout` in place and adds `post-merge`
