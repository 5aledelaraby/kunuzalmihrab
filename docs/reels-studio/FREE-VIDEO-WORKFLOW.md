# Free video generation workflow (Scene 01)

> **Old plan (December 2026), kept as a record.** The Reels are made and posted by the repository [Kunuz-almihrab-reels](https://github.com/5aledelaraby/Kunuz-almihrab-reels), and its README is the one that holds. Nothing on this page is a task.

Status 2026-12-19: notebook written, post-processing tested on a synthetic clip, **generation not yet run on a GPU** (the build sandbox has none). Nothing here is deployed or public.

## Choice

| Item          | Choice                                                                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Host          | Google Colab, free tier, signed in with a Google account (Colab FAQ: "free of charge"). GPU type and quota are not guaranteed or published.                      |
| Model         | Wan2.1 T2V 1.3B (`Wan-AI/Wan2.1-T2V-1.3B-Diffusers`), Apache-2.0 on its card                                                                                     |
| Fit           | Model needs about 8.19 GB VRAM (authors' figure); free T4 has 16 GB.                                                                                             |
| Native output | 480p class, 81 frames at 16 fps, about 5 s. The notebook uses 480x832 portrait (multiples of 16). Portrait is not shown in the model's own examples: to be seen. |
| Notebook      | `tools/reels-studio/colab/scene01_dawn_mist.ipynb`, plain code cells (the Colab FAQ disallows driving a free runtime mainly through a web UI).                   |

## Not chosen, and why

- LTX-Video 2B/13B: licence is fine under 10M USD revenue but forbids publishing machine-generated content without a clear disclaimer; the diffusers docs show no 2B-distilled recipe; 13B and LTX-2.x need far more than 16 GB.
- Wan2.2 TI2V 5B: card says at least 24 GB VRAM.
- Hugging Face ZeroGPU: free account 3.5 GPU-minutes per day (official docs), too small for a reliable test; kept as a backup for trying an existing Space.
- Kaggle: third-party sources say 30 GPU hours a week with phone verification; the official pages could not be read, so it is **not** claimed here.

## Honest limits

- 12–20 s is not native for this model. Native is about 5 s. Variant B is the same clip at half speed (about 10 s). Anything longer would be a crossfaded loop and must be labelled as such.
- 480p is upscaled to 1080x1920: expect softness; film grain is added to hide it.
- The dark, calm middle third comes from the prompt plus a blur and darkening applied in post (declared in the asset record).
- Generation time on a free T4 is unmeasured. bf16 on a T4 is emulated and may be slow; if the notebook reports black frames, stop.
- Realism is unknown until the first run; a free 1.3B model may not look like cinema footage.

## Rights

Wan2.1: Apache-2.0, authors claim no rights over generated content; use must not break law or harm. No third-party assets are used (no stock, no music, no fonts). Asset record is written next to the video (`scene01_record.json`). Meta's AI-content labelling rules are not checked yet.
