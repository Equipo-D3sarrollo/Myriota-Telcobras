import { z } from 'zod';

// .strict() rechaza campos de más; el tope de largo evita que una contraseña enorme sea un
// vector de DoS al hashear.
export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Correo con formato inválido').max(255),
    password: z.string().min(1).max(200),
  })
  .strict();

export type LoginDto = z.infer<typeof loginSchema>;
