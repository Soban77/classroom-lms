import redis from '../config/redis.js';

const CACHE_EXPIRY = {
    SHORT: 300, // 5 minutes
    MEDIUM: 1800, // 30 minutes
    LONG: 3600, // 1 hour
    VERY_LONG: 86400, // 24 hours
};

export class CacheManager {
    async get(key) {
        try {
            const data = await redis.get(key);
            return data ? JSON.parse(data) : null;
        } catch (error) {
            console.error('Cache get error:', error);
            return null;
        }
    }

    async set(key, value, expiry = CACHE_EXPIRY.MEDIUM) {
        try {
            await redis.setEx(key, expiry, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error('Cache set error:', error);
            return false;
        }
    }

    async delete(key) {
        try {
            await redis.del(key);
            return true;
        } catch (error) {
            console.error('Cache delete error:', error);
            return false;
        }
    }

    async deletePattern(pattern) {
        try {
            const keys = await redis.keys(pattern);
            if (keys.length > 0) {
                await redis.del(keys);
            }
            return true;
        } catch (error) {
            console.error('Cache delete pattern error:', error);
            return false;
        }
    }

    async invalidateCourseCache(courseId) {
        await this.deletePattern(`course:${courseId}:*`);
        await this.delete(`courses:list`);
        await this.deletePattern(`user:*:courses`);
    }

    async invalidateUserCache(userId) {
        await this.deletePattern(`user:${userId}:*`);
    }
}

export default new CacheManager();
