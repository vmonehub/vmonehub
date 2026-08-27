import { Module, Global, Logger } from '@nestjs/common';
import { CacheModule as NestCacheModule } from '@nestjs/cache-manager';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { redisInsStore } from 'cache-manager-ioredis-yet';
import Redis from 'ioredis';

const cacheLogger = new Logger('AppCache');

@Global()
@Module({
  imports: [
    NestCacheModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const ttl = Number(configService.get('CACHE_TTL_MS', 300000)); // 5 minutes default
        const nodeEnv = String(
          configService.get<string>('NODE_ENV', 'development'),
        ).toLowerCase();
        const cacheDriver = String(
          configService.get<string>(
            'CACHE_DRIVER',
            nodeEnv === 'production' ? 'redis' : 'memory',
          ),
        )
          .trim()
          .toLowerCase();

        if (cacheDriver !== 'redis') {
          cacheLogger.log(`Using in-memory cache (${cacheDriver})`);
          return {
            ttl,
          };
        }

        const redisUrl =
          configService.get<string>('REDIS_URL') ||
          `redis://${configService.get('REDIS_HOST', 'localhost')}:${configService.get('REDIS_PORT', '6379')}`;
        const redisClient = new Redis(redisUrl, {
          lazyConnect: true,
          enableOfflineQueue: false,
          maxRetriesPerRequest: 1,
          retryStrategy: () => null,
          reconnectOnError: () => false,
        });
        const handleRedisError = (error: Error) => {
          cacheLogger.warn(`Redis cache error: ${error.message}`);
        };
        redisClient.on('error', handleRedisError);

        try {
          await redisClient.connect();
          await redisClient.ping();
          cacheLogger.log(`Using Redis cache at ${redisUrl}`);
        } catch (error) {
          redisClient.off('error', handleRedisError);
          redisClient.disconnect(false);
          cacheLogger.warn(
            `Redis unavailable at ${redisUrl}; falling back to in-memory cache.`,
          );
          return {
            ttl,
          };
        }

        return {
          store: redisInsStore(redisClient, { ttl }),
          ttl,
        };
      },
    }),
  ],
  exports: [NestCacheModule],
})
export class AppCacheModule {}
