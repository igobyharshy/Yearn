# User flows

What Paired has was read from its Android app (version 26.50.1), its help pages and public reviews. It was not used by hand, and some features there may be switched off or paid. The problems come from the project's research report, "Paired: what to fix and what to add".

Status: **works** is built and tested, **next** is planned in [BUILD-PLAN.md](BUILD-PLAN.md).

## The core loop

```
Today's question ──> each answers alone ──> both answers open ──> talk about it ──> make it a plan
      │                    │                                                            │
   swap or pass     offline? kept and sent later                              to-do, date or memory
```

## Flows Paired has, and what Yearn does

| Flow | In Paired | In Yearn | Status |
|---|---|---|---|
| Start | Account or guest profile | Name, email, password. No guest profile, so history cannot be lost with the app | works |
| Pair | Code, link or QR | Code, link or QR. The link opens the right screen with the inviter's name, and works before you have an account. The inviter's screen moves on by itself. If you already wrote something alone, you choose whether it comes with you | works |
| Daily question | One a day | One a day, the same for both, chosen from topics both have on. Swap it, or pass. "Just not today" comes back after a month, the other reasons are for good | works |
| Reveal | After both answer | The same, enforced in the database | works |
| Discuss | Chat on each answered item | The same, live | works |
| Edit an answer | In a menu many miss | A visible button. Finished games are locked | works |
| Conversations | Filters: unread, your turn, partner's turn | One list, one status per row, mark all read. Filters and search | works |
| Quizzes, games | Yes | Ten quizzes and games. One or the other also takes "both" and "neither". A question with several options takes as many as fit, or none of them. Every pick can be read again, your own at once and both when you have both finished | works |
| Journeys, tips | Multi-day courses, short advice | Taken out on 30 December 2026: Explore is for picking answers and the newer sets. Earlier answers stay in Talk | left out |
| Streak | One each, freezes, paid repair | One for the couple, one free rest day a week | works |
| Weekly check-in | Yes | Two sliders and two questions each, opened together | works |
| Goals | Shared goals | Shared to-dos with an owner, a date and a check-in | works |
| Timeline, special dates | Yes | Memories, wishes that become memories, dates with countdowns | works |
| Notifications | Reminders, partner's activity | Your partner answered, wrote, planned something or checked in, one reminder a day, quiet hours. Never what was written | works |
| Widgets | Daily activity, photo stories | Android widget for whose turn it is | next |
| Dark mode | Yes | Light, dark, or like the device | works |

## Problems, and how each is fixed

| Reported problem (reviewers) | Fix | Status |
|---|---|---|
| Cannot tell what is unread or whose turn it is (12) | One status per conversation, worked out by the database function `inbox()`. Badge, list and Today all read it. A pulse makes both devices refetch at once. "Mark all read" clears new, never "your turn" | works |
| Freezes, crashes, failed loading (9) | Answers are saved on the device first and sent in the background, safe to repeat. The last known content opens offline. Every loading state ends in content or a clear message with a retry | works |
| Questions do not fit the couple (10) | Topics each person turns on or off, sensitive ones off until both choose them. Questions filtered by stage and by living together or apart. Swap, pass, "both" and "neither" | works |
| Feels shallow (4) | Light, mixed or deep. Many questions carry a follow-up | works |
| Slow support (4) | Requests with a visible status and reply inside the app | works |
| Streaks break unfairly (3) | Counts when you pressed send, in your own time zone. The day ends at 3 am, and is not missed until it is over for both of you. One rest day a week | works |
| Photos fail (3) | The system's own picker, resized and compressed on the device, sent through the same queue | works |
| Few languages (2) | Dates follow the device now. Text is English only. Translation is a later project | not planned yet |
| An ex-partner's answers showing to a new partner (1) | Content belongs to a couple space that holds two people ever. Unpairing closes it for good. A new partner starts empty. Tested in `supabase/tests` | works |
| No way to delete old answers | See what is left from a past relationship and delete all of it | works |
| Lost history | An account from the start | works |
| Repeated questions | A couple is never asked the same question twice | works |
| Streak used to compare partners | One shared streak | works |

## Flows Paired does not have

**Repair**, for a disagreement that is happening. Either person opens it. A short private safety check comes first. It is answered on the device, never stored, never shown to the partner, and it leads to real help when an answer calls for it. Each writes what happened, how it felt and what they need. Both sides open when both are ready. Each says back what they understood. They agree on one next step, which becomes a to-do with a check-in date. A pause is always one tap away.

**Make it a plan.** Under any answer or message: a to-do with an owner, a date and a check-in, linked back to the conversation.

**Find a time.** Each person can connect a private calendar link. Yearn keeps only the busy times, never titles. It suggests evenings when both are free and books a date.

**Voice answers.** Up to a minute, locked like any other answer until both have answered.

**Apart.** Both local times and a countdown to the next visit.

**Wishes.** A shared list. Tick one off and it becomes a memory.
