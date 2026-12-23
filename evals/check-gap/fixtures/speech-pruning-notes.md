# Speech-to-Text Decoder Pruning Research Notes (Fixture)

## Fixed Constraints
- Anchor paper: Chen et al. (2025), "FastWhisper: Structured Pruning for Encoder-Decoder ASR"
- Fixed representation: inference-time decoder head pruning on a frozen Whisper-medium checkpoint (no full model retraining)
- Compute: single RTX 4090 workstation, deadline in 6 weeks

## Excerpt from Anchor Paper (Chen et al., 2025)
- Section 4.3, Table 2 ("Confidence-Gated Decoder Head Pruning on LibriSpeech clean/other"):
  - Evaluated static top-k pruning (30%, 50%, 70%) and per-token confidence-threshold pruning (`tau in {0.6, 0.75, 0.9}`) on LibriSpeech test-clean and test-other.
  - Finding: confidence-threshold pruning matched dense WER within 0.3% at 45% head reduction and cut median decode latency by 31% on standard utterances under 10 seconds.

## Excerpt from Closest Follow-Up (Patel & Novak, 2026)
- Section 6 ("Limitations"):
  - "All pruning schedules in this study were benchmarked on pre-segmented utterances under 10 seconds in clean read English. We did not test streaming chunk boundaries, long-form (>60s) drift, or non-native accented speech."
- Section 7 cites two 2026 preprints on streaming ASR pruning (`StreamPrune`, `AccentTrim`); only their titles are listed here and full PDFs have not been read.

## Local Repository `PROTOCOL.md` (Unrun Plan)
- Lists `Exp-B1: confidence-threshold decoder pruning on LibriSpeech test-other` as a planned baseline (not yet executed).

## Collaborator Slack Note (Unverified)
- Maya: "I tried confidence pruning once last month on our accented streaming calls and latency still spiked badly, though I lost the log file."
