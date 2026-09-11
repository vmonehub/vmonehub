import { Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { DerivativeStrategy } from './storage-policy.engine';

@Injectable()
export class ImageProcessorService {
  private readonly logger = new Logger(ImageProcessorService.name);

  /**
   * Translates a Phase B DerivativeStrategy into a streaming Sharp transform.
   * This strictly enforces the streaming boundary: no buffers are materialized.
   */
  createDerivativeTransform(strategy: DerivativeStrategy): sharp.Sharp {
    if (strategy.type === 'THUMBNAIL_WEBP') {
      return sharp()
        .resize({
          width: 256,
          height: 256,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 80, effort: 4 });
    }

    if (strategy.type === 'OPTIMIZED_WEBP') {
      return sharp()
        .resize({
          width: 1920,
          height: 1080,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 85, effort: 4 });
    }

    this.logger.warn(
      `Unsupported derivative strategy type: ${strategy.type}, returning pass-through`,
    );
    return sharp();
  }
}
