# Deep Learning deck: slides removed for now

These slides were taken out of the Deep Learning deck but may come back. Each removal is a
single git commit, so a slide can be restored exactly as it was (HTML, styles and
interactive code). Ask Claude to "restore <slide> from REMOVED_SLIDES.md", or
revert the commit by hand.

| Slide (data-id) | Title | Was slide # | Sat between | Last present in commit |
|---|---|---|---|---|
| `embed` | Recap · Neural Networks: Word embeddings (hover map of words + link to the CMU Word Embedding Demo) | 10 of 27 | Tokenization (term) → Does the order matter? | `4b71e09` |
| `pixels` | Recap · Neural Networks: Images become numbers (28 × 28 = 784 inputs, MNIST 70,000 digits, hover a pixel, digit buttons) | 5 of 26 | Why “deep”? → Training vs. inference | `1716d78` |
| `infer` | Recap · Machine Learning: Training vs. inference (two cards revealed with →, inference definition) | 6 of 26 | Images become numbers → Words split into pieces | `1716d78` |
| `kernel` | How a CNN looks: A kernel slides across the image (3 × 3 edge kernel over a 12 × 12 image, vertical/horizontal tabs, Play, click the feature map) | 21 of 25 | Find the matching shapes → The forger and the detective (GAN) | `e26de49` |

## Notes for putting them back

- **`embed`**: cut because the Neural Networks deck already teaches it (same map, same data).
  The removal also dropped its "word embedding" recap chip; put that back too. The CMU demo
  link (https://www.cs.cmu.edu/~dst/WordEmbeddingDemo/) from the PPTX went with it.
- **`pixels`, `infer`**: cut because the Neural Networks and Machine Learning decks already teach them.
  Their recap chips ("784 inputs · MNIST", "training vs. inference") were removed too, and so was
  the `.tvi` / `.flow` CSS that only `infer` used.
- **`kernel`**: hidden for now at the instructor's request. Its recap chip was "kernel · feature map".
  It needs no deck-specific CSS (it draws everything on one canvas).
