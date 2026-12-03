# Nonogram Solver — make.fun bounty entry

A single-file TypeScript solver (`main.ts`, Node 22, no dependencies) that
answers a set of 10 nonograms in one run: reads `puzzle.txt` from
`$MAKEFUN_INPUT_DIR/<id>/`, writes `solution.txt` to
`$MAKEFUN_OUTPUT_DIR/<id>/`.

## Approach

- **Line solving by DP**: for each row/column, forward/backward DP over clue
  placements computes which cells are forced filled/empty — no pattern
  enumeration, so dense 60×60 lines stay cheap.
- **Propagation to fixpoint**, then DFS on the single most-constrained line,
  enumerating only that line's placements with board-consistency pruning.
- **Seeded restarts**: placement order is shuffled with a fixed-seed PRNG
  (mulberry32), restarts double their node budget. Fully deterministic —
  no wall-clock reads, no `Math.random`, so two runs are byte-identical.
- **Work budgets (v4)**: 5,000 nodes per puzzle, 12,000 nodes for the whole
  set. A hard puzzle can never eat the 60-second total wall; every puzzle
  always gets a valid-format answer file.

## Practice-set results (kit's own 10 puzzles, official scorer)

- **Ours: 500 points (5/10 solved), 3.6 s total, two runs byte-identical**
- House baseline line-guess 1.0.0: 200 points (2/10), 2.2 s
- Solved: i001–i004, i006. Unsolved (valid-format answers, 0 points):
  i005, i007–i010.

## Run

```sh
node main.ts   # reads $MAKEFUN_INPUT_DIR (default /input), writes $MAKEFUN_OUTPUT_DIR (default /output)
```
