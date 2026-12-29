# FourierLingo: full course update (Dec 2026)

**Released to students on 22 Dec 2026, 20:50.** Itay approved every unit. "In staging" and "waiting for
Itay's review" below describe the time before the release.

The student app (Harmonic Analysis) now has 2 units (convolution, sine/cosine series). The goal of this
update is the whole course in order, released at once. Work it in parts, one part per chat. Each chat:
read this file and CLAUDE.md, do its part only, update the "Status" column, commit.

## Source material (in the claude.ai project files, NOT in this public repo)

- `harmonic.tex`: Itay's full course summary (latex-study-summary style). Sections, theorems in `mybox`,
  worked examples, drawio figures, and a theorem list at the end (`\chapter*{רשימת משפטים}`).
- The multiple choice bank PDF (26 pages, 60 exercises in 9 chapters, the course's real exam style).
- "מה יכול להתפקשש?" (drawio PDF): the common mistakes sheet.

Use the bank questions as they are (they are the exam style), and write the theorem questions below.

## Units, in the final order

| # | Unit | harmonic.tex section(s) | Status |
|---|------|-------------------------|--------|
| 1 | המכפלה הפנימית | 1.1 (archive) | copied to staging (part 0) |
| 2 | הנורמה | 1.2 (archive) | copied to staging (part 0) |
| 3 | משפטי היסוד: קושי-שוורץ, הלמה של רימן-לבג | 1.2 (Cauchy-Schwarz), 1.5 (Bessel, Riemann-Lebesgue, around line 1573-1770) | in staging (part 1), session 3 |
| 4 | משפט הקירוב הטוב ביותר | 1.3-1.4 (orthogonal systems, projections) | in staging (part 1), session 4 |
| 5 | התכנסות בנורמה, אי שוויון בסל, שוויון פרסבל (22.12: סגירות, שלמות, הילברט וקושי ירדו) | 1.5 + 2.2 | in staging (part 2), session 5 |
| 6 | טורי פורייה קלאסיים | 2.1 | in staging (part 2), session 6 |
| 7 | משפט דיריכלה וגרעין דיריכלה | 2.3 | in staging (part 3), session 7 |
| 8 | התכנסות במ"ש, גזירה ואינטגרציה איבר איבר | 2.4 (without coefficient decay, unit 11) | in staging (part 3), session 8 |
| 9 | הקונבולוציה | (live now) | done, copied to staging |
| 10 | טורי סינוסים וקוסינוסים | (live now) | done, copied to staging |
| 11 | דעיכת מקדמים (המשפט הראשון והשני) | 2.4 (smooth function decay) + the coefficient decay section | in staging (part 4), session 11, on the map between units 8 and 9 |
| 12 | התמרת פורייה: ההגדרה | 3.1-3.2 (definition, known transforms, f(ax+b), modulation, Riemann-Lebesgue, continuity; no derivative rules) | in staging, session 12, last on the map (after unit 10) |
| 13 | ההתמרה ההפוכה ודואליות | 3.2 (derivative rules), 3.3 (inversion theorem, duality) | live since 29 Dec 2026, session 13, last on the map (after unit 12) |

Itay's split may not match the tex sections one to one (units 3 and 5 both take from 1.5). Follow the
unit titles above; when a theorem could sit in two units, put it where the title names it.

## Parts (one chat each)

0. Infrastructure: staging course, staff preview of it, new unlock rule, cloud progress,
   new question kinds (true/false, matching). Copy units 1-2 and 9-10 into the staging course.
   Status: code done (see CLAUDE.md "Full course update, part 0"). The staging course is created by
   `supabase/scripts/create_staging_course.sql` after migration 016. Units 3-8 and 11 go in between with
   `push_package` (course slug `harmonic-analysis-next`, sessions numbered by unit) and SQL on the roadmap row.
1. Units 3 and 4.
   Status: in staging (Dec 2026), waiting for Itay's review on the phone. Sessions 3 and 4 pushed with
   `push_package` (after Itay's review: no open questions, Gram-Schmidt removed, 5 heavy questions at level 4). Cauchy-Schwarz moved from unit 2 to unit 3: its
   stage is now `u3-cs`, unit 2's last stage `u2-ineq` keeps its key but covers only the parallelogram law
   (2 extra questions added to session 2 so it still has 4 jump questions). A new sheet version puts the
   sections in course order (units 1-4, then 9-10). Bessel's inequality stays for unit 5 (R-L is stated
   there, proved in unit 5).
   Itay approved units 3-4 on 20 Dec 2026.
2. Units 5 and 6.
   Status: in staging (Dec 2026), waiting for Itay's review on the phone. Sessions 5 and 6 pushed with
   `push_package` (37 questions each, 4 figures, 2 widgets). Unit 5 = convergence in norm, Hilbert space,
   closed and complete systems, Bessel, Parseval (three equivalences) and Parseval in L2 with given
   coefficients. Unit 6 = real and complex series, conversion, symmetry, coefficient rules (shift,
   conjugate, multiply by e^{ikx} or cos ax), expansion and Parseval after expansion. Bank questions:
   12, 14-20, 23 in stages (14 and 23 with a hint), 21, 22, 24, 25 at level 4. The "which point to plug
   in for the Dirichlet sum" question waits for unit 7, where Dirichlet's theorem is taught. A new sheet
   version puts the sections in course order (units 1-6, then 9-10).
   22 Dec 2026: Itay took closed / complete systems, Hilbert and Banach spaces and the Cauchy sequence
   definition off the syllabus (students only need to know the names). Unit 5 is now "אי שוויון בסל ופרסבל":
   stages `u5-conv` (convergence in norm), `u5-bessel`, `u5-parseval-l2` (abstract Parseval and Parseval in
   L2); 24 questions. Removed: stages `u5-closed`, `u5-parseval`, concepts `hilbert-space`,
   `closed-complete`. Sheet version 16. The rows before the change are in the student database,
   `study.settings` key `backup-unit5-20261222`.
3. Units 7 and 8.
   Status: in staging (Dec 2026), waiting for Itay's review on the phone. Itay chose the tex order:
   unit 7 = Dirichlet's theorem and the Dirichlet kernel (2.3), unit 8 = uniform convergence, termwise
   differentiation and termwise integration (2.4; the coefficient decay theorem stays for unit 11).
   Sessions 7 and 8 pushed with `push_package` (31 questions each, 4 figures, 2 widgets). Stages:
   `u7-matched`, `u7-dirichlet`, `u7-sums` (has the "which point to plug in" question), `u7-kernel`;
   `u8-uniform`, `u8-diff`, `u8-which`, `u8-int`. Bank questions: 26, 34 and 30-33 in stages, 27 and 35
   at level 4; 28-29 (coefficient decay) wait for unit 11. Pen-and-paper questions have `calc: true`.
   A new sheet version puts the sections in course order (units 1-8, then 9-10).
4. Unit 11, a full review pass on the phone, release at night.
   Status: unit 11 in staging (Dec 2026), waiting for Itay's review on the phone. Itay dropped Fourier
   series on a general interval from the syllabus (21 Dec 2026), so unit 11 is only the two coefficient
   decay theorems: theorem 1 (smooth -> n^k c_n -> 0) is for disproving, theorem 2 (|n|^{k+a} c_n bounded,
   a > 1 -> C^k) is for proving, plus the gap neither decides. Session 11 pushed with `push_package`
   (30 short questions, 1 figure, 1 widget). Stages: `u11-decay1`, `u11-decay2`, `u11-which`; on the
   map the unit sits right after unit 8 (before convolution), and its sheet sections right after
   "Termwise integration". Bank questions 28 in a stage, 29 at level 4 (with the "add a x" exercise).
5. Unit 12, the Fourier transform by the definition (Itay's request, 21 Dec 2026).
   Status: in staging (Dec 2026), waiting for Itay's review on the phone. Only computations by the
   definition, the table of known transforms (e^{-a|x|}, indicator, Gaussian), stretching and shifting
   f(ax+b), modulation (e^{icx}, cos, sin) and Riemann-Lebesgue with continuity of the transform. The
   derivative rules, inverse transform, Plancherel and convolution of the transform are left for later
   units. Session 12 pushed with `push_package` (44 questions, 6 at level 4, 3 figures, 1 widget). Stages:
   `u12-def`, `u12-table`, `u12-scale`, `u12-mod`, `u12-rl`; the unit is last on the map (after sine and
   cosine series, as in harmonic.tex) and its sheet sections are last. Bank questions 43 and 47 in stages.

## Staging course

- Build everything in course `harmonic-analysis-next` in the student database (`aparklhxaivpqxzhbtal`),
  in the order above. Students never see it (the proxy sends them to the one course); staff can open it.
- Units 9-10 keep their stage keys exactly, so progress on phones survives the release.
- Release script: `supabase/scripts/release_next_course.sql`, way back: `rollback_release.sql` (rehearsed on a
  local copy, 22 Dec 2026; Itay approved all units, 22 Dec 2026).
- What it does: rename `harmonic-analysis` -> `harmonic-analysis-archive-2`, then
  `harmonic-analysis-next` -> `harmonic-analysis`, in one SQL transaction. The PDF follows the course, so build it before.
  Cloud progress is keyed by slug, so students' records stay with `harmonic-analysis`; the staff preview
  records under `harmonic-analysis-next` move to `harmonic-analysis-preview-1`. After the release the settings link to the preview
  is hidden until a new `-next` course exists (or set `PREVIEW_COURSE`).

## Unlock rule after the release

A stage opens when it is the first stage, when the stage before it is passed, or when it is passed
itself. Students who already did convolution can continue there and also start from unit 1.

## Theorem questions (Itay's request, write these for every important theorem)

Besides the bank questions, every unit gets questions on the exact statements and when to use them:

- Conditions: "What does term-by-term differentiation require?" 4 options, exactly one has all the
  conditions; the others drop one condition or add a wrong one.
- If and only if: "Is theorem X an if and only if?" Say which direction fails, with a counterexample in
  the explanation.
- True/false traps: "Is term-by-term integration possible only when f is continuous?" (no).
- What a theorem is good for: the first coefficient decay theorem is handy to refute differentiability,
  the second one to prove it. Ask "which theorem would you use to show ...".
- Matching ("connect the wires"): match sums or statements to the theorem that gives them, e.g. a
  numeric series to Dirichlet, Parseval, or both. No computing the sum, only recognising the tool.

Itay's rules (19.12, for every unit): no open questions. Stage questions must not need long calculations
or proofs; give guidance when a trick is needed (for example which vectors to plug into Cauchy-Schwarz).
Heavy calculation questions get `difficulty: 4` and appear only in jump tests. Gram-Schmidt is no longer in
the course and was removed from unit 4.

The indicator function is always written `\chi`, as in `\chi_{[-1,1]}`, never `\mathbb{1}` (Itay, 29.12).
Every question must stand alone (Itay, 22.12): review tests mix units, so name the theorem and say what it
states, define every symbol (whose coefficients are c_n?), and never write "theorem 1" or "the same series".
The two coefficient decay theorems are "משפט הדעיכה" (theorem 1 above) and "משפט החלקות" (theorem 2).

Use the common mistakes sheet for the wrong options: each wrong option should be a mistake students
really make.

New question kinds needed in the app (part 0): `tf` (true/false, 2 options) and `match` (pairs to
connect, 3 to 5 pairs, shuffled on each side). The rules in `study.rules` get a section on them.
