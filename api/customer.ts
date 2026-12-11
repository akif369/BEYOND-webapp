import { z } from "zod";
import type postgres from "postgres";
import type { FastifyInstance, FastifyRequest } from "fastify";

export function customerRoutes(
  app: FastifyInstance,
  sql: postgres.Sql,
  session: (req: FastifyRequest) => Promise<{ phone: string }>,
  limitWrites: (phone: string) => Promise<void>,
) {
  app.get("/api/v1/shop", async (req) => {
    const { phone } = await session(req);
    const [products, requests] = await Promise.all([
      sql`SELECT id,name,price_rupees AS price,image FROM shop_products WHERE available ORDER BY price_rupees,id`,
      sql`SELECT id,product_name AS name,quantity,unit_price * quantity AS total,created_at AS "createdAt"
        FROM shop_requests WHERE phone=${phone} ORDER BY created_at DESC,id LIMIT 50`,
    ]);
    return { products, requests };
  });
  app.post("/api/v1/shop/requests", async (req, reply) => {
    const { phone } = await session(req);
    await limitWrites(phone);
    const input = z
      .object({
        id: z.uuid(),
        productId: z.string().max(80),
        quantity: z.number().int().min(1).max(10),
      })
      .parse(req.body);
    await sql`INSERT INTO shop_requests(phone,id,product_id,product_name,unit_price,quantity)
      SELECT ${phone},${input.id},id,name,price_rupees,${input.quantity} FROM shop_products WHERE id=${input.productId} AND available
      ON CONFLICT DO NOTHING`;
    const [saved] =
      await sql`SELECT product_id,quantity FROM shop_requests WHERE phone=${phone} AND id=${input.id}`;
    if (!saved) return reply.code(404).send({ error: "PRODUCT_UNAVAILABLE" });
    if (
      saved.product_id !== input.productId ||
      saved.quantity !== input.quantity
    )
      return reply.code(409).send({ error: "REQUEST_CONFLICT" });
    return reply.code(204).send();
  });
  app.get("/api/v1/training", async (req) => {
    const { phone } = await session(req);
    return {
      sessions:
        await sql`SELECT id,name,minutes,created_at AS "createdAt" FROM personal_workouts
      WHERE phone=${phone} ORDER BY created_at DESC,id LIMIT 50`,
    };
  });
  app.post("/api/v1/training", async (req, reply) => {
    const { phone } = await session(req);
    await limitWrites(phone);
    const input = z
      .object({
        id: z.uuid(),
        name: z.string().trim().min(1).max(100),
        minutes: z.number().int().min(1).max(1440),
      })
      .parse(req.body);
    await sql`INSERT INTO personal_workouts(phone,id,name,minutes) VALUES(${phone},${input.id},${input.name},${input.minutes}) ON CONFLICT DO NOTHING`;
    const [saved] =
      await sql`SELECT name,minutes FROM personal_workouts WHERE phone=${phone} AND id=${input.id}`;
    if (saved.name !== input.name || saved.minutes !== input.minutes)
      return reply.code(409).send({ error: "REQUEST_CONFLICT" });
    return reply.code(204).send();
  });
}
