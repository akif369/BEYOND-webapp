export const navigation = [
  { id: "home", label: "Home", href: "/" },
  { id: "memberships", label: "Passes", href: "/memberships/" },
  { id: "workouts", label: "Workouts", href: "/workouts/" },
  { id: "activity", label: "Activity", href: "/activity/" },
  { id: "shop", label: "Shop", href: "/shop/" },
  { id: "profile", label: "Profile", href: "/profile/" },
] as const;

export type FitnessPage = (typeof navigation)[number]["id"];

export const primaryNavigation = navigation.filter((item) => item.id !== "shop");
