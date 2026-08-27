/**
 * auth.microservice.ts
 *
 * Groundwork for extracting Identity/Auth into a standalone microservice.
 * Defines the contract boundaries between the API Gateway and the Identity Service.
 *
 * Architecture Phase 3 — Platform Kernel Extraction
 */

export const IDENTITY_SERVICE_COMMANDS = {
  VALIDATE_TOKEN: 'identity.validate_token',
  VALIDATE_API_KEY: 'identity.validate_api_key',
  LOGIN: 'identity.login',
  REGISTER: 'identity.register',
} as const;

export interface ValidateTokenRequest {
  token: string;
}

export interface ValidateApiKeyRequest {
  apiKey: string;
}

export interface IdentityContext {
  userId?: string;
  tenantId?: string;
  role?: string;
  permissions: string[];
  isValid: boolean;
  error?: string;
}

// In the future extracted service, a controller handles these message patterns:
/*
import { MessagePattern } from '@nestjs/microservices';
import { Controller } from '@nestjs/common';

@Controller()
export class IdentityMicroserviceController {
  @MessagePattern(IDENTITY_SERVICE_COMMANDS.VALIDATE_TOKEN)
  async handleValidateToken(data: ValidateTokenRequest): Promise<IdentityContext> {
    // Validate JWT, return context to Gateway
  }
}
*/
