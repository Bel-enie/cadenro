/**
 * Questions and answer choices for the public feedback form at /feedback. Shared by the form (a client component)
 * and the server module, so this file has no server imports. Keys are what the database stores; values are labels.
 */

export const FEEDBACK_ROLES = {
  STUDENT: "OAU student",
  KITCHEN: "Kitchen or food seller",
  ORGANISER: "Event organiser",
  OTHER: "Someone else",
} as const;

export const TRIED = {
  ORDERED: "I reserved and paid for a test order",
  BROWSED: "I looked around",
  NOT_YET: "Not yet",
} as const;

export const YES_MAYBE_NO = { YES: "Yes", MAYBE: "Maybe", NO: "No" } as const;

export const FOOD_FREQUENCY = { DAILY: "Every day", WEEKLY: "A few times a week", RARELY: "Rarely" } as const;

export const USUAL_WAIT = {
  UNDER_5: "Under 5 minutes",
  "5_15": "5 to 15 minutes",
  "15_30": "15 to 30 minutes",
  OVER_30: "Over 30 minutes",
} as const;

export const SOLD_OUT = { OFTEN: "Often", SOMETIMES: "Sometimes", NEVER: "Never" } as const;

export const LEFTOVERS = { MOST_DAYS: "Most days", SOMETIMES: "Sometimes", RARELY: "Rarely" } as const;

export const DEVICES = { PHONE: "Phone", TABLET: "Tablet", COMPUTER: "Computer", UNKNOWN: "Unknown" } as const;

export const FEEDBACK_STATUS = { COUNTED: "Counted", TEAM: "Team member", EXCLUDED: "Excluded" } as const;

export type FeedbackRole = keyof typeof FEEDBACK_ROLES;
export type Tried = keyof typeof TRIED;
export type YesMaybeNo = keyof typeof YES_MAYBE_NO;
export type FoodFrequency = keyof typeof FOOD_FREQUENCY;
export type UsualWait = keyof typeof USUAL_WAIT;
export type SoldOut = keyof typeof SOLD_OUT;
export type Leftovers = keyof typeof LEFTOVERS;
export type Device = keyof typeof DEVICES;
export type FeedbackStatus = keyof typeof FEEDBACK_STATUS;

export const COMMENT_MAX = 1000;
export const PLANNING_MAX = 500;
export const NAME_MAX = 40;
export const CONTACT_MAX = 120;

export const RATING_LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"] as const;

/** The "would you use it" question, worded for each kind of respondent. */
export function wouldUseQuestion(role: FeedbackRole | null): string {
  switch (role) {
    case "STUDENT":
      return "Would you use Cadenro to get food between lectures?";
    case "KITCHEN":
      return "Would you use Cadenro in your kitchen?";
    case "ORGANISER":
      return "Would you use Cadenro to order food for your next event?";
    default:
      return "Would you use Cadenro?";
  }
}
