# ApexForm

A personal strength-training planner and workout log for iPhone. It builds a training plan around the lifts you know work for you, logs every set, and tracks your progress over time.

**Open the app:** https://lewisridings92-it.github.io/apexform/

- **Private:** there are no accounts. Everything you enter is stored on your phone and is never sent anywhere.
- **Works offline:** once installed, it works in the gym without signal.
- **Your responsibility:** because the data only lives on your phone, **back it up regularly** (see [Backing up your data](#backing-up-your-data)).

---

## Contents

1. [Installing on iPhone](#installing-on-iphone)
2. [First-time setup](#first-time-setup)
3. [Your plan](#your-plan)
4. [Logging a workout](#logging-a-workout)
5. [Cardio](#cardio)
6. [History and progress](#history-and-progress)
7. [Backing up your data](#backing-up-your-data)
8. [Restoring a backup](#restoring-a-backup)
9. [Settings](#settings)
10. [Updates](#updates)
11. [Troubleshooting](#troubleshooting)
12. [For developers](#for-developers)

---

## Installing on iPhone

1. Open **Safari** (it must be Safari, not Chrome) and go to `lewisridings92-it.github.io/apexform/`.
2. Tap **Share** (the square with an up arrow), then **Add to Home Screen**, then **Add**.
3. **Always open ApexForm from the home-screen icon.**

> **Why the icon matters:** Safari can clear data for websites you haven't added to your home screen. Opened from the icon, ApexForm runs as its own app and its data is protected. You can check this in **Settings → Device storage**: both rows should say **Yes**.

---

## First-time setup

### 1. Your profile (4 steps)

| Step | What you choose |
|---|---|
| Your schedule | Days per week (2–7) and session length (30–120 minutes) |
| Equipment | Everything you have access to: barbell, dumbbells, machines, cables, kettlebells, bodyweight, bands, EZ bar |
| Goals | Maximal strength, hypertrophy, power, body recomposition or general fitness. You can pick more than one; the first is your main goal |
| Experience | Intermediate (2–4 years), advanced (5+ years) or elite |

### 2. Choose how to plan

After your profile, pick one:

- **Build it for me:** choose your anchor lifts (below) and the app builds an evidence-based plan.
- **Create my own:** build the plan yourself (see [Creating your own plan](#creating-your-own-plan)).

You can switch at any time from the **Plan** tab.

### 3. Anchor lifts

Anchor lifts are the exercises you know work for you. Your plan is built around them.

- Tap a muscle group to open it. Only exercises that match your equipment are shown.
- Tap exercises to choose them. You can pick several per muscle group.
- The **star** marks your main lift for that muscle. It opens that muscle's work every time it's trained. Tap another star to change it.
- Tap **Save** to build your plan, or **Skip for now** to get a plan built from the exercise library.

---

## Your plan

The **Plan** tab shows your current training block: one card per training day with its exercises, sets × reps, **RIR** (reps in reserve, meaning how many more reps you could have done) and rest time. Each day shows an estimated length.

### How the plan is built

- **Split:** 2–3 days full body, 4 days upper/lower, 5 days push/pull/legs + upper/lower, 6 days push/pull/legs, 7 days push/pull/legs + a weak-points day.
- **Weekly sets** are based on your experience and goal. Strength and power blocks use fewer, heavier sets than hypertrophy blocks.
- **Reps and rest:**
  - **Main lifts:** the first two compound lifts of each day are the heavy ones.
  - **Secondary compound lifts:** lighter work after the main lifts.
  - **Isolation lifts:** higher reps and shorter rests.
- **Session length:** if a day would run over your session length, the least important work is trimmed first: forearms, then calves and abs, then arms. Big compound lifts are kept until last.

### Renaming your plan and days

You can rename any plan, generated or your own, at any time:

- **Plan name:** tap the **pencil** next to the plan's name on the Plan tab, type the new name and press **Return** (or tap away).
- **Day names**, e.g. *Upper*, *Lower*, *Push*: tap the **pencil** to the left of any day, on **Home** or the **Plan** tab. Type the new name and press **Return** (or tap away). **Escape** cancels. Each day needs its own name.

Names you give a generated plan are **kept when it's regenerated** (including after editing your profile), as long as the new plan still has the matching day. Past sessions in History keep the name they were logged under, but after a rename you're offered **Rename** to update them too. Do it so **Next up** keeps track of where you are.

### Training blocks and deloads

Your plan runs in **blocks**, 6 weeks by default (change it in **Settings → Training blocks**, 4–8 weeks). Home and the Plan tab show where you are, e.g. **Week 3 of 6**.

- The **last week is a deload**: when you start a session that week, sets are halved and weights are about 10% lighter, so you recover before the next block. You can add sets back if you feel fresh.
- When the block is over, Home says so. Tap **Start new block** on the Plan tab (or regenerate your plan) to begin the next one. **Restart** on the Plan tab starts a block again from today.

### Regenerating

A new plan is built automatically when you save anchor lifts or edit your profile. You can also use **Settings → Regenerate plan from recent sessions**. It looks at your last 6 workouts:

- **Load suggestions:** if you hit the top of the rep range, the plan suggests more weight, e.g. "Try 105 kg".
- **Stalled lifts:** if a lift hasn't improved in 3 sessions, it's swapped for another exercise. If it's your starred anchor, it stays, with a note suggesting a lighter week.

### Creating your own plan

Open it from **Plan → Create a new plan from scratch**, **Settings → Create my own plan**, or during setup. To change a generated plan instead of starting blank, use **Plan → Customise this plan**.

- **Plan name:** anything you like.
- **Days:** starts with one day per training day in your profile. Use **Add day** (up to 7). Inside each day, the **arrows** move it up or down, **Duplicate** copies it (handy for Upper A and Upper B), and **Remove day** deletes it (with **Undo**). Give each day a name, e.g. *Push*. The focus line is optional; if you leave it blank, it's filled in from the muscles you train, e.g. *Chest, Shoulders & Triceps*.
- **Exercises:** tap **Add exercise** to pick from the library, by muscle group or by searching. New exercises get suggested sets, reps, RIR and rest for your goal. Change any of them, reorder with the arrows, or remove with the bin.
- **Start from a template** (when building from scratch): **Full body**, **Upper / Lower** or **Push / Pull / Legs** fill in the days for you. Exercises are matched to your equipment, so a dumbbell-only gym gets dumbbell versions. Tap **Undo** if you'd rather go back.
- **Can't find an exercise?** At the bottom of any exercise list, tap **Can't find it? Create your own**. Give it a name, muscle group, equipment and type, and it's added to your library (marked *Yours*). Manage them in **Settings → My exercises**.
- Tap **Save plan**. It becomes your current plan. Your old plan is kept in your backups but no longer shown.

Unsaved changes are kept if you leave the app mid-build. Next time you open the builder you'll see **Your unsaved changes were restored**, with a **Start over** button.

Removing an exercise on the Plan tab (in a day's **Edit** mode) shows **Removed … · Undo** for a few seconds, in case you tapped by mistake.

**Your own plan is never replaced automatically.** Editing your profile leaves it alone. Use **Edit plan** on the Plan tab to change it. Generating a plan (from the Plan tab, Settings, or by saving anchor lifts) replaces it, but only after you tap a second time to confirm.

---

## Logging a workout

1. On **Home**, tap **Next up**: the day after the last one you finished, going round your plan in order. Or tap **Start** on any day (the next one is marked **Next**), or open a day on the **Plan** tab and tap **Start this session**.
2. Each exercise shows its targets, plus a hint from last time, e.g. *"Last time: 100 kg × 8. Aim for more reps at the same weight."*
3. For each set:
   - **Weight** is filled in from your last session, plus any suggested increase. Tap to change it.
   - **Reps** shows last time's numbers in grey. Type your reps, or just **tap the tick on an empty row** to use the grey numbers.
   - Holds and carries, such as Plank, are logged in seconds.
4. Ticking a set starts the **rest timer** at the bottom. Use **+30s**, **−15s** or **Skip**. It keeps correct time even if your phone locks.
5. Use **Add set** or **Remove set** under an exercise if you do more or fewer sets than planned.
6. Each exercise has three buttons under its name:
   - **Swap:** machine taken or something hurts? Pick a stand-in, with the same muscle and movement first. The planned sets, reps and rest stay; the weight comes from the new exercise's history. **Choose another** opens the full library. Your plan itself isn't changed.
   - **Warm-up & plates** (barbell and EZ-bar lifts): enter your working weight in set 1 to see warm-up sets (e.g. bar × 10, 50 kg × 5, 70 kg × 3, 85 kg × 2) and **which plates to load on each side**.
   - **Add note:** e.g. *seat on 4* or *left shoulder niggly*. Next time you do that exercise, the note is shown as **Last time: …**.
7. Add **Session notes** at the bottom for how the session went.
8. Tap **Finish** when you're done. You'll see your time, sets, volume and any **new personal bests**.

**Nothing is lost if you leave mid-workout.** Every tap is saved immediately. Reopen the app and tap **Resume** on Home. You can only have one unfinished session at a time. If you start a different day, you'll be asked whether to resume the old one or discard it.

To throw a session away, tap **Discard session** at the bottom of the workout and confirm.

---

## Cardio

Tap **Log cardio** on Home (in the **Cardio this week** card). Pick an activity: running, cycling, rowing, walking, elliptical, stair climber, swimming, HIIT or other. Then choose how to record it:

- **Log it:** for a session you've already done, e.g. read off the treadmill. Enter when, how long, and optionally distance, effort, average heart rate, calories and notes. Pace is worked out as you type: **min/km** for running and walking, **/500 m** for rowing, **/100 m** for swimming, **km/h** for cycling.
- **Timer:** tap **Start** and go. Use **Pause** and **Resume**, then **Finish** to add the details. The clock keeps correct time if your phone locks or you leave the app; Home shows **… in progress** to get back to it.
- **Intervals:** choose a preset (e.g. 8 × 30 s / 90 s, Tabata) or set your own work, rest and rounds. The screen counts down each phase and beeps when work and rest change. Turn your sound on, and tap the speaker to mute. The screen stays on while it runs.

**Effort** is rated 1–10: 1–3 easy, 4–6 moderate, 7–10 hard. If you log a hard session within a day of a leg workout, or just before one, the app shows a tip: hard cardio close to leg day can hold back your lifts.

### Weekly target

The **Cardio this week** card on Home shows your minutes against a weekly target: **150 minutes** by default, the NHS/WHO guideline. **Hard minutes count double**, so 75 hard minutes also meets it. Change the target in **Settings → Weekly cardio**.

### Cardio in your plan

On the **Plan** tab:

- **Cardio → Add a cardio target** sets a weekly goal, e.g. **2 × 30 min easy cycling** (or any cardio). Home shows how many you've done this week. A session counts if it's the right activity and at least 80% of the minutes.
- **Finishers:** open a day, tap **Edit**, then **Add cardio finisher**, e.g. 10 min easy rowing after Upper A. It's shown during that workout, and when you finish, **Start rowing** opens the timer.

Cardio never changes **Next up**, so a run doesn't skip your next strength day. Targets and finishers are kept when your plan is regenerated or customised.

### Importing from Apple Watch

Workouts recorded on your Apple Watch can be brought in from Apple Health, so you don't have to type them. Tap **Import from Apple Watch** on Home (in the cardio card) or on the Cardio page.

**Recent workouts, with a Shortcut.** Apple doesn't let websites read Health directly, so a Shortcut in Apple's Shortcuts app copies your recent workouts and ApexForm pastes them.

1. Set up the Shortcut once. The steps are under **Set up the Shortcut (once)** on the import page:
   1. Create a Shortcut called *Send workouts to ApexForm*.
   2. Add **Find Health Samples** with type **Workouts**, start date in the last 7 days.
   3. Add **Repeat with Each**, and inside it a **Text** action that writes each workout's type, start date (ISO 8601), duration, distance and energy.
   4. After the repeat, add **Copy to Clipboard** with *Repeat Results*.
2. Each time: run the Shortcut, open ApexForm from your home screen, and tap **Paste workouts**. If your phone blocks the paste, tap **Paste by hand instead**, then touch and hold in the box and tap Paste.

The exact names of the Shortcut's options can differ a little between iOS versions. If Distance or Energy isn't offered for workouts, leave them out; time and type are enough.

**Your history, from the Health export.** In the Health app, tap your picture (top right), then **Export All Health Data**, and save the file to Files. In ApexForm, tap **Choose export file** and pick it (the zip, or the export.xml inside it). Large exports take a minute or two to read; the file is read on your phone and never uploaded.

**Before anything is saved**, you see a list of the workouts found:

- Each workout is matched to an activity (Outdoor Run → Running, Indoor Cycle → Cycling, Rower → Rowing, Hiking → Walking, HIIT, and so on; anything else → Other). Change it with **Save as** if needed.
- Workouts already in ApexForm, starting within 3 minutes of one you have, show **Already in ApexForm** and are skipped. So it's fine to run the Shortcut every few days.
- Strength workouts recorded on the watch start unticked, because you log those in ApexForm. Tick one to import it as cardio anyway.

Imported sessions show **from Apple Watch** on their detail page.

> A phone web app can't track GPS with the screen locked, or connect to Strava, Peloton or Garmin accounts directly. For workouts not on your Apple Watch, type in the time and distance.

## History and progress

### Sessions

The **History → Sessions** tab lists every finished workout and cardio session (cardio shows its activity icon, time, distance and pace). Tap one to see every set, your notes, any swaps, any personal bests from that day, or to **delete** it.

### Progress

The **History → Progress** tab:

- **Exercise progress:** pick an exercise to see your current **estimated 1RM** (one-rep max, calculated from your best set) and how much it's changed since you started.
  - The chart shows estimated 1RM and top weight for each session. Tap a point for details, or **Show as table** to see the numbers.
  - A chart appears once an exercise has been logged in 2 or more sessions.
- **Weekly volume:** total weight × reps per week for the last 12 weeks.
- **Weekly cardio:** minutes per week, with hard minutes shown separately.
- **Pace:** for runs, rides, rows and swims with a distance. Shows your latest and best pace, and a chart once you have 2 or more (higher is faster).

**Volume** is weight × reps added up across completed sets. Home shows your total volume and your last 5 sessions.

---

## Backing up your data

> ⚠️ **Your workouts only exist on your phone.** If the phone is lost, replaced or reset, or Safari's data is cleared, they are gone unless you have a backup.

### How to back up (about 15 seconds)

1. Open **Settings**. **Backup** is the first card.
2. Tap **Export backup**. The iPhone share sheet opens.
3. Tap **Save to Files**, choose **iCloud Drive** (e.g. a folder called *ApexForm*), then tap **Save**.

The file is called `apexform-backup-YYYY-MM-DD.json`. It holds your profile, anchor lifts, plans, every workout and cardio session, and your own exercises.

### How often

- **Weekly** is a good habit.
- Home shows a **"Back up your data"** banner, and Settings shows a **Due** badge, if you've logged workouts and haven't backed up for **7 days**.
- **Always back up before** using Reset everything, restoring an older backup, or changing or resetting your phone.

### Good to know

- Save it to **iCloud Drive or another place off your phone**. A backup kept only in "On My iPhone" is lost with the phone.
- Keeping a few older backups is fine. Each one is a complete copy, so you only ever need the latest.
- If you cancel the share sheet, it doesn't count as a backup.

---

## Restoring a backup

Use this on a new phone, after resetting, or to undo a mistake.

1. Install the app (see [Installing on iPhone](#installing-on-iphone)) and open it from the home-screen icon.
2. If it's a fresh install, go through the quick setup. It gets replaced by the backup anyway.
3. Go to **Settings → Backup → Restore…** and pick your backup file from iCloud Drive.
4. Check the summary, e.g. *"Backup from 8 Oct: 40 sessions, 1 plan, 4 anchor lifts"*.
5. Tap **Replace and restore**.

> **Restoring replaces everything** currently on the phone with the backup. It does not merge them. If you've logged workouts since the backup was made, export a new backup first.

Damaged files, files from other apps, and backups from a newer version of the app are rejected with a message, and nothing is changed.

---

## Settings

| Card | What it does |
|---|---|
| **Backup** | Export a backup, restore from one, and see when you last backed up |
| **Device storage** | Shows whether the app was opened from the home screen and whether its data is protected from being cleared. Both should say **Yes** |
| **Training profile** | **Edit profile** (rebuilds a generated plan; your own plan is kept), **Edit anchor lifts**, **Create my own plan**, **Regenerate plan from recent sessions** (shown as **Replace my plan with a generated one** when you're using your own plan) |
| **Weekly cardio** | Your weekly cardio target, 60–300 minutes (default 150). Hard minutes count double |
| **Training blocks** | **Block length**, 4–8 weeks. The last week of each block is a deload |
| **My exercises** | Exercises you added to the library. **Remove** takes one out of the library; plans and past sessions that use it keep it |
| **Danger zone** | **Reset everything** permanently deletes all your data and returns to setup. It shows how many sessions would be lost and asks you to confirm. **Back up first.** |

---

## Updates

When the app is improved, your installed app updates itself the next time you open it with an internet connection. If an update doesn't seem to appear, **close the app fully** (swipe it away) and open it again.

Updates never touch your data.

---

## Troubleshooting

| Problem | What to do |
|---|---|
| "Protected from clearing" says **No** | Make sure you opened the app from the **home-screen icon**, not a Safari tab. Close it fully and reopen from the icon |
| The app shows "Something went wrong" | Tap **Reload**. Your saved workouts are safe. If it keeps happening, tap **Go to Home** |
| A workout disappeared mid-session | Open **Home** and tap **Resume**. Every set is saved as you go |
| My data is gone (new phone, cleared Safari) | Restore your latest backup (see [Restoring a backup](#restoring-a-backup)) |
| Export does nothing | Make sure you're on the latest iOS and opening from the home-screen icon, then try again. The share sheet needs iOS 15 or later |
| The plan doesn't match my new equipment | Edit your profile in **Settings**. The plan is rebuilt automatically |

---

## For developers

This is a React + TypeScript web app with no backend. It's built with Vite, Tailwind and shadcn/ui, stores data in IndexedDB through Dexie, and is installable offline as a PWA. See [`CLAUDE.md`](CLAUDE.md) for the decisions and code layout, and [`PLAN.md`](PLAN.md) for the full design.

```bash
npm install
npm run dev      # local dev server at http://localhost:5173 (includes sample-data tools in Settings)
npm test         # unit tests
npm run e2e      # end-to-end tests in an emulated iPhone and Android phone (Playwright)
npm run lint
npm run build
```

Pushing to `main` lints, runs the unit and end-to-end tests, builds and deploys to GitHub Pages through `.github/workflows/deploy.yml`. The first time, install the test browsers with `npx playwright install chromium webkit`.
