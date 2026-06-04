import { createClient, type RedisClientType } from "redis";

declare global {
  var __redis: RedisClientType | undefined;
  var __redisConnecting: Promise<RedisClientType> | undefined;
}

const url = process.env.REDIS_URL ?? "redis://localhost:6379";

export async function getRedis(): Promise<RedisClientType> {
  if (global.__redis?.isOpen) return global.__redis;
  if (global.__redisConnecting) return global.__redisConnecting;

  global.__redisConnecting = (async () => {
    const client = createClient({ url }) as RedisClientType;
    client.on("error", (err) => {
      console.error("[redis] client error", err);
    });
    await client.connect();
    global.__redis = client;
    return client;
  })();

  try {
    return await global.__redisConnecting;
  } finally {
    global.__redisConnecting = undefined;
  }
}
