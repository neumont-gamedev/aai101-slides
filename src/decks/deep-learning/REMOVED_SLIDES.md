# Deep Learning deck: slides removed for now

These slides were taken out of the Deep Learning deck but may come back. Each removal is a
single git commit, so a slide can be restored exactly as it was (HTML, styles and
interactive code). Ask Claude to "restore <slide> from REMOVED_SLIDES.md", or
revert the commit by hand.

| Slide (data-id) | Title | Was slide # | Sat between | Last present in commit |
|---|---|---|---|---|
| `embed` | Recap · Neural Networks: Word embeddings (hover map of words + link to the CMU Word Embedding Demo) | 10 of 27 | Tokenization (term) → Does the order matter? | `4b71e09` |

## Notes for putting them back

- **`embed`**: cut because the Neural Networks deck already teaches it (same map, same data).
  The removal also dropped its "word embedding" recap chip; put that back too. The CMU demo
  link (https://www.cs.cmu.edu/~dst/WordEmbeddingDemo/) from the PPTX went with it.
