import { workouts, type Workout } from "@/lib/data";

export const movementLibrary = [
  { name: "March in place", clip: "march", dose: "60 seconds", category: "Cardio", cue: "Alternate lifting each knee while the opposite arm swings forward." },
  { name: "Shoulder press", clip: "press", dose: "2 sets of 8 repetitions", category: "Strength", cue: "From shoulder height, extend both arms overhead and lower with control." },
  { name: "Bicep curl", clip: "curl", dose: "2 sets of 10 repetitions", category: "Strength", cue: "Keep the upper arms close to the body as you bend and straighten the elbows." },
  { name: "Side reach", clip: "reach", dose: "6 reaches per side", category: "Mobility", cue: "Reach one arm overhead, lean gently to the side, then switch sides." },
  { name: "Standing rotation", clip: "rotate", dose: "8 turns per side", category: "Mobility", cue: "Keep both feet planted and turn the upper body slowly from side to side." },
  { name: "Heel raise", clip: "heel", dose: "12 repetitions", category: "Mobility", cue: "Lift both heels, pause at the top, then lower them slowly." },
  { name: "Step jack", clip: "jack", dose: "45 seconds", category: "Cardio", cue: "Step one foot out as both arms rise. Return to center and alternate sides." },
  { name: "High knees", clip: "knees", dose: "30 seconds", category: "Cardio", cue: "Alternate knee lifts with the opposite arm driving forward." },
] as const;
export const libraryWorkouts: Workout[] = [
  ...workouts,
  { ...workouts[0], id: "express", title: "Express Dumbbells", level: "Beginner", duration: 12, description: "A short dumbbell circuit for busy training days.", exercises: ["Bicep curl", "Shoulder press"] },
  { ...workouts[1], id: "recovery", title: "Standing Recovery", duration: 10, description: "A standing mobility break with slow, easy repetitions.", exercises: ["Heel raise", "Standing rotation", "Side reach"] },
  { ...workouts[2], id: "intervals", title: "Tempo Intervals", level: "Intermediate", duration: 20, description: "Alternate steady marching with higher-tempo intervals.", exercises: ["High knees", "March in place", "Step jack"] },
];
const assignments: Record<string, string[]> = {
  "BX-2048": ["strength", "express"], "BX-3051": ["flow"], "BX-4162": ["recovery", "flow"],
  "BX-1934": ["express"], "BX-5008": ["intervals", "cardio"], "BX-5012": ["flow"], "BX-5140": ["cardio"],
};
export const assignedWorkoutIds = (passId?: string) => assignments[passId ?? ""] ?? [];
export const workoutHref = (id: string) => "/workouts/session/?id=" + encodeURIComponent(id);
