# Content rights

> **Old plan (December 2026), kept as a record.** The Reels are made and posted by the repository [Kunuz-almihrab-reels](https://github.com/5aledelaraby/Kunuz-almihrab-reels), and its README is the one that holds. Nothing on this page is a task.

Not legal advice. Facts are from the published terms on the dates shown. A status changes only when a person records evidence.

## 1. Sources and what is known (2026-12-19)

| Source                                                   | What we use it for                                                                       | Published terms                                                                                                                                                                                                                                                                                                                                                                                                       | Status for public video                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quran Foundation (Quran.com) Content API                 | verse text, recitation files and ayah/word timing (14 chapter reciters in the catalogue) | Developer Terms, updated 2026-11-20. Social-media video = end-user use, not redistribution, with credit to Quran Foundation and the reciter. Recording files and videos served from our app: 1 week maximum. No rehosting of direct audio URLs. Recitation audio in a public repository counts as redistribution. No AI training/evaluation. Rights holders "vary by recitation, recording, and translation edition". | **Allowed by the published terms for social video (owner's decision, 2026-12-19, after he reported QF's approval).** Remaining risk: rights holders vary by recording, so the reciter list stays limited to those the catalogue offers and each recording keeps its own rights record. Rule: credit in the caption, files kept at most 1 week. |
| MP3Quran.net                                             | reciter directory (244), recitations, `ayat_timing`                                      | No terms published for the API or audio (the API page is a plain file listing; support contact on their app listing: mp3quran.net@gmail.com).                                                                                                                                                                                                                                                                         | **Not publishable.** Letter sent 2026-12-19.                                                                                                                                                                                                                                                                                                   |
| King Fahd Complex (qurancomplex.gov.sa) murattal mushafs | possible additional source                                                               | Usage licence on the page: "free general use" in apps, broadcast channels and websites; social media and video are not named.                                                                                                                                                                                                                                                                                         | **Needs written confirmation.** Letter sent 2026-12-19 via their contact form.                                                                                                                                                                                                                                                                 |
| EveryAyah, QuranicAudio                                  | not used                                                                                 | EveryAyah: not read. QuranicAudio: personal use only, many files are restricted for sale                                                                                                                                                                                                                                                                                                                              | Not used                                                                                                                                                                                                                                                                                                                                       |
| Reciters or their publishers directly                    | any reciter we want that no source covers                                                | n/a                                                                                                                                                                                                                                                                                                                                                                                                                   | Request template in the 2026-12-19 permissions document                                                                                                                                                                                                                                                                                        |

## 2. Rules

1. Accessible URL is not permission. Only a recording with a **publishable** rights record is used in a public video.
2. Credit: the reciter's name, the surah and the ayah range appear in the video itself. The source credit ("Quran Foundation" when applicable) goes in the caption. The Quran Foundation terms (read 2026-12-19) ask for the credit "in a reasonably accessible place" and give "the video itself or its caption, description, or credits" as examples, so a caption line is enough and no source line is burned into the picture (owner decision, 2026-12-19). Re-check this wording before each release.
3. Do not keep restricted raw audio. The render host deletes the surah file after clipping; the finished video waits at most 7 days in temporary storage, then goes (or is deleted if unpublished). Published videos may remain on Facebook.
4. Never place restricted audio in git, a public bucket, or a downloadable package.
5. Never use the content to train, fine-tune or evaluate any model. (Timing is read from the provider, never generated by a model on their audio.)
6. Never write an owner approval as a scholarly approval. Permissions here are permissions to use recordings; they say nothing about religious review.
7. Re-read each source's terms before each release and every 12 months.

## 3. Rights record (stored with every recording)

```json
{
  "recordingId": "qf:7:2",
  "source": "quran-foundation",
  "sourceRecordingId": "chapter_recitation 7",
  "reciter": { "ar": "مشاري راشد العفاسي", "en": "Mishari Rashid al-Afasy", "id": "qf-7" },
  "riwayah": "Hafs an Asim",
  "surah": 2,
  "audioRef": "resolved at job time from the provider; never stored",
  "attribution": { "ar": "…", "en": "Audio: Quran Foundation · Reciter: Mishari Rashid al-Afasy" },
  "permission": {
    "basis": "terms | written | none",
    "evidence": "URL of terms with date, or id of the stored letter/email",
    "scope": ["facebook-reels"],
    "verifiedOn": "2026-12-20",
    "verifiedBy": "owner"
  },
  "status": "publishable | pending | forbidden"
}
```

The gate treats anything other than `publishable` with a matching scope as a hard stop, and logs it. There is no override flag.

## 4. Quran text (important)

The canonical text file `data/quran/ayahs.json` was built from Quran Foundation API responses and is held in a way their terms do not allow (stored beyond 7 days, outside Content Sync). This is risk R17 in `docs/risk-register.md` (critical, open) and `non_compliant` in `data/licence-register.json`. Pictures and videos that display this text carry the same exposure.

Options, owner to choose:

1. Switch the text used for publishing to a source whose terms allow storage and verbatim use (the register names Tanzil; check its current licence and required attribution before adopting).
2. Obtain the text through Quran Foundation's Content Sync.
3. Accept the risk for now, knowingly.

Recommendation: option 1 for everything published on social media. Verification stays the same: compare against an independent edition with the existing integrity tooling.

## 5. Open actions

| Action                                                        | Owner               | Status                                                                                                                                                                                                                                    |
| ------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quran Foundation: which reciters are cleared for social video | owner               | owner reports approval (2026-12-19, said in chat). The written reply is not attached yet, so the recordings stay `pending`. Needed to switch them to `publishable`: the reply text or email id, and which reciters and platforms it names |
| MP3Quran: written permission                                  | owner (letter sent) | waiting                                                                                                                                                                                                                                   |
| King Fahd Complex: confirm video use                          | owner (letter sent) | waiting                                                                                                                                                                                                                                   |
| Choose the Quran text source (section 4)                      | owner               | open                                                                                                                                                                                                                                      |
| Store replies and record them in the licence register         | Claude on request   | open                                                                                                                                                                                                                                      |

## 6. Quran text for social video: Tanzil (2026-12-19)

The verbatim Tanzil file (Uthmani, with pause marks) is at `data/sources/tanzil-quran-uthmani-marks-1.1.txt` and is registered in `data/licence-register.json` (status `unknown` until the owner confirms the terms in its header). Compared with the text already on the site (`data/quran/ayahs.json`), all 6236 ayat have the same letters and vowel marks. Differences, all outside the words: the site text has tatweel in some words and the hizb sign and sajdah sign inside some ayat; Tanzil does not. Tanzil puts the basmala in front of ayah 1 of 112 surahs; the reader (`apps/api/src/reels/tanzil.ts`) leaves exactly that out. Every caption names Tanzil and links tanzil.net.

## 7. Owner decision 2026-12-19: recordings treated as cleared

The owner asked for Quran Foundation recordings to be used as if permission is in hand. Records for the catalogue reciters are created with basis `owner-asserted` (code: `ownerAssertedQuranFoundationRecord`): scope Facebook Reels only, verified by the owner, evidence text says no written reply is on file. This is the owner's responsibility. Still enforced in code: caption credit, reciter shown in the video, files and videos served from our storage kept at most one week, no audio in the public repository, no rehosting of audio URLs. MP3Quran and King Fahd Complex audio stays blocked: no permission has been reported for them.
