import type { Role } from "./organization-types";

export type SuggestedRole = Pick<Role, "title" | "priority" | "requiredSkills">;

export const suggestedRoles: SuggestedRole[] = [
  {
    title: "Store Manager",
    requiredSkills: ["Leadership", "Retail ops"],
    priority: "Low",
  },
  {
    title: "Sales Associate",
    requiredSkills: ["Selling", "Customer service"],
    priority: "Medium",
  },
  {
    title: "Inventory Clerk",
    requiredSkills: ["Stock control"],
    priority: "Low",
  },
  {
    title: "Bookkeeper",
    requiredSkills: ["Accounting basics"],
    priority: "Urgent",
  },
  {
    title: "Marketing Lead",
    requiredSkills: ["Social media", "Content"],
    priority: "Medium",
  },
  {
    title: "Delivery Coordinator",
    requiredSkills: ["Logistics"],
    priority: "Low",
  },
];
