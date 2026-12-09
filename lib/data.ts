export const demoPhone = "9876543210";
export const demoCode = "123456";

export type Membership = {
  id: string;
  gym: string;
  location: string;
  plan: string;
  status: "Active" | "Expiring soon" | "Expired" | "Frozen";
  expiry: string;
  image: string;
  renewalPrice: number;
};

export const members = [
  { id: "alex", name: "Alex Morgan", role: "Primary member", initials: "AM", color: "#e0efba", phone: demoPhone, visits: [3, 6, 4, 8, 5, 7, 4], minutes: 148, goal: 200, series: 4 },
  { id: "jamie", name: "Jamie Morgan", role: "Linked member", initials: "JM", color: "#cde9de", phone: demoPhone, visits: [2, 5, 3, 4, 8, 4, 6], minutes: 112, goal: 180, series: 3 },
  { id: "riley", name: "Riley Morgan", role: "Linked member", initials: "RM", color: "#e7e0f4", phone: demoPhone, visits: [1, 4, 2, 5, 2, 6, 4], minutes: 86, goal: 150, series: 2 },
  { id: "taylor", name: "Taylor Brooks", role: "Primary member", initials: "TB", color: "#e3e8e5", phone: "9123456780", visits: [3, 4, 2, 6, 3, 5, 2], minutes: 94, goal: 160, series: 3 },
];

export type Member = (typeof members)[number];

export const memberships: Record<string, Membership[]> = {
  alex: [
    { id: "BX-2048", gym: "Iron District Gym", location: "Indiranagar, Bengaluru", plan: "Premium Membership", status: "Active", expiry: "2027-01-15", image: "/assets/gym.webp", renewalPrice: 1499 },
    { id: "BX-3051", gym: "Urban Motion Studio", location: "Koramangala, Bengaluru", plan: "Studio + Classes", status: "Expiring soon", expiry: "2026-12-10", image: "/assets/stretch.webp", renewalPrice: 1899 },
  ],
  jamie: [
    { id: "BX-4162", gym: "Urban Motion Studio", location: "Koramangala, Bengaluru", plan: "Studio + Classes", status: "Active", expiry: "2027-02-02", image: "/assets/stretch.webp", renewalPrice: 1899 },
    { id: "BX-1934", gym: "Iron District Gym", location: "Indiranagar, Bengaluru", plan: "Standard Membership", status: "Expired", expiry: "2026-11-21", image: "/assets/gym.webp", renewalPrice: 1499 },
  ],
  riley: [
    { id: "BX-5008", gym: "Form Athletic Club", location: "Whitefield, Bengaluru", plan: "All Access Membership", status: "Active", expiry: "2027-03-20", image: "/assets/cardio.webp", renewalPrice: 1699 },
    { id: "BX-5012", gym: "Urban Motion Studio", location: "Koramangala, Bengaluru", plan: "Studio Flex", status: "Frozen", expiry: "2027-02-14", image: "/assets/stretch.webp", renewalPrice: 1299 },
  ],
  taylor: [
    { id: "BX-5140", gym: "Form Athletic Club", location: "Whitefield, Bengaluru", plan: "Standard Membership", status: "Active", expiry: "2027-04-18", image: "/assets/cardio.webp", renewalPrice: 1699 },
  ],
};

export const workouts = [
  { id: "strength", title: "Upper Body Strength", category: "Strength", level: "Intermediate", duration: 32, image: "/assets/strength.webp", color: "#d7f599", description: "Build stronger shoulders, arms, and back with a focused dumbbell session.", exercises: ["March in place", "Shoulder press", "Bicep curl"] },
  { id: "flow", title: "Mobility Reset", category: "Mobility", level: "All levels", duration: 18, image: "/assets/stretch.webp", color: "#c0e7d8", description: "Ease tight hips and shoulders with a slow, full-body mobility flow.", exercises: ["Side reach", "Standing rotation", "Heel raise"] },
  { id: "cardio", title: "Cardio Burn", category: "Cardio", level: "Beginner", duration: 24, image: "/assets/cardio.webp", color: "#edf0ef", description: "Find your rhythm with intervals that build endurance at your own pace.", exercises: ["March in place", "Step jack", "High knees"] },
];

export type Workout = (typeof workouts)[number];

export const products = [
  { id: "shaker", name: "Mix Shaker", category: "Accessories", price: 599, image: "/assets/shaker.webp", tone: "sage", detail: "A 700 ml shaker with a leak-resistant screw cap." },
  { id: "protein", name: "Daily Whey Protein", category: "Nutrition", price: 2199, image: "/assets/protein.webp", tone: "peach", detail: "Vanilla whey protein powder in a 1 kg tub." },
  { id: "bands", name: "Resistance Band Set", category: "Equipment", price: 899, image: "/assets/bands.webp", tone: "yellow", detail: "Three loop bands in different resistance levels." },
];

export const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export const normalizePhone = (value: string) => value.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
