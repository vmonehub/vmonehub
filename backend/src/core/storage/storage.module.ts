import { Global, Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { ObjectStorageProvider } from './providers/object-storage.provider';
import { StoragePolicyEngine } from './storage-policy.engine';
import { PrismaModule } from '../prisma/prisma.module';
import { ImageProcessorService } from './image-processor.service';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [
    StorageService,
    ObjectStorageProvider,
    StoragePolicyEngine,
    ImageProcessorService,
  ],
  exports: [
    StorageService,
    ObjectStorageProvider,
    StoragePolicyEngine,
    ImageProcessorService,
  ],
})
export class StoragePlatformModule {}
