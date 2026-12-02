# Neural Networks deck: slides removed for now

These slides were taken out of the Neural Networks deck but may come back. Each removal is a
single git commit, so a slide can be restored exactly as it was (HTML, styles and
interactive code). Ask Claude to "restore <slide> from REMOVED_SLIDES.md", or
revert the commit by hand.

| Slide (data-id) | Title | Was slide # | Sat between | Removed in commit |
|---|---|---|---|---|
| `life` | To wrap up: Life of a neuron (two videos, life1.mp4 / life2.mp4) | 45 of 46 | Learning rate (term) → Recap | `f6a14c5` |
| `code` | In code: A neuron is a class (pseudocode `Neuron` class, hover a line to light up the diagram) | 29 of 47 | Fully connected → Output layer | `fb923bf` |

## Notes for putting them back

- **`life`**: the removal also deleted the two videos and their posters from `img/`; restore
  them from the same commit. They add about 11 MB to the standalone file.
- **`code`**: cut because AAI101 teaches what a network does, not how to code one, and it
  interrupted the input → hidden → output walk. Its pseudocode had loose ends (`setInputs` and
  `activate(inputs)` both take the inputs; nothing sets `output`); fix those if it comes back.
  A better spot is right after the forward-pass slide, possibly as a 3-line version
  (`z = dot(w, x) + b; y = relu(z)`). The removal also dropped its deck-specific `pre.src .ln`
  CSS (the shared `pre.src` base styles stayed).
