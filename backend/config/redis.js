import { createClient } from 'redis';

const redis = createClient({
    socket: {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
    },
});

redis.on('error', (err) => {
    console.error('Redis Client Error', err);
});

redis.on('connect', () => {
    console.log('✓ Connected to Redis');
});

await redis.connect();

export default redis;
