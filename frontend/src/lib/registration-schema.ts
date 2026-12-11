import { z } from 'zod';
const text = (max: number) => z.string().trim().max(max).optional();
export const registrationSchema = z.object({
  full_name: z.string().trim().min(2).max(150),
  gender: z.union([z.literal(1), z.literal(2)]),
  birth_year: z.number().int().min(1000).max(new Date().getFullYear()).optional(),
  birth_place: text(300), phone: text(30), email: z.union([z.literal(''), z.string().email().max(254)]).optional(),
  parent_name: text(150), generation: z.number().int().min(1).max(100).optional(),
  chi: z.number().int().min(1).max(1000).optional(), relationship: text(500), notes: text(2000), honeypot: text(200),
}).strict();
